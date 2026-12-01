import { parseInline } from '../domain/grammar';
import { REGISTER_LABELS, type LessonTopic, type PhraseHit, type Register, type StreetBlock, type StreetPhrase } from '../domain/street';
import { h } from './dom';
import { icon } from './icons';
import { speakButton, speakGermanToEnd, stopGerman } from './tts';

/**
 * Shared lesson renderer: the street-German lessons (Sokak) and the everyday-life curriculum
 * (Gündelik hayat) show their lessons with the same blocks, phrases, dialogues and self-checks.
 */

/** Renders "**bold**" markers as <strong> using text nodes only (no HTML parsing). */
export function rich(value: string): Node {
  const span = h('span');
  for (const segment of parseInline(value)) span.append(segment.bold ? h('strong', {}, segment.text) : segment.text);
  return span;
}

export const plain = (value: string) => value.replaceAll('**', '');

/** Adding a phrase to the spaced-repetition cards (provided by main.ts). */
export interface LessonCardActions<T extends LessonTopic = LessonTopic> {
  has(topic: T, phrase: StreetPhrase): boolean;
  toggle(topic: T, phrase: StreetPhrase): Promise<boolean>;
}

export interface LessonContext<T extends LessonTopic> {
  /** Prefix of the test ids, e.g. "street" → "street-phrase", "street-detail". */
  testPrefix: string;
  cards: LessonCardActions<T> | null;
  /** Register that goes without a tag in this collection (every everyday-life phrase is "Gündelik"). */
  quietRegister?: Register;
  open(id: string | null): void;
  lessonById(id: string): T | undefined;
}

/** The lesson page body: header, all blocks, related lessons. Extra nodes go under the header and at the end. */
export function renderLessonArticle<T extends LessonTopic>(
  topic: T,
  ctx: LessonContext<T>,
  extra: { head?: Node | null; footer?: Node | null } = {},
): HTMLElement {
  const related = topic.related.map((id) => ctx.lessonById(id)).filter((item): item is T => item !== undefined);
  return h(
    'article',
    { class: 'street-detail', 'data-testid': `${ctx.testPrefix}-detail`, 'data-id': topic.id },
    h(
      'header',
      { class: 'street-head' },
      h('span', { class: 'street-head-icon', 'aria-hidden': 'true' }, topic.icon),
      h('h2', { class: 'grammar-title' }, topic.titleTr),
      h('p', { class: 'grammar-subtitle muted' }, topic.titleDe),
      h('p', { class: 'grammar-summary' }, rich(topic.intro)),
    ),
    extra.head ?? null,
    ...topic.blocks.map((block) => renderBlock(block, topic, ctx)),
    related.length
      ? h(
          'section',
          { class: 'grammar-related' },
          h('h3', {}, 'İlgili konular'),
          h(
            'div',
            { class: 'chips' },
            ...related.map((item) =>
              h('button', { type: 'button', class: 'chip', onclick: () => ctx.open(item.id) }, `${item.icon} ${item.titleTr}`),
            ),
          ),
        )
      : null,
    extra.footer ?? null,
  );
}

/** Search results: matching phrases grouped under their lesson. */
export function renderHits<T extends LessonTopic>(hits: PhraseHit<T>[], ctx: LessonContext<T>): Node[] {
  if (hits.length === 0) return [h('p', { class: 'empty muted' }, 'Sonuç yok.')];
  const groups = new Map<T, PhraseHit<T>[]>();
  for (const hit of hits) groups.set(hit.topic, [...(groups.get(hit.topic) ?? []), hit]);
  return [
    h('p', { class: 'muted small street-hit-count' }, `${hits.length} ifade bulundu`),
    ...[...groups].map(([topic, items]) =>
      h(
        'section',
        { class: 'street-hit-group' },
        h(
          'button',
          { type: 'button', class: 'street-hit-topic', onclick: () => ctx.open(topic.id) },
          `${topic.icon} ${topic.titleTr} →`,
        ),
        h('ul', { class: 'phrase-list' }, ...items.map((hit) => renderPhrase(hit.phrase, hit.topic, ctx))),
      ),
    ),
  ];
}

function renderBlock<T extends LessonTopic>(block: StreetBlock, topic: T, ctx: LessonContext<T>): HTMLElement {
  switch (block.type) {
    case 'text':
      return h('p', { class: 'grammar-text' }, rich(block.text));
    case 'tip':
      return h('p', { class: 'grammar-callout grammar-tip' }, icon('bulb'), rich(block.text));
    case 'warning':
      return h('p', { class: 'grammar-callout grammar-warning' }, icon('warning'), rich(block.text));
    case 'heading':
      return h('h3', { class: 'street-lesson-heading' }, rich(block.text));
    case 'check':
      return renderCheck(block, ctx.testPrefix);
    case 'phrases':
      return h(
        'section',
        { class: 'phrase-section' },
        block.heading ? h('h3', { class: 'phrase-heading' }, block.heading) : null,
        h('ul', { class: 'phrase-list' }, ...block.items.map((item) => renderPhrase(item, topic, ctx))),
      );
    case 'dialogue':
      return renderDialogue(block);
    case 'table':
      return h(
        'div',
        { class: 'grammar-table-wrap' },
        h(
          'table',
          { class: 'grammar-table' },
          block.caption ? h('caption', {}, block.caption) : null,
          h('thead', {}, h('tr', {}, ...block.head.map((cell) => h('th', { scope: 'col' }, rich(cell))))),
          h('tbody', {}, ...block.rows.map((row) => h('tr', {}, ...row.map((cell) => h('td', {}, rich(cell)))))),
        ),
      );
  }
}

/** A short scene: listen to all lines in a row, or play "your" lines yourself (role play). */
function renderDialogue(block: Extract<StreetBlock, { type: 'dialogue' }>): HTMLElement {
  let playing = false;
  const bubbles = block.lines.map((line) => {
    const mine = line.speaker === 'Du';
    const bubble = h(
      'div',
      {
        class: `bubble ${mine ? 'bubble-me' : ''}`,
        onclick: () => {
          if (mine && section.classList.contains('is-roleplay')) bubble.classList.toggle('is-revealed');
        },
      },
      h('span', { class: 'bubble-speaker' }, mine ? 'Sen' : line.speaker),
      h('span', { class: 'bubble-de' }, rich(line.de), speakButton(plain(line.de))),
      h('span', { class: 'bubble-tr' }, line.tr),
      mine ? h('span', { class: 'bubble-hint muted small' }, 'Almancasını söyle, sonra dokun') : null,
    );
    return bubble;
  });
  const stop = () => {
    playing = false;
    stopGerman();
    playButton.replaceChildren(icon('play'), 'Dinle');
    bubbles.forEach((bubble) => bubble.classList.remove('is-playing'));
  };
  const playButton: HTMLButtonElement = h(
    'button',
    {
      type: 'button',
      class: 'dialogue-action',
      'data-testid': 'dialogue-play',
      onclick: async () => {
        if (playing) return stop();
        playing = true;
        playButton.replaceChildren(icon('pause'), 'Durdur');
        for (const [index, line] of block.lines.entries()) {
          if (!playing) return;
          bubbles.forEach((bubble, i) => bubble.classList.toggle('is-playing', i === index));
          bubbles[index]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          await speakGermanToEnd(plain(line.de));
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
        stop();
      },
    },
    icon('play'),
    'Dinle',
  );
  const hasMine = block.lines.some((line) => line.speaker === 'Du');
  const roleButton = hasMine
    ? h(
        'button',
        {
          type: 'button',
          class: 'dialogue-action',
          'aria-pressed': 'false',
          'data-testid': 'dialogue-roleplay',
          onclick: () => {
            const on = section.classList.toggle('is-roleplay');
            roleButton!.setAttribute('aria-pressed', String(on));
            bubbles.forEach((bubble) => bubble.classList.remove('is-revealed'));
          },
        },
        icon('mic'),
        'Rol yap',
      )
    : null;
  const section = h(
    'section',
    { class: 'dialogue', 'data-testid': 'dialogue' },
    h(
      'div',
      { class: 'dialogue-head' },
      h('h3', { class: 'phrase-heading' }, icon('chat'), block.title),
      h('div', { class: 'dialogue-actions' }, playButton, roleButton),
    ),
    ...bubbles,
  );
  return section;
}

/** Self-check: one tap shows right/wrong and the explanation. */
function renderCheck(block: Extract<StreetBlock, { type: 'check' }>, testPrefix: string): HTMLElement {
  const result = h('p', { class: 'street-check-result', hidden: true });
  const buttons = block.options.map((option) =>
    h(
      'button',
      {
        type: 'button',
        class: 'choice street-check-option',
        'data-testid': `${testPrefix}-check-option`,
        onclick: () => {
          const right = option === block.answer;
          buttons.forEach((button, i) => {
            button.disabled = true;
            if (block.options[i] === block.answer) button.classList.add('is-answer');
          });
          if (!right) buttons[block.options.indexOf(option)]?.classList.add('is-wrong-pick');
          result.hidden = false;
          result.className = `street-check-result ${right ? 'is-correct' : 'is-wrong'}`;
          result.replaceChildren(h('strong', {}, right ? 'Doğru! ' : 'Tam değil. '), block.explain ? rich(block.explain) : '');
        },
      },
      rich(option),
    ),
  );
  return h(
    'section',
    { class: 'street-check', 'data-testid': `${testPrefix}-check` },
    h('p', { class: 'street-check-kicker' }, icon('bulb'), 'Kendini dene'),
    h('p', { class: 'street-check-question' }, rich(block.question)),
    h('div', { class: 'choices choices-list' }, ...buttons),
    result,
  );
}

export function renderPhrase<T extends LessonTopic>(phrase: StreetPhrase, topic: T, ctx: LessonContext<T>): HTMLElement {
  return h(
    'li',
    { class: `phrase r-${phrase.register}`, 'data-testid': `${ctx.testPrefix}-phrase` },
    h(
      'div',
      { class: 'phrase-top' },
      h('span', { class: 'phrase-de' }, rich(phrase.de)),
      speakButton(plain(phrase.de)),
      phrase.register === ctx.quietRegister
        ? null
        : h(
            'span',
            { class: `tag r-${phrase.register}` },
            phrase.region ? `${REGISTER_LABELS[phrase.register]} · ${phrase.region}` : REGISTER_LABELS[phrase.register],
          ),
    ),
    h('div', { class: 'phrase-tr' }, phrase.tr),
    phrase.standard ? h('div', { class: 'phrase-standard' }, h('span', { class: 'muted' }, 'Yazıda: '), phrase.standard) : null,
    phrase.example
      ? h(
          'div',
          { class: 'phrase-example' },
          h('div', { class: 'example-de' }, rich(phrase.example.de), speakButton(plain(phrase.example.de))),
          h('div', { class: 'example-tr' }, phrase.example.tr),
        )
      : null,
    phrase.note ? h('div', { class: 'phrase-note' }, rich(phrase.note)) : null,
    cardButton(phrase, topic, ctx.cards),
  );
}

function cardButton<T extends LessonTopic>(phrase: StreetPhrase, topic: T, cards: LessonCardActions<T> | null): HTMLElement | null {
  if (!cards) return null;
  const label = (added: boolean) => (added ? '✓ Kartlarda' : '+ Kartlara ekle');
  const button = h(
    'button',
    {
      type: 'button',
      class: `add-card ${cards.has(topic, phrase) ? 'is-added' : ''}`,
      'data-testid': 'add-card',
      onclick: async () => {
        button.disabled = true;
        const added = await cards.toggle(topic, phrase);
        button.textContent = label(added);
        button.classList.toggle('is-added', added);
        button.disabled = false;
      },
    },
    label(cards.has(topic, phrase)),
  );
  return button;
}
