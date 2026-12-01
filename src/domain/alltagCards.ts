import type { AlltagLesson } from './alltag';
import { shortHash, slugify } from './id';
import { NoteSchema, type Note } from './schema';
import { REGISTER_LABELS, topicPhrases, type StreetPhrase } from './street';
import { fullCloze } from './streetCards';

/**
 * Everyday-life phrases the learner chose to study become regular notes at runtime, like
 * street phrases and Redemittel. Their keys live in the same settings list (`streetPhrases`)
 * with an "alltag:" prefix, so backups and device sync carry them without a new field.
 */
const PREFIX = 'alltag:';

const plain = (value: string) => value.replaceAll('**', '');

/** Stable key of a phrase: "alltag:<lessonId>|<German text>". */
export function alltagKey(lesson: AlltagLesson, phrase: StreetPhrase): string {
  return `${PREFIX}${lesson.id}|${plain(phrase.de)}`;
}

export function isAlltagKey(key: string): boolean {
  return key.startsWith(PREFIX);
}

/**
 * The card keeps what makes the lesson useful: the explanation becomes the usage line of
 * its meaning block and the example sentence is shown under it (see `senses` in schema.ts).
 */
export function alltagNote(lesson: AlltagLesson, phrase: StreetPhrase, createdAt: string): Note {
  const de = plain(phrase.de);
  const slug = slugify(de).slice(0, 40).replace(/-+$/, '') || 'alltag';
  const register = phrase.register === 'alltag' ? '' : ` · ${REGISTER_LABELS[phrase.register].toLocaleLowerCase('tr')}`;
  const example = phrase.example ? { de: plain(phrase.example.de), tr: phrase.example.tr } : { de, tr: phrase.tr };
  return NoteSchema.parse({
    id: `alltag-${slug}-${shortHash(alltagKey(lesson, phrase))}`,
    type: 'expression',
    lemma: de,
    meaningTr: phrase.tr,
    hintTr: `gündelik hayat · ${lesson.titleTr}${register}`,
    cloze: fullCloze(de),
    clozeTr: phrase.tr,
    examples: [{ ...example, fromBook: false, sense: 1 }],
    senses: [{ meaningTr: phrase.tr, usageTr: phrase.note ? plain(phrase.note) : null }],
    note: phrase.standard ? `Yazıda: ${phrase.standard}` : null,
    source: `Gündelik hayat, ${lesson.titleTr}`,
    tags: ['alltag', lesson.area, lesson.id],
    createdAt,
  });
}

/** Rebuilds the notes for the stored keys; unknown keys (content changed) are skipped. */
export function alltagNotes(lessons: AlltagLesson[], keys: readonly string[], createdAt: string): Note[] {
  const wanted = new Set(keys);
  return lessons.flatMap((lesson) =>
    topicPhrases(lesson)
      .filter((phrase) => wanted.has(alltagKey(lesson, phrase)))
      .map((phrase) => alltagNote(lesson, phrase, createdAt)),
  );
}
