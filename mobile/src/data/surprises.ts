import AsyncStorage from '@react-native-async-storage/async-storage';

import { loc, type Loc, type PathEpisode } from './path';

/**
 * Mivo's surprises at the end of a lesson: not every time and not always the same kind, so finishing stays a little
 * exciting. Every surprise is something real to learn and keep, never points or badges the server does not grant:
 * - phrase: a short everyday English expression, with its meaning (can go into the word bank),
 * - note:   a small fact about English in Britain (the story is in Bristol) around one phrase,
 * - say:    one line from this episode as a "say it to someone today" challenge.
 */

export type Surprise =
  | { kind: 'phrase'; id: string; en: string; meaning: string; example: string }
  | { kind: 'note'; id: string; en: string; text: string }
  | { kind: 'say'; id: string; en: string; meaning: string };

/** How often a lesson end brings a surprise. */
const CHANCE = 0.45;
const SEEN_KEY = 'spekvia.surprises.seen';
const LAST_KIND_KEY = 'spekvia.surprises.lastKind';

const PHRASES: { id: string; en: string; example: string; meaning: Loc }[] = [
  { id: 'no-worries', en: 'No worries.', example: '"Sorry I\'m late!" "No worries."', meaning: { tr: 'Sorun değil, dert etme.', en: "It's fine, don't worry about it.", es: 'No pasa nada, tranquilo.', pt: 'Sem problema, relaxa.', de: 'Kein Problem, alles gut.' } },
  { id: 'take-your-time', en: 'Take your time.', example: "There's no hurry. Take your time.", meaning: { tr: 'Acele etme, rahat ol.', en: "There's no hurry.", es: 'Tómate tu tiempo, sin prisa.', pt: 'Sem pressa, leve o tempo que precisar.', de: 'Lass dir Zeit, keine Eile.' } },
  { id: 'piece-of-cake', en: 'Piece of cake!', example: 'The test? Piece of cake!', meaning: { tr: 'Çocuk oyuncağı, çok kolay.', en: 'Very easy.', es: 'Pan comido, muy fácil.', pt: 'Moleza, muito fácil.', de: 'Ein Kinderspiel, ganz leicht.' } },
  { id: 'all-ears', en: "I'm all ears.", example: "Tell me everything. I'm all ears.", meaning: { tr: 'Can kulağıyla dinliyorum.', en: "I'm listening carefully.", es: 'Soy todo oídos.', pt: 'Sou todo ouvidos.', de: 'Ich bin ganz Ohr.' } },
  { id: 'fingers-crossed', en: 'Fingers crossed!', example: 'My interview is tomorrow. Fingers crossed!', meaning: { tr: 'Umarım iyi geçer (şans dileği).', en: 'I hope it goes well.', es: '¡Crucemos los dedos!', pt: 'Vamos torcer!', de: 'Daumen drücken!' } },
  { id: 'up-to-you', en: "It's up to you.", example: '"Pizza or pasta?" "It\'s up to you."', meaning: { tr: 'Sana kalmış, sen karar ver.', en: 'You decide.', es: 'Depende de ti, tú decides.', pt: 'Você que sabe, você decide.', de: 'Das liegt bei dir, du entscheidest.' } },
  { id: 'better-late', en: 'Better late than never.', example: 'You came! Better late than never.', meaning: { tr: 'Geç olsun, güç olmasın.', en: "It's good that it happened, even if late.", es: 'Más vale tarde que nunca.', pt: 'Antes tarde do que nunca.', de: 'Besser spät als nie.' } },
  { id: 'under-the-weather', en: "I'm a bit under the weather.", example: "I'm staying home. I'm a bit under the weather.", meaning: { tr: 'Biraz keyifsizim, hasta gibiyim.', en: 'I feel a little ill.', es: 'Estoy un poco pachucho.', pt: 'Estou meio indisposto.', de: 'Ich bin nicht ganz auf dem Damm.' } },
  { id: 'call-it-a-day', en: "Let's call it a day.", example: "It's late. Let's call it a day.", meaning: { tr: 'Bugünlük bu kadar yeter.', en: "Let's stop for today.", es: 'Dejémoslo por hoy.', pt: 'Vamos encerrar por hoje.', de: 'Machen wir für heute Schluss.' } },
  { id: 'hang-on', en: 'Hang on a second.', example: 'Hang on a second, I need my keys.', meaning: { tr: 'Bir saniye bekle.', en: 'Wait a moment.', es: 'Espera un segundo.', pt: 'Espera um segundo.', de: 'Moment mal, warte kurz.' } },
  { id: 'same-here', en: 'Same here.', example: '"I love this song." "Same here!"', meaning: { tr: 'Ben de öyle.', en: 'Me too.', es: 'Yo también.', pt: 'Eu também.', de: 'Geht mir genauso.' } },
  { id: 'my-pleasure', en: 'My pleasure.', example: '"Thanks for your help!" "My pleasure."', meaning: { tr: 'Rica ederim, ne demek.', en: 'You are welcome (I was happy to help).', es: 'Un placer, de nada.', pt: 'O prazer é meu, de nada.', de: 'Gern geschehen.' } },
];

const NOTES: { id: string; en: string; text: Loc }[] = [
  { id: 'cheers', en: 'Cheers!', text: { tr: "İngiltere'de 'Cheers!' sadece kadeh kaldırırken değil, 'teşekkürler' demek için de çok kullanılır.", en: "In the UK, 'Cheers!' isn't only for raising a glass: people also say it to mean 'thanks'.", es: "En el Reino Unido, 'Cheers!' no es solo para brindar: también se usa para decir 'gracias'.", pt: "No Reino Unido, 'Cheers!' não é só para brindar: também quer dizer 'obrigado'.", de: "In Großbritannien sagt man 'Cheers!' nicht nur beim Anstoßen, sondern auch für 'danke'." } },
  { id: 'cuppa', en: 'Fancy a cuppa?', text: { tr: "'Cuppa' bir fincan çay demek. 'Fancy a cuppa?' = 'Çay ister misin?' İngilizler bunu çok sever.", en: "A 'cuppa' is a cup of tea. 'Fancy a cuppa?' means 'Would you like some tea?'", es: "'Cuppa' es una taza de té. 'Fancy a cuppa?' significa '¿Te apetece un té?'", pt: "'Cuppa' é uma xícara de chá. 'Fancy a cuppa?' quer dizer 'Quer um chá?'", de: "'Cuppa' ist eine Tasse Tee. 'Fancy a cuppa?' heißt 'Lust auf einen Tee?'" } },
  { id: 'weather', en: "Lovely day, isn't it?", text: { tr: "İngiltere'de sohbete havadan başlamak çok doğaldır. 'Lovely day, isn't it?' mükemmel bir açılış.", en: "In Britain, the weather is the classic way to start a chat. 'Lovely day, isn't it?' works everywhere.", es: "En Gran Bretaña, el tiempo es la forma clásica de empezar una charla. 'Lovely day, isn't it?' funciona siempre.", pt: "Na Grã-Bretanha, o tempo é o jeito clássico de puxar conversa. 'Lovely day, isn't it?' funciona sempre.", de: "In Großbritannien beginnt man Gespräche gern mit dem Wetter. 'Lovely day, isn't it?' passt immer." } },
  { id: 'alright', en: 'Alright?', text: { tr: "Bristol'da biri sana 'Alright?' derse bir sorun yok: sadece 'Selam, nasılsın?' demek.", en: "If someone in Bristol says 'Alright?', nothing is wrong: it just means 'Hi, how are you?'", es: "Si alguien en Bristol te dice 'Alright?', no pasa nada: solo significa 'Hola, ¿qué tal?'", pt: "Se alguém em Bristol disser 'Alright?', está tudo bem: só quer dizer 'Oi, tudo bem?'", de: "Sagt jemand in Bristol 'Alright?', ist nichts passiert: Es heißt einfach 'Hallo, wie geht's?'" } },
  { id: 'queue', en: "Is this the queue?", text: { tr: "'Queue' sıra demek. İngiltere'de herkes sıraya girer; emin değilsen 'Is this the queue?' diye sor.", en: "'Queue' means a line of people. In the UK everyone queues; if you're not sure, ask 'Is this the queue?'", es: "'Queue' es una fila. En el Reino Unido todos hacen cola; si dudas, pregunta 'Is this the queue?'", pt: "'Queue' é uma fila. No Reino Unido todo mundo faz fila; na dúvida, pergunte 'Is this the queue?'", de: "'Queue' ist eine Warteschlange. In Großbritannien stellt man sich immer an; frag im Zweifel 'Is this the queue?'" } },
  { id: 'mate', en: 'Thanks, mate!', text: { tr: "'Mate' arkadaş demek. İngiltere'de tanımadığın birine bile samimi bir 'Thanks, mate!' denebilir.", en: "'Mate' means friend. In the UK you can even say a friendly 'Thanks, mate!' to a stranger.", es: "'Mate' significa amigo. En el Reino Unido puedes decir un amable 'Thanks, mate!' incluso a un desconocido.", pt: "'Mate' quer dizer amigo. No Reino Unido dá para dizer um simpático 'Thanks, mate!' até para um desconhecido.", de: "'Mate' heißt Kumpel. In Großbritannien sagt man sogar Fremden freundlich 'Thanks, mate!'" } },
];

async function readSeen(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(SEEN_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

/** Maybe a surprise for this lesson end (null most of the time); a kind is not repeated twice in a row. */
export async function drawSurprise(episode: PathEpisode): Promise<Surprise | null> {
  if (Math.random() > CHANCE) return null;
  const seen = await readSeen();
  const lastKind = await AsyncStorage.getItem(LAST_KIND_KEY).catch(() => null);
  const pick = <T extends { id: string }>(list: T[]) => {
    const fresh = list.filter((x) => !seen.has(x.id));
    const pool = fresh.length ? fresh : list;
    return pool[Math.floor(Math.random() * pool.length)];
  };
  const sayLines = episode.say.filter(Boolean);
  const kinds = (['phrase', 'note', 'say'] as const).filter((k) => k !== lastKind && (k !== 'say' || sayLines.length > 0));
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  let surprise: Surprise;
  if (kind === 'phrase') {
    const p = pick(PHRASES);
    surprise = { kind, id: p.id, en: p.en, meaning: loc(p.meaning), example: p.example };
  } else if (kind === 'note') {
    const n = pick(NOTES);
    surprise = { kind, id: n.id, en: n.en, text: loc(n.text) };
  } else {
    const en = sayLines[Math.floor(Math.random() * sayLines.length)];
    const match = episode.sentences.find((s) => s.en.trim() === en.trim());
    surprise = { kind, id: `say-${en}`, en, meaning: match ? loc(match.native) : '' };
  }
  seen.add(surprise.id);
  void AsyncStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  void AsyncStorage.setItem(LAST_KIND_KEY, surprise.kind);
  return surprise;
}
