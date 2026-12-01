import type { AlltagAreaInput, AlltagLessonInput } from '../../src/domain/alltag';

/**
 * Stable everyday-life curriculum for tests (unit tests import it directly, e2e gets it through
 * the `vite --mode e2e` alias), so the real lessons can change freely.
 */
export const ALLTAG_AREAS: AlltagAreaInput[] = [
  {
    id: 'haus',
    icon: '🏠',
    titleTr: 'Ev',
    titleDe: 'Wohnen',
    lessons: [
      { id: 'bad', icon: '🛁', titleTr: 'Banyo', titleDe: 'Im Bad' },
      { id: 'kueche', icon: '🍳', titleTr: 'Mutfak', titleDe: 'In der Küche' },
      { id: 'keller', icon: '📦', titleTr: 'Bodrum', titleDe: 'Im Keller' },
    ],
  },
  {
    id: 'strasse',
    icon: '🚦',
    titleTr: 'Sokak',
    titleDe: 'Straße',
    lessons: [{ id: 'gehweg', icon: '🚶', titleTr: 'Yaya', titleDe: 'Zu Fuß' }],
  },
];

const checks = [1, 2, 3].map((n) => ({
  type: 'check' as const,
  question: `Soru ${n}`,
  options: ['auf dem Gehweg', 'auf den Gehweg'],
  answer: 'auf dem Gehweg',
  explain: 'Yer bildiriyor: Dativ.',
}));

export const ALLTAG_LESSONS: AlltagLessonInput[] = [
  {
    id: 'bad',
    intro: 'Banyoda söylenenler.',
    blocks: [
      { type: 'heading', text: 'Eylemler' },
      {
        type: 'phrases',
        heading: 'Banyoda',
        items: [
          {
            de: 'das Bad **nass machen**',
            tr: 'banyoyu ıslatmak',
            register: 'alltag',
            note: '„nass machen" = ıslatmak; nesne Akkusativ.',
            example: { de: 'Macht das Bad bitte nicht nass!', tr: 'Banyoyu ıslatmayın lütfen!' },
          },
          {
            de: 'sich die Zähne putzen',
            tr: 'dişlerini fırçalamak',
            register: 'alltag',
            note: '„sich" burada Dativ: kendi dişlerini.',
            example: { de: 'Ich putze mir die Zähne.', tr: 'Dişlerimi fırçalıyorum.' },
          },
        ],
      },
      {
        type: 'dialogue',
        title: 'Sabah',
        lines: [
          { speaker: 'Mama', de: 'Putz dir die Zähne!', tr: 'Dişlerini fırçala!' },
          { speaker: 'Du', de: 'Mach ich gleich.', tr: 'Hemen yapıyorum.' },
        ],
      },
      ...checks,
    ],
    related: ['gehweg'],
  },
  {
    id: 'gehweg',
    intro: 'Kaldırımda.',
    blocks: [
      {
        type: 'phrases',
        items: [
          {
            de: 'auf dem Gehweg laufen',
            tr: 'kaldırımda yürümek',
            register: 'alltag',
            note: 'Yer: Dativ.',
            example: { de: 'Lauf auf dem Gehweg!', tr: 'Kaldırımda yürü!' },
          },
        ],
      },
      {
        type: 'dialogue',
        title: 'Yolda',
        lines: [
          { speaker: 'Papa', de: 'Geh auf den Gehweg!', tr: 'Kaldırıma geç!' },
          { speaker: 'Du', de: 'Okay!', tr: 'Tamam!' },
        ],
      },
      ...checks,
    ],
    related: [],
  },
];
