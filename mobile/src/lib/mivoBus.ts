/**
 * Signals for the animated Mivo face (components/MivoFace.tsx): an answer was right or wrong, Mivo starts or stops
 * reading a word. Lesson steps send them at the moment they happen; every Mivo face on screen reacts. Nothing breaks
 * when no face is listening.
 */
export type MivoSignal = 'correct' | 'wrong' | 'talkStart' | 'talkEnd';

const listeners = new Set<(signal: MivoSignal) => void>();

export function subscribeMivo(listener: (signal: MivoSignal) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function mivoSignal(signal: MivoSignal) {
  listeners.forEach((l) => {
    try {
      l(signal);
    } catch {
      // a face that fails must not break the lesson
    }
  });
}

/** A right or wrong answer. */
export function mivoReact(ok: boolean) {
  mivoSignal(ok ? 'correct' : 'wrong');
}
