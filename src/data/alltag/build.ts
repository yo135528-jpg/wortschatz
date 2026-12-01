import type { AlltagLessonInput } from '../../domain/alltag';
import type { Register, StreetPhrase } from '../../domain/street';

export { check, dialogue, h3, p, phrases, table, tip, warn } from '../street/build';

/** A written lesson of the everyday-life curriculum (icon and titles come from the map in index.ts). */
export const lesson = (input: AlltagLessonInput): AlltagLessonInput => input;

/**
 * One phrase with its explanation and an example sentence, both required in this curriculum:
 * x('das Bad **putzen**', 'banyoyu temizlemek', 'Neden böyle: …', ['Ich putze heute das Bad.', 'Bugün banyoyu temizliyorum.'])
 */
export function x(
  de: string,
  tr: string,
  note: string,
  example: [de: string, tr: string],
  options: { register?: Register; standard?: string } = {},
): StreetPhrase {
  return {
    de,
    tr,
    register: options.register ?? 'alltag',
    ...(options.standard ? { standard: options.standard } : {}),
    note,
    example: { de: example[0], tr: example[1] },
  };
}
