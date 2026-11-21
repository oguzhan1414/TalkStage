import { setAudioModeAsync } from 'expo-audio';

/**
 * Playback mode for every sound of the app: heard with the phone on silent / vibrate too, and not in recording mode.
 * On Android expo-audio silently skips play() while the ringer is off unless playsInSilentMode is set, and a recorder
 * leaves the session in recording mode; so this runs at start-up and when a recording ends. It is not run before
 * each clip any more: re-configuring the session right as a clip starts made the clip start late or stay silent.
 */
let pending: Promise<void> = Promise.resolve();
let switching = false;

function track(p: Promise<void>): Promise<void> {
  switching = true;
  const job = p.catch(() => {}).finally(() => {
    if (pending === job) switching = false;
  });
  pending = job;
  return job;
}

/** Back to playback mode. Callers may await it; nobody has to. */
export function ensurePlaybackMode(): Promise<void> {
  return track(setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }));
}

/** Recording mode, for the recorder. */
export function ensureRecordingMode(): Promise<void> {
  return track(setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true }));
}

/** True while a mode switch is still going; a clip waits for it (only right after a recording). */
export function audioModeSwitching(): boolean {
  return switching;
}

/** Resolves when the last mode switch is done. */
export function audioModeReady(): Promise<void> {
  return pending;
}

// As soon as the first sound module is imported, long before the first word is read.
ensurePlaybackMode();
