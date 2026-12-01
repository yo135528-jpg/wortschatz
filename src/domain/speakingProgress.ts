import { endOfStudyDay } from '../scheduling/day';
import { Rating, rateCard, type ButtonGrade, type FsrsCard, type Scheduler } from '../scheduling/fsrs';

/**
 * Schedule and history of the speaking topics. Each topic has one FSRS card (ts-fsrs, short-term
 * steps off, see createSpeakingScheduler) and a list of sessions with the pasted Fehlerprotokoll.
 * Stored as plain JSON (localStorage, backups, device sync), so dates are ISO strings.
 */

/** How the conversation went, as the learner rates it after the session. */
export type SpeakingRating = 'zor' | 'takildim' | 'akici';
export const SPEAKING_RATINGS: SpeakingRating[] = ['zor', 'takildim', 'akici'];

export const SPEAKING_RATING_LABELS: Record<SpeakingRating, string> = {
  zor: 'Zorlandım',
  takildim: 'Takıldım',
  akici: 'Akıcıydı',
};

/** Zorlandım = Again (talk about it again soon), Takıldım = Hard, Akıcıydı = Good. */
export const SPEAKING_RATING_GRADES: Record<SpeakingRating, ButtonGrade> = {
  zor: Rating.Again,
  takildim: Rating.Hard,
  akici: Rating.Good,
};

export interface SpeakingSession {
  /** ISO time of the rating. */
  at: string;
  rating: SpeakingRating;
  /** The Fehlerprotokoll the learner pasted (may be empty). */
  log: string;
}

/** An FSRS card with its dates as ISO strings (JSON-safe). */
export type StoredFsrsCard = Omit<FsrsCard, 'dueAt' | 'lastReviewAt'> & { dueAt: string; lastReviewAt: string | null };

export interface SpeakingTopicState {
  card: StoredFsrsCard;
  sessions: SpeakingSession[];
}

/** Keyed by topic id. Topics never practised have no entry. */
export type SpeakingProgress = Record<string, SpeakingTopicState>;

export function toStoredCard(card: FsrsCard): StoredFsrsCard {
  return {
    ...card,
    dueAt: new Date(card.dueAt).toISOString(),
    lastReviewAt: card.lastReviewAt ? new Date(card.lastReviewAt).toISOString() : null,
  };
}

export function fromStoredCard(card: StoredFsrsCard): FsrsCard {
  return { ...card, dueAt: new Date(card.dueAt), lastReviewAt: card.lastReviewAt ? new Date(card.lastReviewAt) : null } as FsrsCard;
}

/** Saves one session: rates the topic's card (a new card on the first session) and keeps the log. */
export function recordSession(
  progress: SpeakingProgress,
  topicId: string,
  rating: SpeakingRating,
  log: string,
  scheduler: Scheduler,
  now: Date,
): SpeakingProgress {
  const current = progress[topicId];
  const card = current ? fromStoredCard(current.card) : scheduler.newCard({ now });
  const next = rateCard(scheduler, card, SPEAKING_RATING_GRADES[rating], now).card;
  const session: SpeakingSession = { at: now.toISOString(), rating, log: log.trim() };
  return { ...progress, [topicId]: { card: toStoredCard(next), sessions: [...(current?.sessions ?? []), session] } };
}

/**
 * When the topic is due again: the FSRS due date, but never on the same study day as the last
 * session (one conversation per topic and day is enough; FSRS alone would bring back "Zorlandım"
 * within seconds).
 */
export function topicDueAt(state: SpeakingTopicState): Date {
  const due = new Date(state.card.dueAt);
  const last = state.sessions.at(-1);
  if (!last) return due;
  const nextDay = endOfStudyDay(new Date(last.at));
  return due > nextDay ? due : nextDay;
}

export type SpeakingStatus = { kind: 'new' } | { kind: 'due'; dueAt: Date } | { kind: 'later'; dueAt: Date };

export function speakingStatus(state: SpeakingTopicState | undefined, now: Date): SpeakingStatus {
  if (!state || state.sessions.length === 0) return { kind: 'new' };
  const dueAt = topicDueAt(state);
  return dueAt <= now ? { kind: 'due', dueAt } : { kind: 'later', dueAt };
}

/** Topic ids that are due now, the most overdue first. */
export function dueTopicIds(progress: SpeakingProgress, now: Date): string[] {
  return Object.entries(progress)
    .filter(([, state]) => state.sessions.length > 0 && topicDueAt(state) <= now)
    .sort(([, a], [, b]) => topicDueAt(a).getTime() - topicDueAt(b).getTime())
    .map(([id]) => id);
}

/** The next moment any practised topic becomes due (null if nothing was practised). */
export function nextDueAt(progress: SpeakingProgress): Date | null {
  const dates = Object.values(progress)
    .filter((state) => state.sessions.length > 0)
    .map(topicDueAt);
  return dates.length ? new Date(Math.min(...dates.map((date) => date.getTime()))) : null;
}

/** The most recent non-empty Fehlerprotokoll, used in the next start message. */
export function lastLog(state: SpeakingTopicState | undefined): string | null {
  const session = state?.sessions.findLast((s) => s.log.trim().length > 0);
  return session ? session.log : null;
}

const reviewedAt = (state: SpeakingTopicState) => state.card.lastReviewAt ?? '';
const sessionId = (session: SpeakingSession) => `${session.at}|${session.rating}`;

/**
 * Device sync: per topic, sessions are unioned (no conversation is lost) and the card of the
 * device that practised most recently wins (ties keep the local copy).
 */
export function mergeSpeakingProgress(local: SpeakingProgress, remote: SpeakingProgress): SpeakingProgress {
  const merged: SpeakingProgress = { ...remote };
  for (const [id, mine] of Object.entries(local)) {
    const other = merged[id];
    if (!other) {
      merged[id] = mine;
      continue;
    }
    const sessions = new Map<string, SpeakingSession>();
    for (const session of [...other.sessions, ...mine.sessions]) sessions.set(sessionId(session), session);
    merged[id] = {
      card: reviewedAt(mine) >= reviewedAt(other) ? mine.card : other.card,
      sessions: [...sessions.values()].sort((a, b) => a.at.localeCompare(b.at)),
    };
  }
  return merged;
}

/** True when the merged progress has anything this device did not have. */
export function speakingProgressChanged(local: SpeakingProgress, merged: SpeakingProgress): boolean {
  return Object.entries(merged).some(([id, state]) => {
    const mine = local[id];
    return !mine || mine.sessions.length !== state.sessions.length || reviewedAt(mine) !== reviewedAt(state);
  });
}
