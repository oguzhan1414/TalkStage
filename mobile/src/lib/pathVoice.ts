import { useCallback, useEffect, useRef } from 'react';

import { PATH_AUDIO } from '../assets/pathAudio';
import { WORD_AUDIO } from '../assets/wordAudio';
import { usePronunciation } from '../hooks/usePronunciation';
import { playClip, stopClip, warmClip } from './clipPlayer';
import { mivoSignal } from './mivoBus';
import { pathAudioKey } from './pathAudioKey';

/**
 * Pre-made voice clip of a learning-path text, from the app bundle (assets/audio/path, made by
 * backend/scripts/generate_path_audio.py) or the word list (assets/audio/words).
 */
export function pathClip(text: string): number | undefined {
  const key = pathAudioKey(text);
  return PATH_AUDIO[key] ?? WORD_AUDIO[key];
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
let talkTurn = 0;


/**
 * Plays path texts with the pre-made character voices, and falls back to the server voice (usePronunciation) for
 * texts that have no clip. `sayAll` reads several lines one after another (a piece of the story).
 */
export function usePathVoice() {
  const { pronounce, stop: stopServerVoice } = usePronunciation();
  const owner = useRef({}).current;
  const runRef = useRef(0);

  const stop = useCallback(() => {
    runRef.current += 1;
    stopClip(owner);
    stopServerVoice();
  }, [owner, stopServerVoice]);

  // Leaving the screen silences the voice.
  useEffect(() => stop, [stop]);

  const playOne = useCallback(
    (text: string, rate: number): Promise<void> => {
      const clip = pathClip(text);
      if (clip !== undefined) return playClip(clip, rate, owner);
      // No clip: the server voice; wait about as long as the line takes so a sequence does not overlap.
      return new Promise((resolve) => {
        pronounce(text, { rate })
          .catch(() => {})
          .finally(() => setTimeout(resolve, Math.max(900, text.split(/\s+/).length * 420) / rate));
      });
    },
    [owner, pronounce]
  );

  /** Say one text (stops whatever is playing). Mivo's face moves its mouth meanwhile (lib/mivoBus). */
  const say = useCallback(
    async (text: string, options?: { rate?: number }) => {
      stop();
      const turn = ++talkTurn;
      mivoSignal('talkStart');
      try {
        await playOne(text, options?.rate ?? 1);
      } finally {
        // A newer word may already be playing: only the last one closes the mouth.
        if (turn === talkTurn) mivoSignal('talkEnd');
      }
    },
    [stop, playOne]
  );

  /** Say several texts in a row, with a short breath between them. */
  const sayAll = useCallback(
    /** `onLine`: the index of the line being read, then null when the reading ends or is stopped. */
    async (texts: string[], options?: { rate?: number; onLine?: (index: number | null) => void }) => {
      stop();
      const run = runRef.current;
      try {
        for (let i = 0; i < texts.length; i += 1) {
          if (runRef.current !== run) return;
          options?.onLine?.(i);
          // The next line loads while this one plays, so there is no gap between them.
          if (i + 1 < texts.length) warmClip(pathClip(texts[i + 1]));
          await playOne(texts[i], options?.rate ?? 1);
          if (runRef.current !== run) return;
          await pause(200);
        }
      } finally {
        options?.onLine?.(null);
      }
    },
    [stop, playOne]
  );

  return { say, sayAll, stop };
}

/** Load the clips of texts the learner is about to hear (the next card), so they start at once. */
export function warmTexts(texts: (string | undefined)[]) {
  texts.forEach((t) => t && warmClip(pathClip(t)));
}
