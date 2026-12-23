import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { translate, useI18n } from '../lib/i18n';
import { CATEGORIES, CITIES } from '../data/catalog';
import { useCatalog } from '../data/store';
import { money } from '../lib/util';
import { SectionHead } from '../components/Reveal';
import { useLightbox } from '../components/Lightbox';
import WorkCard from '../components/WorkCard';
import FilterBar from '../components/FilterBar';
import { useScrollTo } from '../lib/smooth';

const normalize = s => s.toLocaleLowerCase();

// Bilingual search index: a Georgian query finds English titles and vice versa.
const haystack = works => new Map(
  works.map(w => {
    const parts = [w.title.ka, w.title.en, w.creator.name.ka, w.creator.name.en, w.creator.roleCustom ?? ''];
    for (const lang of ['ka', 'en']) {
      parts.push(translate(lang, `city.${w.city}`));
      w.categories.forEach(c => parts.push(translate(lang, `cat.${c}`)));
    }
    return [w.id, normalize(parts.join(' '))];
  }),
);

// Budget range in ₾. The top of the slider means "and above".
const BUDGET_MAX = 10000;
const ANY_BUDGET = [0, BUDGET_MAX];

/** The lowest price a photographer offers: their starting rate or any priced package. */
const fromPrice = c => {
  const prices = [c.rate, ...(c.packages ?? []).map(p => p.price)].filter(n => n > 0);
  return prices.length ? Math.min(...prices) : null;
};

function matches(w, { cat, city, budget, q }, index) {
  if (cat !== 'all' && !w.categories.includes(cat)) return false;
  if (city !== 'all' && w.city !== city) return false;
  const [lo, hi] = budget;
  if (lo > 0 || hi < BUDGET_MAX) {
    // A photographer fits when their lowest price lies inside the range.
    const from = fromPrice(w.creator);
    if (from == null || from < lo || (hi < BUDGET_MAX && from > hi)) return false;
  }
  const tokens = normalize(q).split(/\s+/).filter(Boolean);
  return tokens.every(tok => index.get(w.id).includes(tok));
}

const NO_FILTERS = { cat: 'all', city: 'all', budget: ANY_BUDGET, q: '' };

export default function Discover() {
  const { t, lang } = useI18n();
  const open = useLightbox();
  const [filters, setFilters] = useState(NO_FILTERS);
  const { works: WORKS } = useCatalog();
  const index = useMemo(() => haystack(WORKS), [WORKS]);
  const visible = useMemo(() => WORKS.filter(w => matches(w, filters, index)), [WORKS, index, filters]);
  const scrollTo = useScrollTo();
  const budgetOn = filters.budget[0] > 0 || filters.budget[1] < BUDGET_MAX;
  const budgetLabel = ([lo, hi]) =>
    hi >= BUDGET_MAX ? t('filters.from', { n: money(lo, lang) })
      : lo <= 0 ? t('filters.upTo', { n: money(hi, lang) })
        : t('filters.range', { a: money(lo, lang), b: money(hi, lang) });
  const priced = useMemo(() => WORKS.filter(w => matches(w, { ...filters, budget: ANY_BUDGET }, index)), [WORKS, index, filters]);
  const hasOther = useMemo(() => WORKS.some(w => w.categories.includes('other')), [WORKS]);
  // When a filter changes deep in the feed, glide back so the new results start in view.
  const set = patch => {
    setFilters(f => ({ ...f, ...patch }));
    // Typing and dragging the budget slider happen in place; no scrolling under the user's hand.
    if ('q' in patch || 'budget' in patch) return;
    const top = document.getElementById('feed-top')?.getBoundingClientRect().top ?? 0;
    if (top < 0) scrollTo('#feed-top', -100);
  };
  const count = (key, value) => WORKS.filter(w => matches(w, { ...filters, [key]: value }, index)).length;

  // Phones get the feed in pages, so the home page doesn't run 20,000px long.
  const page = () => (typeof window !== 'undefined' && window.innerWidth < 768 ? 12 : 24);
  const [limit, setLimit] = useState(page);
  useEffect(() => { setLimit(page()); }, [filters]);
  const shown = visible.slice(0, limit);
  const more = visible.length - shown.length;

  return (
    <section id="work" className="relative py-24 md:py-36">
      <SectionHead index="03" title={t('feed.title')} sub={t('feed.sub')}>
        <label className="relative block w-full max-w-sm">
          <span className="sr-only">{t('nav.search')}</span>
          <svg viewBox="0 0 16 16" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden>
            <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.3" />
            <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.3" />
          </svg>
          <input
            id="feed-search"
            type="search"
            value={filters.q}
            onChange={e => set({ q: e.target.value })}
            placeholder={t('feed.searchPh')}
            autoComplete="off"
            className="h-12 w-full rounded-full border border-line bg-surface-2 pl-11 pr-4 text-[16px] text-ink outline-none transition-colors placeholder:text-muted focus:border-accent md:text-[14px]"
          />
        </label>
      </SectionHead>

      <div className="container-x">
        <div id="feed-top" aria-hidden />
        <FilterBar
          total={visible.length}
          groups={[
            {
              id: 'cat', primary: true, label: t('filters.category'),
              values: ['all', ...CATEGORIES, ...(hasOther || filters.cat === 'other' ? ['other'] : [])], active: filters.cat,
              text: v => (v === 'all' ? t('filters.allCats') : t(`cat.${v}`)),
              count: v => count('cat', v), onPick: v => set({ cat: v }),
            },
            {
              id: 'city', label: t('filters.city'),
              values: ['all', ...CITIES], active: filters.city,
              text: v => (v === 'all' ? t('filters.allCities') : t(`city.${v}`)),
              count: v => count('city', v), onPick: v => set({ city: v }),
            },
            {
              id: 'budget', type: 'range', label: t('filters.budget'),
              value: filters.budget, max: BUDGET_MAX, isActive: budgetOn, total: visible.length,
              // one bar entry per photographer, not per photo
              prices: [...new Map(priced.map(w => [w.creator.slug, fromPrice(w.creator)])).values()].filter(n => n != null),
              onChange: v => set({ budget: v }), onPick: () => set({ budget: ANY_BUDGET }),
            },
          ]}
          chips={[
            filters.cat !== 'all' && { key: 'cat', label: t(`cat.${filters.cat}`), onRemove: () => set({ cat: 'all' }) },
            filters.city !== 'all' && { key: 'city', label: t(`city.${filters.city}`), onRemove: () => set({ city: 'all' }) },
            budgetOn && { key: 'budget', label: budgetLabel(filters.budget), onRemove: () => set({ budget: ANY_BUDGET }) },
            filters.q.trim() && { key: 'q', label: `„${filters.q.trim()}“`, onRemove: () => set({ q: '' }) },
          ].filter(Boolean)}
          onClear={() => set(NO_FILTERS)}
        />

        <LayoutGroup id="feed">
          <motion.div layout className="columns-2 gap-3 sm:gap-5 lg:columns-3 xl:columns-4">
            <AnimatePresence mode="popLayout" initial={false}>
              {shown.map((w, i) => (
                <WorkCard key={w.id} work={w} onOpen={() => open(visible, i, { shared: true })} />
              ))}
            </AnimatePresence>
          </motion.div>
        </LayoutGroup>

        {more > 0 && (
          <div className="relative mt-2 flex flex-col items-center gap-4">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 h-40 bg-gradient-to-b from-transparent to-canvas" />
            <div className="relative h-px w-40 overflow-hidden rounded-full bg-line">
              <motion.span className="absolute inset-y-0 left-0 bg-ink" animate={{ width: `${(shown.length / visible.length) * 100}%` }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />
            </div>
            <p className="meta">{t('feed.shown', { n: shown.length, total: visible.length })}</p>
            <button
              type="button"
              onClick={() => setLimit(l => l + page())}
              className="group inline-flex h-12 items-center gap-2.5 rounded-full border border-line bg-surface px-6 text-[14px] font-medium shadow-card transition-[border-color,transform] hover:border-ink active:scale-[0.97]"
            >
              {t('feed.more', { n: Math.min(more, page()) })}
              <svg viewBox="0 0 12 12" className="size-3 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden><path d="M2 4.5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
            </button>
          </div>
        )}

        {!visible.length && (
          <div className="grid justify-items-start gap-4 border-t border-line py-16 text-muted">
            <p>{t(WORKS.length ? 'feed.empty' : 'feed.none')}</p>
          </div>
        )}
      </div>
    </section>
  );
}
