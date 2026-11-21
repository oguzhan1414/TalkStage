import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import { audioModeReady, audioModeSwitching } from './audioMode';

/**
 * Plays the voice clips shipped in the app (lesson words and lines) with no wait.
 *
 * A few players are kept loaded and rewound instead of making a new one for every clip (the lesson sound effects
 * work the same way, lib/sfx.ts): making a player and loading the file on each tap was what made a clip start
 * 1-3 s late, and a player that had not started within 1.2 s used to be thrown away and made again, so the clip
 * came late or was skipped. `warmClip` loads the next clip while the learner is still on this one.
 *
 * The pool stays small on purpose: every loaded player holds a decoder, and Android runs out of them (then clips
 * stay silent).
 */
const POOL_MAX = 5;

type Entry = { player: AudioPlayer; used: number };
const pool = new Map<number, Entry>();

type Playing = { player: AudioPlayer; owner: object | undefined; finish: () => void };
let current: Playing | null = null;

function release(clip: number) {
  const e = pool.get(clip);
  if (!e) return;
  pool.delete(clip);
  try {
    e.player.remove();
  } catch {
    // already gone
  }
}

function evictOne() {
  let oldest: number | null = null;
  let oldestUsed = Infinity;
  pool.forEach((e, clip) => {
    if (current?.player === e.player) return;
    if (e.used < oldestUsed) {
      oldestUsed = e.used;
      oldest = clip;
    }
  });
  if (oldest !== null) release(oldest);
}

function playerFor(clip: number): AudioPlayer {
  const hit = pool.get(clip);
  if (hit) {
    hit.used = Date.now();
    return hit.player;
  }
  while (pool.size >= POOL_MAX) {
    const before = pool.size;
    evictOne();
    if (pool.size === before) break;
  }
  const player = createAudioPlayer(clip, { updateInterval: 100 });
  player.shouldCorrectPitch = true;
  pool.set(clip, { player, used: Date.now() });
  return player;
}

/** Load a clip now so that playing it later starts at once. */
export function warmClip(clip: number | undefined) {
  if (clip === undefined || pool.has(clip)) return;
  try {
    playerFor(clip);
  } catch {
    // a clip that cannot load simply is not warmed
  }
}

/** Stop the clip that is playing. With an owner, only if that owner started it. */
export function stopClip(owner?: object) {
  if (!current) return;
  if (owner && current.owner !== owner) return;
  current.finish();
}

/** Pause / resume the clip that is playing (the listen button's pause). */
export function pauseClip(owner?: object): boolean {
  if (!current || (owner && current.owner !== owner)) return false;
  try {
    current.player.pause();
    return true;
  } catch {
    return false;
  }
}

export function resumeClip(owner?: object): boolean {
  if (!current || (owner && current.owner !== owner)) return false;
  try {
    current.player.play();
    return true;
  } catch {
    return false;
  }
}

/** Plays one clip from the start; resolves when it ends, is stopped, or could not play. */
export function playClip(clip: number, rate = 1, owner?: object): Promise<void> {
  stopClip();
  return new Promise<void>((resolve) => {
    let player: AudioPlayer;
    try {
      player = playerFor(clip);
    } catch {
      resolve();
      return;
    }
    let done = false;
    let started = false;
    let endTimer: ReturnType<typeof setTimeout> | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let sub: { remove: () => void } | null = null;

    const finish = () => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      if (endTimer) clearTimeout(endTimer);
      sub?.remove();
      sub = null;
      if (current?.player === player) current = null;
      try {
        player.pause();
      } catch {
        // released already
      }
      resolve();
    };
    current = { player, owner, finish };

    sub = player.addListener('playbackStatusUpdate', (status) => {
      if (done) return;
      if (status.didJustFinish) {
        finish();
        return;
      }
      if (status.playing && !started) {
        started = true;
        // The "finished" event is sometimes missed: also end by the clip's own length.
        if (status.duration > 0) {
          const left = Math.max(0, status.duration - (status.currentTime ?? 0));
          endTimer = setTimeout(finish, (left * 1000) / rate + 400);
        }
      }
    });

    const go = () => {
      if (done) return;
      try {
        player.setPlaybackRate(rate, 'high');
        // A kept player sits at its end (or mid-way, if it was stopped): back to the start.
        if ((player.currentTime ?? 0) > 0.02) player.seekTo(0).catch(() => {});
        player.play();
      } catch {
        finish();
      }
    };
    // Right after a recording the session is still switching back to playback: wait for that only.
    if (audioModeSwitching()) audioModeReady().then(go);
    else go();

    // play() asked before the file was ready is sometimes dropped: ask again on the same player.
    timers.push(
      setTimeout(() => {
        if (!done && !started && !player.playing) go();
      }, 500)
    );
    // Still nothing: this player is broken; drop it so the next tap makes a fresh one.
    timers.push(
      setTimeout(() => {
        if (done || started || player.playing) return;
        if (current?.player === player) current = null;
        done = true;
        timers.forEach(clearTimeout);
        sub?.remove();
        release(clip);
        resolve();
      }, 2500)
    );
    timers.push(setTimeout(finish, 20000));
  });
}
