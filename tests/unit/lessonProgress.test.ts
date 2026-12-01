import { describe, expect, it } from 'vitest';
import {
  isLessonDone,
  lessonKey,
  lessonProgressChanged,
  mergeLessonProgress,
  setLessonDone,
} from '../../src/domain/lessonProgress';
import { createBackup, parseBackup } from '../../src/storage/backup';
import { hasRemoteChanges, mergeBackups } from '../../src/storage/sync';
import { DEFAULT_SETTINGS } from '../../src/storage/types';

const t1 = new Date('2026-12-01T10:00:00Z');
const t2 = new Date('2026-12-02T10:00:00Z');
const key = lessonKey('alltag', 'banyo');

describe('lesson progress', () => {
  it('marks and un-marks a lesson, keeping the time of the change', () => {
    const done = setLessonDone({}, key, true, t1);
    expect(isLessonDone(done, key)).toBe(true);
    const undone = setLessonDone(done, key, false, t2);
    expect(isLessonDone(undone, key)).toBe(false);
    expect(undone[key]).toEqual({ done: false, at: t2.toISOString() });
  });

  it('merges per lesson: the newest change wins, so un-marking also travels', () => {
    const phone = setLessonDone({}, key, false, t2);
    const laptop = setLessonDone(setLessonDone({}, key, true, t1), 'alltag:yaya', true, t1);
    const merged = mergeLessonProgress(phone, laptop);
    expect(isLessonDone(merged, key)).toBe(false);
    expect(isLessonDone(merged, 'alltag:yaya')).toBe(true);
    expect(lessonProgressChanged(phone, merged)).toBe(true);
    expect(lessonProgressChanged(merged, merged)).toBe(false);
  });

  it('travels in backups and device sync; old backups without it still load', () => {
    const progress = setLessonDone({}, key, true, t1);
    const local = parseBackup(JSON.stringify(createBackup([], [], DEFAULT_SETTINGS, t1)));
    const remote = parseBackup(JSON.stringify(createBackup([], [], DEFAULT_SETTINGS, t1, {}, progress)));
    expect(local.lessons).toEqual({});
    expect(remote.lessons).toEqual(progress);
    const merged = mergeBackups(local, remote, t2);
    expect(isLessonDone(merged.lessons, key)).toBe(true);
    expect(hasRemoteChanges(local, merged)).toBe(true);
  });
});
