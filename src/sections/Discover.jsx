import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { translate, useI18n } from '../lib/i18n';
import { CATEGORIES, CITIES } from '../data/catalog';
import { useCatalog } from '../data/store';
import { cn, money } from '../lib/util';
import { SectionHead } from '../components/Reveal';
import { useLightbox } from '../components/Lightbox';
import WorkCard from '../components/WorkCard';

const normalize = s => s.toLocaleLowerCase();

// Bilingual search index: a Georgian query finds English titles and vice versa.
const haystack = works => new Map(
  works.map(w => {
    const parts = [w.title.ka, w.title.en, w.creator.name.ka, w.creator.name.en];
    for (const lang of ['ka', 'en']) {
      parts.push(translate(lang, `city.${w.city}`));
      w.categories.forEach(c => parts.push(translate(lang, `cat.${c}`)));
    }
    return [w.id, normalize(parts.join(' '))];
  }),
);

// Budget caps in ₾. A photographer fits a budget if their cheapest offer does.
// Caps that wouldn't narrow the current results are hidden, so the row stays short.
const BUDGETS = [300, 500, 1000, 2000, 3000];

/** The lowest price a photographer offers: their starting rate or any priced package. */
const fromPrice = c => {
  const prices = [c.rate, ...(c.packages ?? []).map(p => p.price)].filter(n => n > 0);
  return prices.length ? Math.min(...prices) : null;
};

function matches(w, { cat, city, budget, q }, index) {
  if (cat !== 'all' && !w.categories.includes(cat)) return false;
  if (city !== 'all' && w.city !== city) return false;
  if (budget !== 'all') {
    const from = fromPrice(w.creator);
    if (from == null || from > budget) return false;
  }
  const tokens = normalize(q).split(/\s+/).filter(Boolean);
  return tokens.every(tok => index.get(w.id).includes(tok));
}

const NO_FILTERS = { cat: 'all', city: 'all', budget: 'all', q: '' };

export default function Discover() {
  const { t, lang } = useI18n();
  const open = useLightbox();
  const [filters, setFilters] = useState(NO_FILTERS);
  const { works: WORKS } = useCatalog();
  const index = useMemo(() => haystack(WORKS), [WORKS]);
  const visible = useMemo(() => WORKS.filter(w => matches(w, filters, index)), [WORKS, index, filters]);
  const set = patch => setFilters(f => ({ ...f, ...patch }));
  const count = (key, value) => WORKS.filter(w => matches(w, { ...filters, [key]: value }, index)).length;
  const filtered = filters.cat !== 'all' || filters.city !== 'all' || filters.budget !== 'all' || filters.q;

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
        <div className="grid gap-3 border-y border-line py-5">
          <PillRow
            id="cat"
            label={t('filters.category')}
            values={['all', ...CATEGORIES]}
            active={filters.cat}
            text={v => (v === 'all' ? t('filters.allCats') : t(`cat.${v}`))}
            count={v => count('cat', v)}
            onPick={v => set({ cat: v })}
          />
          <PillRow
            id="city"
            small
            label={t('filters.city')}
            values={['all', ...CITIES]}
            active={filters.city}
            text={v => (v === 'all' ? t('filters.allCities') : t(`city.${v}`))}
            count={v => count('city', v)}
            onPick={v => set({ city: v })}
          />
          <PillRow
            id="budget"
            small
            label={t('filters.budget')}
            values={['all', ...BUDGETS.filter(v => v === filters.budget || count('budget', v) < count('budget', 'all'))]}
            active={filters.budget}
            text={v => (v === 'all' ? t('filters.anyBudget') : t('filters.upTo', { n: money(v, lang) }))}
            count={v => count('budget', v)}
            onPick={v => set({ budget: v })}
          />
        </div>

        <div className="flex h-14 items-center justify-between">
          <p className="meta" aria-live="polite">{t('feed.count', { n: visible.length })}</p>
          {filtered && (
            <button type="button" onClick={() => setFilters(NO_FILTERS)} className="text-[13px] text-muted underline decoration-line-2 underline-offset-4 transition-colors hover:text-accent">
              {t('feed.reset')}
            </button>
          )}
        </div>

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
            <p>{t('feed.empty')}</p>
          </div>
        )}
      </div>
    </section>
  );
}

function PillRow({ id, label, values, active, text, count, onPick, small }) {
  return (
    <div className="grid items-center gap-2 md:grid-cols-[120px_1fr] md:gap-4">
      <span className="meta">{label}</span>
      <div className="no-scrollbar -mx-[clamp(16px,3.2vw,48px)] flex gap-1.5 overflow-x-auto px-[clamp(16px,3.2vw,48px)] md:mx-0 md:flex-wrap md:overflow-visible md:px-0" data-lenis-prevent-wheel>
        {values.map(v => {
          const n = count(v);
          const on = active === v;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              disabled={!n && !on}
              onClick={() => onPick(v)}
              className={cn(
                'relative flex shrink-0 items-center justify-center rounded-full transition-[color,opacity] duration-300 disabled:opacity-35',
                small ? 'h-8 px-3.5 text-[12px]' : 'h-10 px-4.5 text-[13px]',
                on ? 'text-canvas' : 'bg-surface-2 text-ink/80 hover:text-ink',
              )}
            >
              {on && <motion.span layoutId={`pill-${id}`} transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-ink shadow-btn" />}
              <span className="relative flex items-baseline gap-1.5">
                <span>{text(v)}</span>
                <span className={cn('font-mono text-[10px]', on ? 'text-canvas/60' : 'text-muted')}>{n}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
