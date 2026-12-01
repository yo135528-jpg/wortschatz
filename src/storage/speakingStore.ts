import type { SpeakingProgress } from '../domain/speakingProgress';

const KEY = 'wortschatz.speaking';

/**
 * Speaking topics (schedule + pasted mistakes) live in localStorage like the lesson progress:
 * small, separate from the card FSRS state, included in backups and device sync.
 */
export function readSpeakingProgress(): SpeakingProgress {
  if (typeof localStorage === 'undefined') return {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as SpeakingProgress) : {};
  } catch {
    return {};
  }
}

/** Replaces the stored progress (after a session, backup import, device sync). */
export function writeSpeakingProgress(progress: SpeakingProgress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Private mode: nothing to restore into.
  }
}
