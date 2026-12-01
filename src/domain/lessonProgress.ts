/**
 * Which lessons the learner marked as done, keyed "<collection>:<lessonId>" (e.g. "alltag:banyo").
 * Un-marking keeps the entry with `done: false`, so the newest change wins across devices
 * instead of a union bringing a lesson back.
 */
export interface LessonMark {
  done: boolean;
  /** ISO time of the last change. */
  at: string;
}

export type LessonProgress = Record<string, LessonMark>;

export function lessonKey(collection: string, lessonId: string): string {
  return `${collection}:${lessonId}`;
}

export function isLessonDone(progress: LessonProgress, key: string): boolean {
  return progress[key]?.done === true;
}

export function setLessonDone(progress: LessonProgress, key: string, done: boolean, now: Date): LessonProgress {
  return { ...progress, [key]: { done, at: now.toISOString() } };
}

/** Per lesson, the most recent change wins; on a tie the local copy stays. */
export function mergeLessonProgress(local: LessonProgress, remote: LessonProgress): LessonProgress {
  const merged: LessonProgress = { ...remote };
  for (const [key, mark] of Object.entries(local)) {
    const other = merged[key];
    if (!other || mark.at >= other.at) merged[key] = mark;
  }
  return merged;
}

/** True when the remote side changed at least one lesson. */
export function lessonProgressChanged(local: LessonProgress, merged: LessonProgress): boolean {
  return Object.entries(merged).some(([key, mark]) => local[key]?.at !== mark.at || local[key]?.done !== mark.done);
}
