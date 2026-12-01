import {
  REGISTERS,
  REGISTER_HINTS,
  REGISTER_LABELS,
  STREET_GROUPS,
  STREET_GROUP_LABELS,
  registerCounts,
  searchPhrases,
  topicPhrases,
  type RegisterFilter,
  type StreetTopic,
} from '../domain/street';
import { h } from './dom';
import { renderHits, renderLessonArticle, type LessonCardActions, type LessonContext } from './lesson';
import { navigate } from './router';

/** Adding a phrase to the spaced-repetition cards (provided by main.ts). */
export type StreetCardActions = LessonCardActions<StreetTopic>;

/** "Sokak dili": spoken German by topic, with register filter and phrase search. */
export class StreetView {
  private register: RegisterFilter = 'all';
  private query = '';
  private openId: string | null = null;
  private results: HTMLElement = h('div');
  private readonly byId: Map<string, StreetTopic>;
  private readonly ctx: LessonContext<StreetTopic>;

  constructor(
    private readonly topics: StreetTopic[],
    private readonly root: HTMLElement,
    cards: StreetCardActions | null = null,
  ) {
    this.byId = new Map(topics.map((topic) => [topic.id, topic]));
    this.ctx = {
      testPrefix: 'street',
      cards,
      open: (id) => this.open(id),
      lessonById: (id) => this.byId.get(id),
    };
    this.render();
  }

  private render(): void {
    const topic = this.openId ? this.byId.get(this.openId) : undefined;
    this.root.replaceChildren(...(topic ? this.renderDetail(topic) : this.renderHome()));
  }

  private open(id: string | null): void {
    navigate({ name: 'street', id });
  }

  /** Shows the list (null) or a topic; called by the router. */
  show(id: string | null): void {
    const next = id && this.byId.has(id) ? id : null;
    const changed = next !== this.openId;
    this.openId = next;
    this.render();
    if (changed) window.scrollTo({ top: 0 });
  }

  // ---------- Home ----------

  private renderHome(): Node[] {
    const total = this.topics.reduce((sum, topic) => sum + topicPhrases(topic).length, 0);
    const hero = h(
      'header',
      { class: 'street-hero' },
      h('h2', {}, 'Sokak dili'),
      h(
        'p',
        {},
        'Kitapta değil, sokakta, kasada, WhatsApp\'ta ve arkadaş arasında nasıl konuşulduğu. ',
        h('strong', {}, `${this.topics.length} konu, ${total} ifade.`),
        ' Her konu bir ders gibi: açıklama, örnekler, diyaloglar ve sonunda kendini dene.',
      ),
    );
    const search = h('input', {
      type: 'search',
      class: 'search',
      placeholder: 'Ara: Bock, pleite, kanka, yorgunum…',
      'aria-label': 'Sokak dilinde ara',
      'data-testid': 'street-search',
      value: this.query,
      oninput: (event: Event) => {
        this.query = (event.target as HTMLInputElement).value;
        this.results.replaceChildren(...this.renderResults());
      },
    });
    this.results = h('div', { 'data-testid': 'street-results' }, ...this.renderResults());
    return [hero, search, this.renderRegisterChips(), this.renderLegend(), this.results];
  }

  private renderRegisterChips(): HTMLElement {
    const all = this.topics.flatMap(topicPhrases);
    const chips = h('div', { class: 'chips street-registers', role: 'group', 'aria-label': 'Üslup' });
    for (const option of ['all', ...REGISTERS] as RegisterFilter[]) {
      const count = option === 'all' ? all.length : all.filter((phrase) => phrase.register === option).length;
      chips.append(
        h(
          'button',
          {
            type: 'button',
            class: `chip ${option === 'all' ? '' : `reg-chip r-${option}`}`,
            'aria-pressed': String(this.register === option),
            'data-testid': `street-register-${option}`,
            onclick: () => {
              this.register = option;
              this.render();
            },
          },
          option === 'all' ? 'Tümü ' : `${REGISTER_LABELS[option]} `,
          h('span', { class: 'chip-count' }, String(count)),
        ),
      );
    }
    return chips;
  }

  private renderLegend(): HTMLElement {
    return h(
      'details',
      { class: 'street-legend' },
      h('summary', {}, 'Etiketler ne anlama geliyor?'),
      h(
        'ul',
        {},
        ...REGISTERS.map((register) =>
          h('li', {}, h('span', { class: `tag r-${register}` }, REGISTER_LABELS[register]), ' ', REGISTER_HINTS[register]),
        ),
      ),
    );
  }

  private renderResults(): Node[] {
    const filtering = this.query.trim() !== '' || this.register !== 'all';
    return filtering ? this.renderHits() : [this.renderTopicGrid()];
  }

  private renderTopicGrid(): HTMLElement {
    return h(
      'div',
      { class: 'street-groups' },
      ...STREET_GROUPS.map((group) => {
        const topics = this.topics.filter((topic) => topic.group === group);
        if (topics.length === 0) return null;
        return h(
          'section',
          { class: 'street-group', 'data-testid': 'street-group' },
          h('h3', { class: 'section-title' }, STREET_GROUP_LABELS[group]),
          this.renderTopicList(topics),
        );
      }),
    );
  }

  private renderTopicList(topics: StreetTopic[]): HTMLElement {
    return h(
      'ul',
      { class: 'street-grid' },
      ...topics.map((topic) => {
        const counts = registerCounts(topic);
        const count = topicPhrases(topic).length;
        return h(
          'li',
          {},
          h(
            'button',
            {
              type: 'button',
              class: 'street-card',
              'data-testid': 'street-topic',
              'data-id': topic.id,
              onclick: () => this.open(topic.id),
            },
            h('span', { class: 'street-card-icon', 'aria-hidden': 'true' }, topic.icon),
            h('span', { class: 'street-card-title' }, topic.titleTr),
            h('span', { class: 'street-card-sub' }, topic.titleDe),
            h(
              'span',
              { class: 'street-card-foot' },
              h('span', { class: 'muted' }, `${count} ifade`),
              h(
                'span',
                { class: 'reg-dots', 'aria-hidden': 'true' },
                ...REGISTERS.filter((register) => counts[register]).map((register) =>
                  h('span', { class: `reg-dot r-${register}`, title: REGISTER_LABELS[register] }),
                ),
              ),
            ),
          ),
        );
      }),
    );
  }

  private renderHits(): Node[] {
    return renderHits(searchPhrases(this.topics, { register: this.register, query: this.query }), this.ctx);
  }

  // ---------- Detail ----------

  private renderDetail(topic: StreetTopic): Node[] {
    const back = h(
      'button',
      { type: 'button', class: 'grammar-back', 'data-testid': 'street-back', onclick: () => this.open(null) },
      '← Sokak dili',
    );
    return [back, renderLessonArticle(topic, this.ctx)];
  }
}
