import { setLessonDone, type LessonProgress } from '../domain/lessonProgress';

const KEY = 'wortschatz.lesson-progress';

/**
 * Finished lessons live in localStorage (like the drill results): low stakes, never part of
 * the FSRS state. They are included in backups and device sync.
 */
export function readLessonProgress(): LessonProgress {
  if (typeof localStorage === 'undefined') return {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as LessonProgress) : {};
  } catch {
    return {};
  }
}

/** Replaces the stored progress (backup import, device sync). */
export function writeLessonProgress(progress: LessonProgress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Private mode: nothing to restore into.
  }
}

export function saveLessonDone(key: string, done: boolean, now = new Date()): LessonProgress {
  const next = setLessonDone(readLessonProgress(), key, done, now);
  writeLessonProgress(next);
  return next;
}
