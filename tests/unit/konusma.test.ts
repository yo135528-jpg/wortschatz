import { describe, expect, it } from 'vitest';
import { MAX_LOG_CHARS, buildSpeakingPrompt, countByKind, parseSpeaking, type SpeakingTopicInput } from '../../src/domain/konusma';
import {
  dueTopicIds,
  lastLog,
  mergeSpeakingProgress,
  nextDueAt,
  recordSession,
  speakingProgressChanged,
  speakingStatus,
  topicDueAt,
  type SpeakingProgress,
} from '../../src/domain/speakingProgress';
import { endOfStudyDay } from '../../src/scheduling/day';
import { createSpeakingScheduler } from '../../src/scheduling/fsrs';
import { createBackup, parseBackup } from '../../src/storage/backup';
import { mergeBackups } from '../../src/storage/sync';
import { DEFAULT_SETTINGS } from '../../src/storage/types';
import { SPEAKING_TOPICS } from '../fixtures/konusma';

const scheduler = await createSpeakingScheduler(false);
const t0 = new Date('2026-12-01T10:00:00Z');
const day = 24 * 60 * 60 * 1000;
const topics = parseSpeaking(SPEAKING_TOPICS);
const [rolle, meinung] = topics as [(typeof topics)[number], (typeof topics)[number]];

describe('speaking topics: schema', () => {
  const clone = (): SpeakingTopicInput[] => structuredClone(SPEAKING_TOPICS);

  it('parses the fixture and counts kinds', () => {
    expect(topics).toHaveLength(2);
    expect(countByKind(topics)).toEqual({ rolle: 1, meinung: 1, vortrag: 0, erzaehlen: 0 });
  });

  it('requires roles for role plays and forbids them elsewhere', () => {
    const noRoles = clone();
    delete noRoles[0]!.roles;
    expect(() => parseSpeaking(noRoles)).toThrow(/needs roles/);
    const extraRoles = clone();
    extraRoles[1]!.roles = extraRoles[0]!.roles;
    expect(() => parseSpeaking(extraRoles)).toThrow(/only role plays/);
  });

  it('rejects duplicate ids, duplicate phrases and too few points', () => {
    const dup = clone();
    dup[1]!.id = dup[0]!.id;
    expect(() => parseSpeaking(dup)).toThrow(/duplicate id/);
    const samePhrase = clone();
    samePhrase[0]!.phrases[1] = samePhrase[0]!.phrases[0]!;
    expect(() => parseSpeaking(samePhrase)).toThrow(/unique/);
    const fewPoints = clone();
    fewPoints[0]!.points = fewPoints[0]!.points.slice(0, 3);
    expect(() => parseSpeaking(fewPoints)).toThrow();
  });

  it('checks everyday-life links against the curriculum when given', () => {
    expect(() => parseSpeaking(SPEAKING_TOPICS, new Set(['bad']))).not.toThrow();
    expect(() => parseSpeaking(SPEAKING_TOPICS, new Set(['kueche']))).toThrow(/unknown everyday-life lesson "bad"/);
  });
});

describe('buildSpeakingPrompt', () => {
  it('contains the task, roles, points, phrases and the fixed protocol format', () => {
    const prompt = buildSpeakingPrompt(rolle);
    expect(prompt).toContain(`Thema: ${rolle.titleDe}`);
    expect(prompt).toContain(`Aufgabe: ${rolle.task.de}`);
    expect(prompt).toContain('Meine Rolle: Mieterin');
    expect(prompt).toContain('Deine Rolle: Nachbar');
    for (const point of rolle.points) expect(prompt).toContain(`- ${point.de}`);
    for (const phrase of rolle.phrases) expect(prompt).toContain(`- ${phrase.de}`);
    expect(prompt).toContain(`FEHLERPROTOKOLL – ${rolle.titleDe}`);
    expect(prompt).toContain('Mein Satz: … → Korrigiert: …');
    expect(prompt).toContain('„Ende“');
    expect(prompt).not.toContain('Geçen sefer');
  });

  it('has no roles section outside role plays and a kind-specific start', () => {
    const prompt = buildSpeakingPrompt(meinung);
    expect(prompt).not.toContain('Meine Rolle');
    expect(prompt).toContain('konuyu bir cümleyle aç');
  });

  it('adds the last mistakes and cuts very long logs', () => {
    expect(buildSpeakingPrompt(meinung, '1. Mein Satz: Ich habe gegeht')).toContain('Ich habe gegeht');
    const long = 'x'.repeat(MAX_LOG_CHARS + 500);
    const prompt = buildSpeakingPrompt(meinung, long);
    expect(prompt).toContain(`${'x'.repeat(MAX_LOG_CHARS)} …`);
    expect(prompt).not.toContain('x'.repeat(MAX_LOG_CHARS + 1));
    expect(buildSpeakingPrompt(meinung, '   ')).not.toContain('Geçen sefer');
  });
});

describe('speaking progress', () => {
  const once = (rating: 'zor' | 'takildim' | 'akici', log = '', progress: SpeakingProgress = {}, now = t0) =>
    recordSession(progress, rolle.id, rating, log, scheduler, now);

  it('a topic is new until the first session', () => {
    expect(speakingStatus(undefined, t0)).toEqual({ kind: 'new' });
    expect(dueTopicIds({}, t0)).toEqual([]);
    expect(nextDueAt({})).toBeNull();
  });

  it('never comes back on the same study day, even after "Zorlandım"', () => {
    const progress = once('zor', 'Fehler');
    const state = progress[rolle.id]!;
    expect(state.sessions).toEqual([{ at: t0.toISOString(), rating: 'zor', log: 'Fehler' }]);
    expect(topicDueAt(state).getTime()).toBe(endOfStudyDay(t0).getTime());
    expect(speakingStatus(state, t0).kind).toBe('later');
    expect(speakingStatus(state, new Date(t0.getTime() + day)).kind).toBe('due');
  });

  it('"Akıcıydı" schedules further out than "Zorlandım", and again further after a second good session', () => {
    const hard = topicDueAt(once('zor')[rolle.id]!);
    const good = once('akici');
    const firstGood = topicDueAt(good[rolle.id]!);
    expect(firstGood.getTime()).toBeGreaterThan(hard.getTime());
    const second = recordSession(good, rolle.id, 'akici', '', scheduler, firstGood);
    const secondGood = topicDueAt(second[rolle.id]!);
    expect(secondGood.getTime() - firstGood.getTime()).toBeGreaterThan(firstGood.getTime() - t0.getTime());
    expect(second[rolle.id]!.sessions).toHaveLength(2);
  });

  it('lists due topics, most overdue first, and remembers the last non-empty log', () => {
    let progress = once('zor', 'erste Fehler');
    progress = recordSession(progress, meinung.id, 'zor', '', scheduler, new Date(t0.getTime() + 60_000));
    const later = new Date(t0.getTime() + 3 * day);
    expect(dueTopicIds(progress, later)).toEqual([rolle.id, meinung.id]);
    progress = recordSession(progress, rolle.id, 'takildim', '  ', scheduler, later);
    expect(lastLog(progress[rolle.id])).toBe('erste Fehler');
    expect(lastLog(progress[meinung.id])).toBeNull();
  });

  it('survives a JSON round trip (localStorage, backups)', () => {
    const progress: SpeakingProgress = JSON.parse(JSON.stringify(once('akici')));
    const again = recordSession(progress, rolle.id, 'akici', '', scheduler, topicDueAt(progress[rolle.id]!));
    expect(again[rolle.id]!.sessions).toHaveLength(2);
  });
});

describe('speaking progress: device sync', () => {
  it('unions sessions and keeps the most recently practised card', () => {
    const phone = recordSession({}, rolle.id, 'zor', 'Handy', scheduler, t0);
    const laptop = recordSession({}, rolle.id, 'akici', 'Laptop', scheduler, new Date(t0.getTime() + day));
    const merged = mergeSpeakingProgress(phone, laptop);
    expect(merged[rolle.id]!.sessions.map((s) => s.log)).toEqual(['Handy', 'Laptop']);
    expect(merged[rolle.id]!.card).toEqual(laptop[rolle.id]!.card);
    expect(speakingProgressChanged(phone, merged)).toBe(true);
    expect(speakingProgressChanged(merged, mergeSpeakingProgress(merged, merged))).toBe(false);
  });

  it('travels with backups and device sync; older backups without it still load', () => {
    const progress = recordSession({}, meinung.id, 'takildim', 'Log', scheduler, t0);
    const withSpeaking = parseBackup(JSON.stringify(createBackup([], [], DEFAULT_SETTINGS, t0, {}, {}, progress)));
    expect(withSpeaking.speaking[meinung.id]!.sessions[0]!.log).toBe('Log');
    const { speaking: _speaking, ...old } = createBackup([], [], DEFAULT_SETTINGS, t0);
    const legacy = parseBackup(JSON.stringify(old));
    expect(legacy.speaking).toEqual({});
    expect(mergeBackups(legacy, withSpeaking, t0).speaking[meinung.id]!.sessions).toHaveLength(1);
  });
});
