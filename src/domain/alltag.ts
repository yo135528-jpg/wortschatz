import { z } from 'zod';
import { StreetBlockSchema, lessonBlockIssues, normalize, topicPhrases, type LessonTopic } from './street';

/**
 * "Gündelik hayat": a complete everyday-life curriculum (home, street, shops, offices …).
 * The map lists every area and lesson, also the ones not written yet ("yakında"), so the
 * learner always sees the whole syllabus. Lessons use the same blocks as the street lessons,
 * but stricter: every phrase is explained and shown in a sentence, every lesson ends with
 * a dialogue and self-checks.
 */

const text = z.string().min(1);
const kebab = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'id must be kebab-case');

export const AlltagLessonRefSchema = z.object({ id: kebab, icon: text, titleTr: text, titleDe: text });

export const AlltagAreaSchema = z.object({
  id: kebab,
  icon: text,
  titleTr: text,
  titleDe: text,
  lessons: z.array(AlltagLessonRefSchema).min(1),
});

/** A written lesson. Icon and titles come from the map, so they are not repeated here. */
export const AlltagLessonContentSchema = z.object({
  id: kebab,
  /** One or two Turkish sentences: the situation and what the learner will be able to say. */
  intro: text,
  blocks: z.array(StreetBlockSchema).min(1),
  related: z.array(z.string()).default([]),
});

export type AlltagLessonRef = z.infer<typeof AlltagLessonRefSchema>;
export type AlltagArea = z.infer<typeof AlltagAreaSchema>;
export type AlltagAreaInput = z.input<typeof AlltagAreaSchema>;
export type AlltagLessonInput = z.input<typeof AlltagLessonContentSchema>;

/** A written lesson, ready to render with the shared lesson renderer. */
export interface AlltagLesson extends LessonTopic {
  area: string;
}

/** One slot of the curriculum: the lesson if it is written, otherwise null ("yakında"). */
export interface AlltagEntry {
  ref: AlltagLessonRef;
  lesson: AlltagLesson | null;
}

export interface AlltagAreaView extends Omit<AlltagArea, 'lessons'> {
  entries: AlltagEntry[];
}

export interface Alltag {
  areas: AlltagAreaView[];
  /** Written lessons in curriculum order. */
  lessons: AlltagLesson[];
}

/** Every lesson ends with at least this many self-check questions. */
export const MIN_CHECKS = 3;

const AlltagFileSchema = z
  .object({ areas: z.array(AlltagAreaSchema).min(1), lessons: z.array(AlltagLessonContentSchema) })
  .superRefine(({ areas, lessons }, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });

    const areaIds = new Set<string>();
    const refIds = new Set<string>();
    areas.forEach((area, a) => {
      if (areaIds.has(area.id)) issue(['areas', a, 'id'], `duplicate area id "${area.id}"`);
      areaIds.add(area.id);
      area.lessons.forEach((ref, l) => {
        if (refIds.has(ref.id)) issue(['areas', a, 'lessons', l, 'id'], `duplicate lesson id "${ref.id}"`);
        refIds.add(ref.id);
      });
    });

    const written = new Set(lessons.map((lesson) => lesson.id));
    const seen = new Set<string>();
    lessons.forEach((lesson, index) => {
      const at = (...path: (string | number)[]) => ['lessons', index, ...path];
      if (seen.has(lesson.id)) issue(at('id'), `duplicate lesson "${lesson.id}"`);
      seen.add(lesson.id);
      if (!refIds.has(lesson.id)) issue(at('id'), `lesson "${lesson.id}" is not in the curriculum map`);
      lesson.related.forEach((id) => {
        if (!written.has(id)) issue(at('related'), `related lesson "${id}" is not written`);
      });
      for (const problem of lessonBlockIssues(lesson.blocks)) issue(at(...problem.path), problem.message);

      const phrases = new Set<string>();
      lesson.blocks.forEach((block, b) => {
        if (block.type === 'check' && !block.explain) issue(at('blocks', b, 'explain'), 'self-check needs an explanation');
        if (block.type !== 'phrases') return;
        block.items.forEach((item, i) => {
          const path = at('blocks', b, 'items', i);
          if (!item.note) issue([...path, 'note'], `"${item.de}" needs a note (why it is said this way)`);
          if (!item.example) issue([...path, 'example'], `"${item.de}" needs an example sentence`);
          const key = normalize(item.de);
          if (phrases.has(key)) issue([...path, 'de'], `duplicate phrase "${item.de}" in this lesson`);
          phrases.add(key);
        });
      });
      if (!lesson.blocks.some((block) => block.type === 'dialogue')) issue(at('blocks'), 'lesson needs a dialogue');
      const checks = lesson.blocks.filter((block) => block.type === 'check').length;
      if (checks < MIN_CHECKS) issue(at('blocks'), `lesson needs at least ${MIN_CHECKS} self-checks, has ${checks}`);
    });
  });

/** Validates the map and the written lessons; throws a readable error on failure. */
export function parseAlltag(areas: unknown, lessons: unknown): Alltag {
  const result = AlltagFileSchema.safeParse({ areas, lessons });
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  [${issue.path.join('.')}] ${issue.message}`);
    throw new Error(`everyday-life curriculum is invalid:\n${lines.join('\n')}`);
  }
  const content = new Map(result.data.lessons.map((lesson) => [lesson.id, lesson]));
  const views: AlltagAreaView[] = result.data.areas.map(({ lessons: refs, ...area }) => ({
    ...area,
    entries: refs.map((ref) => {
      const body = content.get(ref.id);
      return { ref, lesson: body ? { ...ref, ...body, area: area.id } : null };
    }),
  }));
  return { areas: views, lessons: views.flatMap((area) => area.entries.flatMap((entry) => (entry.lesson ? [entry.lesson] : []))) };
}

export interface AreaProgress {
  /** Lessons marked as done. */
  done: number;
  /** Lessons that are written and can be studied. */
  ready: number;
  /** All lessons in the map, written or not. */
  total: number;
}

export function areaProgress(area: AlltagAreaView, isDone: (lessonId: string) => boolean): AreaProgress {
  return {
    done: area.entries.filter((entry) => entry.lesson && isDone(entry.ref.id)).length,
    ready: area.entries.filter((entry) => entry.lesson).length,
    total: area.entries.length,
  };
}

/** The written lesson after this one in curriculum order (crosses area borders), or null at the end. */
export function nextLesson(alltag: Alltag, lessonId: string): AlltagLesson | null {
  const index = alltag.lessons.findIndex((lesson) => lesson.id === lessonId);
  return index >= 0 ? (alltag.lessons[index + 1] ?? null) : null;
}

export const phraseCount = (lesson: AlltagLesson) => topicPhrases(lesson).length;
