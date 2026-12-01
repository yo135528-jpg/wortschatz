import type { SpeakingTopicInput } from '../../domain/konusma';
import { ERZAEHLEN } from './erzaehlen';
import { MEINUNG } from './meinung';
import { ROLLE } from './rolle';
import { VORTRAG } from './vortrag';

/**
 * Speaking topics ("Konuşma"), in four kinds: role play, opinion, presentation, narration.
 * Ids are frozen: the schedule and the saved mistakes are keyed by them.
 */
export const SPEAKING_TOPICS: SpeakingTopicInput[] = [...ROLLE, ...MEINUNG, ...VORTRAG, ...ERZAEHLEN];
