import { areaProgress, nextLesson, phraseCount, type Alltag, type AlltagAreaView, type AlltagLesson } from '../domain/alltag';
import { searchPhrases, topicPhrases } from '../domain/street';
import { h } from './dom';
import { icon } from './icons';
import { renderHits, renderLessonArticle, type LessonCardActions, type LessonContext } from './lesson';
import { navigate } from './router';

/** Cards for lesson phrases (provided by main.ts). */
export interface AlltagCardActions extends LessonCardActions<AlltagLesson> {
  /** Adds every phrase of the lesson that is not a card yet. */
  addAll(lesson: AlltagLesson): Promise<void>;
}

/** Finished lessons (provided by main.ts, stored locally and synced). */
export interface AlltagProgressActions {
  isDone(lessonId: string): boolean;
  setDone(lessonId: string, done: boolean): void;
}

const percent = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

function progressBar(part: number, whole: number, label: string): HTMLElement {
  return h(
    'div',
    {
      class: 'alltag-bar',
      role: 'progressbar',
      'aria-label': label,
      'aria-valuemin': '0',
      'aria-valuemax': String(whole),
      'aria-valuenow': String(part),
    },
    h('span', { style: `width: ${percent(part, whole)}%` }),
  );
}

/** "Gündelik hayat": the everyday-life curriculum, area by area, lesson by lesson. */
export class AlltagView {
  private query = '';
  private openId: string | null = null;
  private results: HTMLElement = h('div');
  private readonly byId: Map<string, AlltagLesson>;
  private readonly areaById: Map<string, AlltagAreaView>;
  private readonly ctx: LessonContext<AlltagLesson>;

  constructor(
    private readonly alltag: Alltag,
    private readonly root: HTMLElement,
    private readonly progress: AlltagProgressActions,
    private readonly cards: AlltagCardActions | null = null,
  ) {
    this.byId = new Map(alltag.lessons.map((lesson) => [lesson.id, lesson]));
    this.areaById = new Map(alltag.areas.map((area) => [area.id, area]));
    this.ctx = {
      testPrefix: 'alltag',
      cards,
      quietRegister: 'alltag',
      open: (id) => this.open(id),
      lessonById: (id) => this.byId.get(id),
    };
    this.render();
  }

  /** Shows the curriculum (null) or a lesson; called by the router. */
  show(id: string | null): void {
    const next = id && this.byId.has(id) ? id : null;
    const changed = next !== this.openId;
    this.openId = next;
    this.render();
    if (changed) window.scrollTo({ top: 0 });
  }

  private open(id: string | null): void {
    navigate({ name: 'alltag', id });
  }

  private render(): void {
    const lesson = this.openId ? this.byId.get(this.openId) : undefined;
    this.root.replaceChildren(...(lesson ? this.renderDetail(lesson) : this.renderHome()));
  }

  // ---------- Home ----------

  private renderHome(): Node[] {
    const total = this.alltag.areas.reduce((sum, area) => sum + area.entries.length, 0);
    const ready = this.alltag.lessons.length;
    const done = this.alltag.lessons.filter((lesson) => this.progress.isDone(lesson.id)).length;
    const phrases = this.alltag.lessons.reduce((sum, lesson) => sum + phraseCount(lesson), 0);
    const hero = h(
      'header',
      { class: 'street-hero alltag-hero' },
      h('h2', {}, 'Gündelik hayat'),
      h(
        'p',
        {},
        'Evde, sokakta, markette, resmî dairede: o durumda ne yapılır, nasıl söylenir. ',
        'Her ifadenin neden öyle söylendiği açıklanıyor ve bir cümle içinde gösteriliyor.',
      ),
      h(
        'div',
        { class: 'alltag-hero-stats', 'data-testid': 'alltag-summary' },
        h('span', {}, h('strong', {}, `${done}/${ready}`), ' ders tamamlandı'),
        h('span', {}, h('strong', {}, String(phrases)), ' ifade'),
        h('span', {}, h('strong', {}, String(total - ready)), ' ders yakında'),
      ),
      progressBar(done, total, 'Müfredat ilerlemesi'),
    );
    const search = h('input', {
      type: 'search',
      class: 'search',
      placeholder: 'Ara: Müll, nass, Gehweg, fatura, kaldırım…',
      'aria-label': 'Gündelik hayatta ara',
      'data-testid': 'alltag-search',
      value: this.query,
      oninput: (event: Event) => {
        this.query = (event.target as HTMLInputElement).value;
        this.results.replaceChildren(...this.renderResults());
      },
    });
    this.results = h('div', { 'data-testid': 'alltag-results' }, ...this.renderResults());
    return [hero, search, this.results];
  }

  private renderResults(): Node[] {
    if (this.query.trim()) return renderHits(searchPhrases(this.alltag.lessons, { register: 'all', query: this.query }), this.ctx);
    return [h('div', { class: 'alltag-areas' }, ...this.alltag.areas.map((area, index) => this.renderArea(area, index)))];
  }

  private renderArea(area: AlltagAreaView, index: number): HTMLElement {
    const stats = areaProgress(area, (id) => this.progress.isDone(id));
    return h(
      'section',
      { class: `alltag-area ${stats.ready ? '' : 'is-planned'}`, 'data-testid': 'alltag-area', 'data-id': area.id },
      h(
        'header',
        { class: 'alltag-area-head' },
        h('span', { class: 'alltag-area-icon', 'aria-hidden': 'true' }, area.icon),
        h(
          'div',
          { class: 'alltag-area-title' },
          h('h3', {}, `${index + 1}. ${area.titleTr}`),
          h('span', { class: 'muted small' }, area.titleDe),
        ),
        h('span', { class: 'alltag-area-count muted small' }, stats.ready ? `${stats.done}/${stats.total}` : 'yakında'),
      ),
      stats.ready ? progressBar(stats.done, stats.total, `${area.titleTr} ilerlemesi`) : null,
      h(
        'ol',
        { class: 'alltag-lessons' },
        ...area.entries.map(({ ref, lesson }) => {
          if (!lesson) {
            return h(
              'li',
              { class: 'alltag-lesson is-planned', 'data-testid': 'alltag-planned', 'data-id': ref.id },
              h('span', { class: 'alltag-lesson-icon', 'aria-hidden': 'true' }, ref.icon),
              h('span', { class: 'alltag-lesson-text' }, h('span', { class: 'alltag-lesson-title' }, ref.titleTr), h('span', { class: 'alltag-lesson-sub' }, ref.titleDe)),
              h('span', { class: 'tag alltag-soon' }, 'yakında'),
            );
          }
          const done = this.progress.isDone(lesson.id);
          return h(
            'li',
            {},
            h(
              'button',
              {
                type: 'button',
                class: `alltag-lesson ${done ? 'is-done' : ''}`,
                'data-testid': 'alltag-lesson',
                'data-id': lesson.id,
                onclick: () => this.open(lesson.id),
              },
              h('span', { class: 'alltag-lesson-icon', 'aria-hidden': 'true' }, lesson.icon),
              h(
                'span',
                { class: 'alltag-lesson-text' },
                h('span', { class: 'alltag-lesson-title' }, lesson.titleTr),
                h('span', { class: 'alltag-lesson-sub' }, `${lesson.titleDe} · ${phraseCount(lesson)} ifade`),
              ),
              done
                ? h('span', { class: 'alltag-lesson-done' }, icon('check', { label: 'Tamamlandı' }))
                : h('span', { class: 'alltag-lesson-go', 'aria-hidden': 'true' }, icon('arrow')),
            ),
          );
        }),
      ),
    );
  }

  // ---------- Lesson ----------

  private renderDetail(lesson: AlltagLesson): Node[] {
    const area = this.areaById.get(lesson.area);
    const back = h(
      'button',
      { type: 'button', class: 'grammar-back', 'data-testid': 'alltag-back', onclick: () => this.open(null) },
      '← Gündelik hayat',
    );
    const head = h(
      'div',
      { class: 'alltag-lesson-bar' },
      area ? h('span', { class: 'tag' }, `${area.icon} ${area.titleTr}`) : null,
      this.addAllButton(lesson),
    );
    const next = nextLesson(this.alltag, lesson.id);
    const footer = h(
      'footer',
      { class: 'alltag-lesson-footer' },
      this.doneButton(lesson),
      next
        ? h(
            'button',
            { type: 'button', class: 'alltag-next', 'data-testid': 'alltag-next', onclick: () => this.open(next.id) },
            h('span', { class: 'muted small' }, 'Sonraki ders'),
            h('span', {}, `${next.icon} ${next.titleTr}`),
            icon('arrow'),
          )
        : null,
    );
    return [back, renderLessonArticle(lesson, this.ctx, { head, footer })];
  }

  private addAllButton(lesson: AlltagLesson): HTMLElement | null {
    const cards = this.cards;
    if (!cards) return null;
    const missing = topicPhrases(lesson).filter((phrase) => !cards.has(lesson, phrase)).length;
    return h(
      'button',
      {
        type: 'button',
        class: `add-card add-all ${missing === 0 ? 'is-added' : ''}`,
        'data-testid': 'alltag-add-all',
        disabled: missing === 0,
        onclick: async () => {
          await cards.addAll(lesson);
          this.render();
        },
      },
      missing === 0 ? '✓ Hepsi kartlarda' : `+ Hepsini kartlara ekle (${missing})`,
    );
  }

  private doneButton(lesson: AlltagLesson): HTMLElement {
    const label = (done: boolean) => (done ? [icon('check'), 'Tamamlandı'] : [icon('trophy'), 'Dersi tamamladım']);
    const done = this.progress.isDone(lesson.id);
    const button: HTMLButtonElement = h(
      'button',
      {
        type: 'button',
        class: `alltag-done ${done ? 'is-done' : 'primary'}`,
        'aria-pressed': String(done),
        'data-testid': 'alltag-done',
        onclick: () => {
          const next = !this.progress.isDone(lesson.id);
          this.progress.setDone(lesson.id, next);
          button.setAttribute('aria-pressed', String(next));
          button.classList.toggle('is-done', next);
          button.classList.toggle('primary', !next);
          button.replaceChildren(...label(next));
        },
      },
      ...label(done),
    );
    return button;
  }
}
