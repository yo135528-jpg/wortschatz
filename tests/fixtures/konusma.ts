import type { SpeakingTopicInput } from '../../src/domain/konusma';

/**
 * Stable speaking topics for tests (unit tests import it directly, e2e gets it through the
 * `vite --mode e2e` alias), so the real topics can change freely.
 */
const p = (de: string, tr: string) => ({ de, tr });
const points = [1, 2, 3, 4].map((n) => p(`Punkt ${n}`, `Nokta ${n}`));
const phrases = [1, 2, 3, 4, 5, 6].map((n) => p(`Redemittel ${n}`, `Kalıp ${n}`));

export const SPEAKING_TOPICS: SpeakingTopicInput[] = [
  {
    id: 'nachbar',
    kind: 'rolle',
    titleTr: 'Komşuyla konuşmak',
    titleDe: 'Mit dem Nachbarn sprechen',
    task: p('Sprechen Sie mit Ihrem Nachbarn über den Lärm.', 'Komşunuzla gürültü hakkında konuşun.'),
    roles: { du: p('Mieterin', 'Kiracı'), partner: p('Nachbar', 'Komşu') },
    points,
    phrases,
    alltag: 'bad',
  },
  {
    id: 'homeoffice',
    kind: 'meinung',
    titleTr: 'Evden çalışmak',
    titleDe: 'Homeoffice oder Büro?',
    task: p('Diskutieren Sie: Homeoffice oder Büro?', 'Tartışın: Evden mi, ofisten mi?'),
    points,
    phrases,
  },
];
