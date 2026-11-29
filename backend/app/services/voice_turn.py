"""Shared, cancellable sentence/TTS pipeline for both voice room types."""
import asyncio
import re
import logging
import time

from app.core.config import settings
from app.services.correction_filter import drop_trivial_correction
from app.services.llm_orchestrator import (
    TurnAnalysis, TurnMessage, analyze_voice_turn, bounded_history,
    extract_complete_sentences, extract_complete_sentences_keep_quotes, generate_suggested_replies, stream_voice_reply,
)
from app.services.tts_stream import synthesize_speech, tts_available

logger = logging.getLogger(__name__)


class SentenceSpeaker:
    """`english_quotes`: in a room that speaks the learner's language, quoted English lines are voiced as separate
    English parts (otherwise the model sentence the learner should copy is read with the native-language voice)."""

    def __init__(self, websocket, http_client, send_json, language="tr", english_quotes=False, native_fallback=None):
        self.websocket = websocket
        self.http_client = http_client
        self.send_json = send_json
        self.language = language
        self.english_quotes = english_quotes and language != "en"
        # An English-speaking room where the friend may add one sentence in the learner's language (A1-A2 help):
        # that sentence is voiced in the learner's language, not read with English pronunciation.
        self.native_fallback = native_fallback if language == "en" and native_fallback not in (None, "en") else None
        self.queue = asyncio.Queue(maxsize=4)
        self.tasks = set()
        self.sender = None

    async def __aenter__(self):
        self.sender = asyncio.create_task(self._drain())
        return self

    async def __aexit__(self, *_):
        tasks = [self.sender, *self.tasks]
        for task in tasks:
            if task is not None and not task.done():
                task.cancel()
        await asyncio.gather(*(t for t in tasks if t is not None), return_exceptions=True)

    async def _drain(self):
        while True:
            task = await self.queue.get()
            if task is None:
                return
            try:
                audio = await task
            except (Exception,):
                logger.warning("Voice synthesis unavailable; sentence remains readable")
                await self.send_json({"type": "audio.unavailable"})
            else:
                await self.websocket.send_bytes(audio)
            finally:
                self.tasks.discard(task)

    async def speak(self, sentence):
        # Some models leak JSON escapes into the spoken text (\" quotes, stray backslashes): never show or read them.
        sentence = clean_spoken(sentence)
        if not sentence:
            return
        await self.send_json({"type": "reply.sentence", "text": sentence,
                              "speaker": "character" if self.language == "en" else "teacher",
                              "language": self.language})
        if not tts_available():
            return
        if self.english_quotes:
            parts = voice_parts(sentence, self.language)
        elif self.native_fallback and not _mostly_english(sentence):
            parts = [(sentence, self.native_fallback)]
        else:
            parts = [(sentence, self.language)]
        for text, language in parts:
            await self._queue_synthesis(text, language)

    async def _queue_synthesis(self, text, language):
        async def synthesize():
            # Includes time waiting for provider concurrency capacity.
            async with asyncio.timeout(12):
                return await synthesize_speech(self.http_client, text, settings.cartesia_voice_id, language)

        task = asyncio.create_task(synthesize())
        self.tasks.add(task)
        await self.queue.put(task)
        if self.sender.done():
            await self.sender

    async def flush(self):
        await self.queue.put(None)
        await self.sender


def clean_spoken(text: str) -> str:
    """What a model leaks into a spoken reply and must never be shown or read: JSON escapes, stray backslashes, ** markdown."""
    return " ".join((text or "").replace('\\"', '"').replace("\\", "").replace("**", "").split())


# Common words of the learners' own languages: a "suggested reply" with them is an explanation, not an answer.
_NATIVE_WORDS = {
    "ve", "bir", "bu", "yerine", "demelisin", "söyle", "soyle", "şimdi", "simdi", "değil", "degil", "için", "icin", "gibi",
    "que", "una", "por", "para", "dice", "decir", "pero", "você", "voce", "dizer", "não", "nao", "und", "nicht", "sagen",
    "statt", "anstatt", "der", "die", "das", "ist", "mit",
}


def _is_english(text: str) -> bool:
    letters = [c for c in text if c.isalpha()]
    if not letters or sum(c.isascii() for c in letters) / len(letters) < 0.97:
        return False
    # An answer to say aloud has no quotes or colons in it (those mean someone is explaining a sentence).
    if any(ch in text for ch in '"“”«»:'):
        return False
    words = {w.strip(".,!?;").lower() for w in text.split()}
    return not (words & _NATIVE_WORDS)


_QUOTED = re.compile(
    r'"([^"\n]{3,160})"'
    r'|“([^”\n]{3,160})”'
    r'|«([^»\n]{3,160})»'
    r'|„([^“”\n]{3,160})[“”]'
)


def _mostly_english(text: str) -> bool:
    letters = [c for c in text if c.isalpha()]
    return bool(letters) and sum(c.isascii() for c in letters) / len(letters) > 0.97


def _for_speech(text: str) -> str:
    """A slash is read aloud as a word ("eğik çizgi"): "I am / You are" is said as "I am, You are"."""
    return " ".join(text.replace(" / ", ", ").replace("/", ", ").split()).strip(" ,")


def voice_parts(sentence: str, native: str) -> list[tuple[str, str]]:
    """Splits a native-language sentence into (text, language) parts for speech: each quoted English line is its own
    English part, the rest stays in the native language. Order is kept; quote marks are not spoken."""
    parts: list[tuple[str, str]] = []
    last = 0
    for m in _QUOTED.finditer(sentence):
        quote = next(g for g in m.groups() if g is not None).strip()
        if not _mostly_english(quote):
            continue
        before = _for_speech(sentence[last:m.start()])
        if before and any(c.isalpha() for c in before):
            parts.append((before, native))
        parts.append((_for_speech(quote), "en"))
        last = m.end()
    rest = _for_speech(sentence[last:])
    if rest and any(c.isalpha() for c in rest):
        parts.append((rest, native))
    return parts or [(_for_speech(sentence), native)]


def quoted_english(text: str) -> list[str]:
    """English sentences Mivo put in quotes (the line to say, the other person's line), in order."""
    out = []
    for m in _QUOTED.finditer(text or ""):
        part = next(g for g in m.groups() if g is not None).strip()
        letters = [c for c in part if c.isalpha()]
        # Mostly plain ASCII letters and at least two words: English, not a Turkish/German phrase.
        if len(part.split()) >= 2 and letters and sum(c.isascii() for c in letters) / len(letters) > 0.97:
            out.append(part)
    return out


async def run_voice_turn(websocket, http_client, system_prompt, history, text,
                         send_json, *, language="tr", allow_completion=False,
                         log_mistake=None, analysis_schema=TurnAnalysis, analysis_rules="",
                         english_quotes=False, correction_override=None, native_fallback=None):
    """One learner turn: stream Mivo's reply to speech, then the analysis (correction, hints). Returns the analysis
    (None when it failed). `analysis_schema`/`analysis_rules`: a room's own analysis fields; `english_quotes`: keep
    quotes whole when splitting sentences and voice quoted English lines in English. `correction_override`: the
    correction was already decided before the reply (unit-end scene: listen first, then speak); it replaces the
    analysis' own correction, so the card always matches what Mivo said."""
    started = time.monotonic()
    context = bounded_history(history)
    analysis_task = None
    analysis = None
    split = extract_complete_sentences_keep_quotes if english_quotes else extract_complete_sentences
    try:
        async with SentenceSpeaker(websocket, http_client, send_json, language, english_quotes,
                                   native_fallback) as speaker:
            parts, buffer = [], ""
            async for delta in stream_voice_reply(system_prompt, context, text):
                buffer += delta
                sentences, buffer = split(buffer)
                for sentence in sentences:
                    sentence = clean_spoken(sentence)
                    if not sentence:
                        continue
                    if not parts:
                        logger.info("voice_first_sentence_ms=%d", (time.monotonic() - started) * 1000)
                    parts.append(sentence)
                    await speaker.speak(sentence)
            tail = clean_spoken(buffer)
            if tail:
                parts.append(tail)
                await speaker.speak(tail)
            reply = " ".join(parts)
            if not reply:
                raise RuntimeError("Empty voice reply")
            # Start secondary work before waiting for remaining audio synthesis.
            async def feedback():
                try:
                    async with asyncio.timeout(8):
                        return await analyze_voice_turn(system_prompt, context, text, reply,
                                                        schema=analysis_schema, extra_rules=analysis_rules)
                except Exception:
                    logger.warning("Voice feedback unavailable (no correction/tips this turn); preserving successful reply", exc_info=True)
                    return None
            analysis_task = asyncio.create_task(feedback())
            await speaker.flush()
            analysis = await analysis_task
        correction = correction_override
        if analysis:
            if correction is None:
                # Deterministic backstop for the prompt's NOISE RULES: case/punctuation-only "errors" never reach the learner.
                correction = drop_trivial_correction(analysis.correction, text)
            analysis.correction = correction
        if correction is not None:
            await send_json({"type": "correction", "data": correction.model_dump()})
        if analysis:
            await send_json({"type": "fluency_score", "value": analysis.fluency_score})
        suggested = list(analysis.suggested_replies) if analysis else []
        suggested_tr = list(analysis.suggested_replies_tr) if analysis else []
        # A "suggestion" that is not an English sentence (a weak model put its explanation there) is not shown.
        if suggested and not all(_is_english(clean_spoken(x)) for x in suggested):
            suggested, suggested_tr = [], []
        suggested = [clean_spoken(x) for x in suggested]
        if not suggested:
            # The analysis failed or came back empty (provider rate limit, slow model): the hint button still gets the
            # English line Mivo asked for ("Bir de sen söyle: \"Yes, I am a new student.\"") instead of staying grey.
            # A question in quotes is the other person's line to ANSWER, not a sentence to repeat.
            suggested, suggested_tr = [q for q in quoted_english(reply) if not q.rstrip().endswith("?")][-1:], []
        if not suggested:
            # Still nothing (no quoted line either): ask for two short answers on their own, so the learner always has
            # a "what could I say?" hint. Small, separate call; a few seconds at most, never breaks the turn.
            try:
                async with asyncio.timeout(6):
                    extra = await asyncio.to_thread(generate_suggested_replies, system_prompt, context, reply)
                suggested = [clean_spoken(x) for x in extra if _is_english(clean_spoken(x))][:2]
            except Exception:
                logger.warning("Fallback suggestions unavailable this turn", exc_info=True)
        await send_json({"type": "turn.complete", "user_text": text, "assistant_text": reply,
                         "suggested_replies": suggested,
                         "suggested_replies_tr": suggested_tr,
                         "coach_tip_tr": analysis.coach_tip_tr if analysis else None})
        if analysis and allow_completion and analysis.is_scene_complete:
            await send_json({"type": "scene.complete", "summary_tr": analysis.completion_summary_tr})
        if analysis and analysis.conversation_ended:
            # The goodbye has been said: the app closes the room and shows its summary once the audio has played.
            await send_json({"type": "session.ending"})
        history.extend([TurnMessage(role="user", content=text), TurnMessage(role="assistant", content=reply)])
        history[:] = bounded_history(history)
        logger.info("voice_turn_ms=%d feedback=%s", (time.monotonic() - started) * 1000, analysis is not None)
        # Persistence must not block the asyncio event loop or delay the reply.
        if correction is not None and log_mistake:
            await asyncio.to_thread(log_mistake, correction)
        return analysis
    finally:
        if analysis_task and not analysis_task.done():
            analysis_task.cancel()
            await asyncio.gather(analysis_task, return_exceptions=True)
