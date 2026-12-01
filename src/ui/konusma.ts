import {
  SPEAKING_KINDS,
  SPEAKING_KIND_HINTS,
  SPEAKING_KIND_LABELS,
  buildSpeakingPrompt,
  type SpeakingTopic,
} from '../domain/konusma';
import {
  SPEAKING_RATINGS,
  SPEAKING_RATING_LABELS,
  dueTopicIds,
  lastLog,
  nextDueAt,
  speakingStatus,
  topicDueAt,
  type SpeakingProgress,
  type SpeakingRating,
  type SpeakingStatus,
} from '../domain/speakingProgress';
import { formatInterval } from '../scheduling/fsrs';
import { h } from './dom';
import { icon } from './icons';
import { href, navigate } from './router';
import { speakButton } from './tts';

/** Schedule and history (provided by main.ts, stored locally and synced). */
export interface SpeakingActions {
  progress(): SpeakingProgress;
  /** Rates the topic, saves the pasted log and returns the new progress. */
  record(topicId: string, rating: SpeakingRating, log: string): Promise<SpeakingProgress>;
}

export const CLAUDE_NEW_CHAT = 'https://claude.ai/new';

const formatDate = (date: Date) => date.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = (date: Date) => date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

/** Copies text to the clipboard; falls back to a hidden textarea for older browsers. */
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Permission denied or insecure context: try the old way.
  }
  const area = h('textarea', { readonly: true, class: 'visually-hidden' });
  area.value = value;
  document.body.append(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

function statusLabel(status: SpeakingStatus, now: Date): string {
  if (status.kind === 'new') return 'hiç konuşulmadı';
  if (status.kind === 'due') return 'sırada';
  return `${formatInterval(now, status.dueAt)} sonra`;
}

/** "Konuşma": speaking topics, scheduled like cards, practised in a claude.ai chat. */
export class SpeakingView {
  private openId: string | null = null;
  /** Message shown after rating (cleared when another topic opens). */
  private saved: { topicId: string; dueAt: Date } | null = null;
  private readonly byId: Map<string, SpeakingTopic>;

  constructor(
    private readonly topics: SpeakingTopic[],
    private readonly root: HTMLElement,
    private readonly actions: SpeakingActions,
    /** Written everyday-life lessons (id → Turkish title), for the "related lesson" link. */
    private readonly lessonTitles: ReadonlyMap<string, string> = new Map(),
  ) {
    this.byId = new Map(topics.map((topic) => [topic.id, topic]));
    this.render();
  }

  /** Shows the list (null) or a topic; called by the router. */
  show(id: string | null): void {
    const next = id && this.byId.has(id) ? id : null;
    const changed = next !== this.openId;
    if (changed) this.saved = null;
    this.openId = next;
    this.render();
    if (changed) window.scrollTo({ top: 0 });
  }

  private open(id: string | null): void {
    navigate({ name: 'konusma', id });
  }

  private render(): void {
    const topic = this.openId ? this.byId.get(this.openId) : undefined;
    this.root.replaceChildren(...(topic ? this.renderDetail(topic) : this.renderHome()));
  }

  // ---------- Home ----------

  private renderHome(): Node[] {
    const now = new Date();
    const progress = this.actions.progress();
    const known = this.topics.filter((topic) => progress[topic.id]?.sessions.length);
    const due = dueTopicIds(progress, now).flatMap((id) => {
      const topic = this.byId.get(id);
      return topic ? [topic] : [];
    });
    const next = nextDueAt(progress);

    const hero = h(
      'header',
      { class: 'street-hero konusma-hero' },
      h('h2', {}, 'Konuşma'),
      h(
        'p',
        {},
        'Her konu bir konuşma kartı gibi: claude.ai ile konuşursun, nasıl geçtiğini işaretlersin, ',
        'uygulama o konuyu ne zaman tekrar konuşman gerektiğini hesaplar. Günlük hedef yok, sıradakilerden istediğin kadarını yap.',
      ),
      h(
        'div',
        { class: 'alltag-hero-stats', 'data-testid': 'konusma-summary' },
        h('span', {}, h('strong', {}, String(due.length)), ' konu sırada'),
        h('span', {}, h('strong', {}, `${known.length}/${this.topics.length}`), ' konu konuşuldu'),
      ),
    );

    const how = h(
      'details',
      { class: 'street-legend konusma-how' },
      h('summary', {}, 'Nasıl çalışır?'),
      h(
        'ol',
        {},
        h('li', {}, 'Bir konu aç ve „Mesajı kopyala“ya bas.'),
        h('li', {}, 'claude.ai’de yeni bir sohbet aç ve mesajı yapıştır. Telefonda sesli modu kullan: yazmak değil, konuşmak gerekiyor.'),
        h('li', {}, '10–15 dakika konuş. Bitirmek için „Ende“ de; Claude hatalarını bir Fehlerprotokoll olarak verir.'),
        h('li', {}, 'Protokolü uygulamaya yapıştır ve nasıl geçtiğini işaretle. Hatalar bir sonraki mesajına eklenir.'),
      ),
    );

    const queue = h(
      'section',
      { class: 'konusma-section konusma-due', 'data-testid': 'konusma-due' },
      h('h3', { class: 'konusma-section-title' }, icon('repeat'), 'Sıradaki'),
      due.length
        ? h('ul', { class: 'konusma-list' }, ...due.map((topic) => this.renderRow(topic, progress, now)))
        : h(
            'p',
            { class: 'muted small', 'data-testid': 'konusma-due-empty' },
            known.length === 0
              ? 'Henüz konuşma yapmadın. Aşağıdan bir konuyla başla.'
              : `Şu an sırada konu yok.${next ? ` Sıradaki: ${formatDate(next)}.` : ''} İstersen yeni bir konuyla başla.`,
          ),
    );

    const kinds = SPEAKING_KINDS.map((kind) => {
      const topics = this.topics.filter((topic) => topic.kind === kind);
      if (topics.length === 0) return null;
      const practised = topics.filter((topic) => progress[topic.id]?.sessions.length).length;
      return h(
        'section',
        { class: 'konusma-section', 'data-testid': 'konusma-kind', 'data-kind': kind },
        h(
          'header',
          { class: 'konusma-kind-head' },
          h('h3', { class: 'konusma-section-title' }, SPEAKING_KIND_LABELS[kind]),
          h('span', { class: 'muted small' }, `${practised}/${topics.length}`),
        ),
        h('p', { class: 'muted small konusma-kind-hint' }, SPEAKING_KIND_HINTS[kind]),
        h('ul', { class: 'konusma-list' }, ...topics.map((topic) => this.renderRow(topic, progress, now))),
      );
    });

    return [hero, how, queue, ...kinds.filter((node): node is HTMLElement => node !== null)];
  }

  private renderRow(topic: SpeakingTopic, progress: SpeakingProgress, now: Date): HTMLElement {
    const status = speakingStatus(progress[topic.id], now);
    const sessions = progress[topic.id]?.sessions.length ?? 0;
    return h(
      'li',
      {},
      h(
        'button',
        {
          type: 'button',
          class: `konusma-row is-${status.kind}`,
          'data-testid': 'konusma-topic',
          'data-id': topic.id,
          onclick: () => this.open(topic.id),
        },
        h(
          'span',
          { class: 'konusma-row-text' },
          h('span', { class: 'konusma-row-title' }, topic.titleTr),
          h('span', { class: 'konusma-row-sub' }, topic.titleDe),
        ),
        h(
          'span',
          { class: 'konusma-row-meta' },
          h('span', { class: `tag konusma-status s-${status.kind}`, 'data-testid': 'konusma-status' }, statusLabel(status, now)),
          sessions ? h('span', { class: 'muted small' }, `${sessions}×`) : null,
        ),
      ),
    );
  }

  // ---------- Topic ----------

  private renderDetail(topic: SpeakingTopic): Node[] {
    const now = new Date();
    const progress = this.actions.progress();
    const state = progress[topic.id];
    const status = speakingStatus(state, now);
    const mistakes = lastLog(state);
    const prompt = buildSpeakingPrompt(topic, mistakes);

    const back = h(
      'button',
      { type: 'button', class: 'grammar-back', 'data-testid': 'konusma-back', onclick: () => this.open(null) },
      '← Konuşma',
    );
    const head = h(
      'header',
      { class: 'konusma-head' },
      h('span', { class: `tag konusma-kind k-${topic.kind}` }, SPEAKING_KIND_LABELS[topic.kind]),
      h('h2', {}, topic.titleTr),
      h('p', { class: 'muted' }, topic.titleDe),
      h(
        'p',
        { class: 'small konusma-head-status', 'data-testid': 'konusma-detail-status' },
        status.kind === 'new'
          ? 'Bu konuyu henüz hiç konuşmadın.'
          : status.kind === 'due'
            ? 'Bu konu sırada: bugün konuşmak için iyi bir gün.'
            : `Sıradaki konuşma: ${formatDate(status.dueAt)} (${formatInterval(now, status.dueAt)} sonra).`,
      ),
    );

    // Start: copy the message, open claude.ai.
    const preview = h('pre', { class: 'konusma-prompt', 'data-testid': 'konusma-prompt' }, prompt);
    const previewBox = h('details', { class: 'konusma-preview' }, h('summary', {}, 'Mesajı göster'), preview);
    const copy = h(
      'button',
      {
        type: 'button',
        class: 'primary big konusma-copy',
        'data-testid': 'konusma-copy',
        onclick: async () => {
          const copied = await copyText(prompt);
          if (copied) {
            copy.replaceChildren(icon('check'), 'Kopyalandı');
          } else {
            copy.replaceChildren('Kopyalanamadı: metni aşağıdan seç');
            previewBox.open = true;
            const range = document.createRange();
            range.selectNodeContents(preview);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
          }
        },
      },
      icon('cards'),
      'Mesajı kopyala',
    );
    const start = h(
      'section',
      { class: 'konusma-start' },
      h(
        'ol',
        { class: 'konusma-steps' },
        h('li', {}, 'Mesajı kopyala.'),
        h('li', {}, 'claude.ai’de yeni bir sohbet aç, yapıştır ve sesli moda geç.'),
        h('li', {}, '10–15 dakika konuş, bitirmek için „Ende“ de.'),
        h('li', {}, 'Fehlerprotokoll’u aşağıya yapıştır ve nasıl geçtiğini işaretle.'),
      ),
      h(
        'div',
        { class: 'button-row' },
        copy,
        h(
          'a',
          {
            class: 'button big konusma-open',
            href: CLAUDE_NEW_CHAT,
            target: '_blank',
            rel: 'noopener noreferrer',
            'data-testid': 'konusma-open',
          },
          icon('chat'),
          'claude.ai’yi aç',
        ),
      ),
      previewBox,
    );

    const task = h(
      'section',
      { class: 'konusma-block' },
      h('h3', {}, 'Görev'),
      h('p', { class: 'phrase-de' }, topic.task.de, speakButton(topic.task.de)),
      h('p', { class: 'phrase-tr muted' }, topic.task.tr),
    );

    const roles = topic.roles
      ? h(
          'section',
          { class: 'konusma-block konusma-roles', 'data-testid': 'konusma-roles' },
          h('h3', {}, 'Roller'),
          h(
            'div',
            { class: 'konusma-role' },
            h('span', { class: 'konusma-role-who' }, 'Sen'),
            h('p', { class: 'phrase-de' }, topic.roles.du.de),
            h('p', { class: 'phrase-tr muted' }, topic.roles.du.tr),
          ),
          h(
            'div',
            { class: 'konusma-role' },
            h('span', { class: 'konusma-role-who' }, 'Claude'),
            h('p', { class: 'phrase-de' }, topic.roles.partner.de),
            h('p', { class: 'phrase-tr muted' }, topic.roles.partner.tr),
          ),
        )
      : null;

    const points = h(
      'section',
      { class: 'konusma-block' },
      h('h3', {}, 'Konuşulacak noktalar'),
      h(
        'ul',
        { class: 'konusma-points' },
        ...topic.points.map((point) => h('li', {}, h('span', { class: 'phrase-de' }, point.de), h('span', { class: 'phrase-tr muted' }, point.tr))),
      ),
    );

    const phrases = h(
      'section',
      { class: 'konusma-block' },
      h('h3', {}, 'Kullanmaya çalış'),
      h(
        'ul',
        { class: 'konusma-phrases', 'data-testid': 'konusma-phrases' },
        ...topic.phrases.map((phrase) =>
          h(
            'li',
            { class: 'phrase' },
            h('div', { class: 'phrase-de' }, phrase.de, speakButton(phrase.de)),
            h('div', { class: 'phrase-tr muted' }, phrase.tr),
          ),
        ),
      ),
    );

    const lessonTitle = topic.alltag ? this.lessonTitles.get(topic.alltag) : undefined;
    const related =
      topic.alltag && lessonTitle
        ? h(
            'a',
            { class: 'konusma-related', href: href({ name: 'alltag', id: topic.alltag }), 'data-testid': 'konusma-related' },
            icon('book'),
            h('span', {}, 'Önce gündelik hayat dersine göz at: ', h('strong', {}, lessonTitle)),
            icon('arrow'),
          )
        : null;

    const lastMistakes = mistakes
      ? h(
          'details',
          { class: 'konusma-block konusma-last', 'data-testid': 'konusma-last-log' },
          h('summary', {}, 'Geçen seferki hataların (mesaja eklendi)'),
          h('pre', { class: 'konusma-log' }, mistakes),
        )
      : null;

    return [back, head, start, related, task, roles, points, phrases, lastMistakes, this.renderAfter(topic, state?.sessions.length ?? 0), this.renderHistory(topic, progress)].filter(
      (node): node is HTMLElement => node !== null,
    );
  }

  /** After the talk: paste the Fehlerprotokoll and rate the session in one step. */
  private renderAfter(topic: SpeakingTopic, sessions: number): HTMLElement {
    const log = h('textarea', {
      class: 'konusma-log-input',
      rows: 6,
      placeholder: 'FEHLERPROTOKOLL’ü buraya yapıştır (isteğe bağlı)',
      'aria-label': 'Fehlerprotokoll',
      'data-testid': 'konusma-log',
    });
    const saved = this.saved?.topicId === topic.id ? this.saved : null;
    const buttons = SPEAKING_RATINGS.map((rating) =>
      h(
        'button',
        {
          type: 'button',
          class: `konusma-rate r-${rating}`,
          'data-testid': `konusma-rate-${rating}`,
          onclick: async () => {
            const progress = await this.actions.record(topic.id, rating, log.value);
            const state = progress[topic.id];
            this.saved = state ? { topicId: topic.id, dueAt: topicDueAt(state) } : null;
            this.render();
            this.root.querySelector('[data-testid="konusma-result"]')?.scrollIntoView({ block: 'center' });
          },
        },
        SPEAKING_RATING_LABELS[rating],
      ),
    );
    return h(
      'section',
      { class: 'konusma-block konusma-after', 'data-testid': 'konusma-after' },
      h('h3', {}, 'Konuşmadan sonra'),
      saved
        ? h(
            'p',
            { class: 'konusma-result', 'data-testid': 'konusma-result', role: 'status' },
            icon('check'),
            `Kaydedildi. Bu konu ${formatDate(saved.dueAt)} tarihinde (${formatInterval(new Date(), saved.dueAt)} sonra) tekrar sırada.`,
          )
        : null,
      log,
      h('p', { class: 'small muted' }, sessions ? 'Bu sefer nasıl geçti?' : 'Nasıl geçti?'),
      h('div', { class: 'konusma-rates' }, ...buttons),
      h(
        'p',
        { class: 'small muted' },
        'Zorlandım: yakında tekrar. Takıldım: birkaç gün sonra. Akıcıydı: daha uzun bir aradan sonra.',
      ),
    );
  }

  private renderHistory(topic: SpeakingTopic, progress: SpeakingProgress): HTMLElement | null {
    const sessions = progress[topic.id]?.sessions ?? [];
    if (sessions.length === 0) return null;
    return h(
      'section',
      { class: 'konusma-block konusma-history', 'data-testid': 'konusma-history' },
      h('h3', {}, `Geçmiş (${sessions.length})`),
      h(
        'ul',
        { class: 'konusma-sessions' },
        ...[...sessions].reverse().map((session) =>
          h(
            'li',
            { 'data-testid': 'konusma-session' },
            h(
              'div',
              { class: 'konusma-session-head' },
              h('span', {}, shortDate(new Date(session.at))),
              h('span', { class: `tag konusma-rating r-${session.rating}` }, SPEAKING_RATING_LABELS[session.rating]),
            ),
            session.log
              ? h('details', {}, h('summary', {}, 'Fehlerprotokoll'), h('pre', { class: 'konusma-log' }, session.log))
              : h('p', { class: 'small muted' }, 'Protokol eklenmedi.'),
          ),
        ),
      ),
    );
  }
}
