import { describe, expect, it } from 'vitest';
import { areaProgress, nextLesson, parseAlltag, type AlltagLessonInput } from '../../src/domain/alltag';
import { alltagKey, alltagNote, alltagNotes, isAlltagKey } from '../../src/domain/alltagCards';
import { parseNotes } from '../../src/domain/schema';
import { topicPhrases } from '../../src/domain/street';
import { ALLTAG_AREAS, ALLTAG_LESSONS } from '../fixtures/alltag';

/** A deep copy of the fixture lessons, so each test can break one rule. */
const lessons = (): AlltagLessonInput[] => structuredClone(ALLTAG_LESSONS);
const errorOf = (input: AlltagLessonInput[]) => {
  try {
    parseAlltag(ALLTAG_AREAS, input);
    return '';
  } catch (error) {
    return (error as Error).message;
  }
};
const phrasesOf = (lesson: AlltagLessonInput) => {
  const block = lesson.blocks.find((b) => b.type === 'phrases');
  if (block?.type !== 'phrases') throw new Error('fixture lesson has no phrases');
  return block.items;
};

describe('everyday-life curriculum', () => {
  it('joins the map with the written lessons; unwritten ones stay as slots', () => {
    const alltag = parseAlltag(ALLTAG_AREAS, ALLTAG_LESSONS);
    expect(alltag.lessons.map((lesson) => lesson.id)).toEqual(['bad', 'gehweg']);
    const haus = alltag.areas[0]!;
    expect(haus.entries.map((entry) => [entry.ref.id, entry.lesson !== null])).toEqual([
      ['bad', true],
      ['kueche', false],
      ['keller', false],
    ]);
    // Titles and icon come from the map, the area from the map position.
    expect(alltag.lessons[0]).toMatchObject({ titleTr: 'Banyo', icon: '🛁', area: 'haus' });
  });

  it('counts progress per area and finds the next lesson across areas', () => {
    const alltag = parseAlltag(ALLTAG_AREAS, ALLTAG_LESSONS);
    expect(areaProgress(alltag.areas[0]!, (id) => id === 'bad')).toEqual({ done: 1, ready: 1, total: 3 });
    expect(nextLesson(alltag, 'bad')?.id).toBe('gehweg');
    expect(nextLesson(alltag, 'gehweg')).toBeNull();
  });

  it('requires an explanation and an example for every phrase', () => {
    const noNote = lessons();
    delete phrasesOf(noNote[0]!)[0]!.note;
    expect(errorOf(noNote)).toContain('needs a note');

    const noExample = lessons();
    delete phrasesOf(noExample[0]!)[1]!.example;
    expect(errorOf(noExample)).toContain('needs an example sentence');
  });

  it('requires a dialogue and at least three explained self-checks', () => {
    const noDialogue = lessons();
    noDialogue[0]!.blocks = noDialogue[0]!.blocks.filter((block) => block.type !== 'dialogue');
    expect(errorOf(noDialogue)).toContain('needs a dialogue');

    const fewChecks = lessons();
    fewChecks[0]!.blocks = fewChecks[0]!.blocks.filter((block, i, all) => block.type !== 'check' || i === all.length - 1);
    expect(errorOf(fewChecks)).toContain('at least 3 self-checks');

    const noExplain = lessons();
    const check = noExplain[0]!.blocks.find((block) => block.type === 'check');
    if (check?.type === 'check') delete check.explain;
    expect(errorOf(noExplain)).toContain('self-check needs an explanation');
  });

  it('rejects lessons outside the map, duplicates and links to unwritten lessons', () => {
    const outside = lessons();
    outside[0]!.id = 'dachboden';
    expect(errorOf(outside)).toContain('not in the curriculum map');

    const twice = lessons();
    twice.push(structuredClone(twice[0]!));
    expect(errorOf(twice)).toContain('duplicate lesson "bad"');

    const samePhrase = lessons();
    phrasesOf(samePhrase[0]!).push(structuredClone(phrasesOf(samePhrase[0]!)[0]!));
    expect(errorOf(samePhrase)).toContain('duplicate phrase');

    const related = lessons();
    related[0]!.related = ['kueche'];
    expect(errorOf(related)).toContain('related lesson "kueche" is not written');
  });
});

describe('everyday-life cards', () => {
  const alltag = parseAlltag(ALLTAG_AREAS, ALLTAG_LESSONS);
  const bad = alltag.lessons[0]!;
  const phrase = topicPhrases(bad)[0]!;

  it('uses a prefixed key so it never mixes with street phrases', () => {
    expect(alltagKey(bad, phrase)).toBe('alltag:bad|das Bad nass machen');
    expect(isAlltagKey(alltagKey(bad, phrase))).toBe(true);
    expect(isAlltagKey('bad|das Bad nass machen')).toBe(false);
  });

  it('builds valid notes that keep the explanation as usage line and the example', () => {
    const notes = alltag.lessons.flatMap((lesson) => topicPhrases(lesson).map((item) => alltagNote(lesson, item, '2026-12-01')));
    expect(() => parseNotes(notes)).not.toThrow();
    const note = alltagNote(bad, phrase, '2026-12-01');
    expect(note.lemma).toBe('das Bad nass machen');
    expect(note.senses).toEqual([{ meaningTr: 'banyoyu ıslatmak', usageTr: '„nass machen" = ıslatmak; nesne Akkusativ.' }]);
    expect(note.examples).toEqual([{ de: 'Macht das Bad bitte nicht nass!', tr: 'Banyoyu ıslatmayın lütfen!', fromBook: false, sense: 1 }]);
    expect(note.tags).toEqual(['alltag', 'haus', 'bad']);
    expect(note.id).toBe(alltagNote(bad, phrase, '2027-01-01').id);
  });

  it('rebuilds only the stored phrases', () => {
    const notes = alltagNotes(alltag.lessons, [alltagKey(bad, phrase), 'alltag:bad|weg'], '2026-12-01');
    expect(notes.map((note) => note.lemma)).toEqual(['das Bad nass machen']);
  });
});
