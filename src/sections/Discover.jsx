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

  // The feed starts as three rows; the last photo of the last row opens more rows.
  const cols = useColumns();
  const [rows, setRows] = useState(3);
  useEffect(() => { setRows(3); }, [filters]);
  const step = cols <= 2 ? 3 : 2;
  const shown = visible.slice(0, rows * cols);
  const more = visible.length - shown.length;

  return (
    <section id="work" className="relative pb-8 pt-20 md:pb-16 md:pt-20">
      <SectionHead index="02" title={t('feed.title')} sub={t('feed.sub')}>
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
          <motion.div layout className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence mode="popLayout" initial={false}>
              {shown.map((w, i) => (
                <WorkCard
                  key={w.id}
                  work={w}
                  grid
                  more={more > 0 && i === shown.length - 1 ? more : 0}
                  onMore={() => setRows(r => r + step)}
                  onOpen={() => open(visible, i, { shared: true })}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        </LayoutGroup>

        {!visible.length && (
          <div className="grid justify-items-start gap-4 border-t border-line py-16 text-muted">
            <p>{t(WORKS.length ? 'feed.empty' : 'feed.none')}</p>
          </div>
        )}
      </div>
    </section>
  );
}

/** Feed columns at the current width (matches grid-cols-2 / lg:3 / xl:4). */
function useColumns() {
  const get = () => (typeof window === 'undefined' ? 4 : window.innerWidth >= 1280 ? 4 : window.innerWidth >= 1024 ? 3 : 2);
  const [n, setN] = useState(get);
  useEffect(() => {
    const on = () => setN(get());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return n;
}
