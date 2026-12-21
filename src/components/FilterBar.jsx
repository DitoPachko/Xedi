import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/util';

const spring = { type: 'spring', stiffness: 420, damping: 36 };
const soft = { duration: 0.45, ease: [0.16, 1, 0.3, 1] };

/**
 * One calm bar: genres stay in view, city and budget sit behind a "Filters" button.
 * The bar sticks under the navbar while the feed scrolls. Active choices show below as removable chips.
 *
 * groups: [{ id, label, values, active, text(v), count(v), onPick(v), primary? }]
 */
export default function FilterBar({ groups, total, chips, onClear }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const root = useRef(null);
  const sentinel = useRef(null);
  const strip = useRef(null);
  const primary = groups.find(g => g.primary);
  // A group with nothing to choose (only "all") is left out of the panel.
  const rest = groups.filter(g => !g.primary && (g.active !== 'all' || g.values.some(v => v !== 'all' && g.count(v) > 0)));
  const activeRest = rest.filter(g => g.active !== 'all').length;

  // Surface + shadow only once the bar is floating over photos.
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-84px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Keep the chosen genre in view on narrow screens.
  useEffect(() => {
    const el = strip.current?.querySelector('[aria-pressed="true"]');
    if (!el) return;
    const box = strip.current;
    const left = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [primary.active]);

  // Close the panel on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const away = e => { if (!root.current?.contains(e.target)) setOpen(false); };
    const esc = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <>
      <div ref={sentinel} aria-hidden className="h-px" />
      <div ref={root} className="sticky top-[76px] z-30 md:top-[84px]">
        <div className="relative flex items-center gap-2 rounded-full p-1.5">
          <span
            aria-hidden
            className={cn(
              'pointer-events-none absolute inset-0 -z-10 rounded-full border transition-all duration-500',
              stuck ? 'border-line bg-surface/85 shadow-lift backdrop-blur-md' : 'border-line bg-surface-2/60',
            )}
          />

          {/* Genres: one line that scrolls sideways, fading at the edges */}
          <div
            className="no-scrollbar min-w-0 flex-1 overflow-x-auto [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)]"
            data-lenis-prevent-wheel
            ref={strip}
          >
            <div className="flex w-max gap-1 px-1">
              <LayoutGroup id={`f-${primary.id}`}>
                {primary.values.map(v => (
                  <Pill key={v} group={primary.id} value={v} on={primary.active === v} n={primary.count(v)} onPick={primary.onPick}>
                    {primary.text(v)}
                  </Pill>
                ))}
              </LayoutGroup>
            </div>
          </div>

          <button
            type="button"
            aria-expanded={open}
            aria-controls="filter-panel"
            onClick={() => setOpen(o => !o)}
            className={cn(
              'relative flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[13px] transition-colors duration-300',
              open || activeRest ? 'bg-ink text-canvas' : 'bg-canvas/70 text-ink hover:bg-canvas',
            )}
          >
            <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
              <path d="M2 4.5h7M12.5 4.5H14M2 11.5h1.5M7 11.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="10.75" cy="4.5" r="1.75" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="5.25" cy="11.5" r="1.75" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            <span className="hidden sm:inline">{t('filters.more')}</span>
            <AnimatePresence initial={false}>
              {activeRest > 0 && (
                <motion.span
                  key="n"
                  initial={{ scale: 0, width: 0 }}
                  animate={{ scale: 1, width: 'auto' }}
                  exit={{ scale: 0, width: 0 }}
                  transition={spring}
                  className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 font-mono text-[10px] text-white"
                >
                  {activeRest}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>

        <AnimatePresence>
          {open && (
            <motion.div
              id="filter-panel"
              role="region"
              aria-label={t('filters.more')}
              initial={{ opacity: 0, y: -8, scale: 0.98, clipPath: 'inset(0 0 100% 0 round 24px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, clipPath: 'inset(0 0 0% 0 round 24px)' }}
              exit={{ opacity: 0, y: -6, scale: 0.98, clipPath: 'inset(0 0 100% 0 round 24px)' }}
              transition={soft}
              className="absolute right-0 top-full mt-2 w-full origin-top-right rounded-[24px] border border-line bg-surface/95 p-5 shadow-lift backdrop-blur-md md:w-[560px] md:p-6"
              data-lenis-prevent
            >
              <div className="grid gap-6">
                {rest.map((g, gi) => (
                  <motion.fieldset
                    key={g.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...soft, delay: 0.06 + gi * 0.05 }}
                    className="grid gap-3"
                  >
                    <legend className="meta mb-3">{g.label}</legend>
                    <LayoutGroup id={`f-${g.id}`}>
                      <div className="flex flex-wrap gap-1.5">
                        {g.values.filter(v => v === 'all' || v === g.active || g.count(v) > 0).map(v => (
                          <Pill key={v} group={g.id} value={v} on={g.active === v} n={g.count(v)} onPick={g.onPick} quiet>
                            {g.text(v)}
                          </Pill>
                        ))}
                      </div>
                    </LayoutGroup>
                  </motion.fieldset>
                ))}
              </div>
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => rest.forEach(g => g.onPick('all'))}
                  disabled={!activeRest}
                  className="text-[13px] text-muted underline decoration-line-2 underline-offset-4 transition-[color,opacity] hover:text-ink disabled:opacity-0"
                >
                  {t('filters.reset')}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] text-canvas shadow-btn transition-transform active:scale-[0.97]"
                >
                  {t('filters.show')} <Count n={total} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Count and removable chips for everything that's on */}
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 py-3">
        <p className="meta flex items-baseline gap-1" aria-live="polite">
          <CountLabel n={total} />
        </p>
        <LayoutGroup id="chips">
          <AnimatePresence initial={false} mode="popLayout">
            {chips.map(c => (
              <motion.button
                layout
                key={c.key}
                type="button"
                onClick={c.onRemove}
                aria-label={t('filters.remove', { x: c.label })}
                initial={{ opacity: 0, scale: 0.85, filter: 'blur(4px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0.85, filter: 'blur(4px)' }}
                transition={spring}
                className="group inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface pl-3.5 pr-2 text-[12px] text-ink transition-colors hover:border-ink"
              >
                {c.label}
                <span className="grid size-4 place-items-center rounded-full bg-surface-2 text-muted transition-colors group-hover:bg-ink group-hover:text-canvas" aria-hidden>
                  <svg viewBox="0 0 10 10" className="size-2"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.5" /></svg>
                </span>
              </motion.button>
            ))}
            {chips.length > 1 && (
              <motion.button
                layout
                key="clear"
                type="button"
                onClick={onClear}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="px-1 text-[12.5px] text-muted underline decoration-line-2 underline-offset-4 transition-colors hover:text-accent"
              >
                {t('feed.reset')}
              </motion.button>
            )}
          </AnimatePresence>
        </LayoutGroup>
      </div>
    </>
  );
}

function Pill({ group, value, on, n, onPick, quiet, children }) {
  const disabled = !n && !on;
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={() => onPick(value)}
      className={cn(
        'relative flex h-10 shrink-0 items-center justify-center rounded-full px-4 text-[13px] transition-[color,opacity] duration-300 disabled:opacity-30',
        on ? 'text-canvas' : quiet ? 'bg-surface-2 text-ink/80 hover:text-ink' : 'text-ink/75 hover:text-ink',
      )}
    >
      {on && <motion.span layoutId={`pill-${group}`} transition={spring} className="absolute inset-0 rounded-full bg-ink shadow-btn" />}
      <span className="relative flex items-baseline gap-1.5">
        <span>{children}</span>
        <span className={cn('font-mono text-[10px] transition-colors', on ? 'text-canvas/60' : 'text-muted')}>{n}</span>
      </span>
    </button>
  );
}

/** A number that rolls vertically when it changes. */
function Count({ n }) {
  return (
    <span className="relative inline-grid overflow-hidden font-mono tabular-nums">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={n}
          initial={{ y: '-100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={soft}
          className="[grid-area:1/1]"
        >
          {n}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** "51 works" with only the number rolling. */
function CountLabel({ n }) {
  const { t } = useI18n();
  const [before, after = ''] = t('feed.count', { n: '\u0000' }).split('\u0000');
  return (
    <>
      {before}
      <Count n={n} />
      {after}
    </>
  );
}
