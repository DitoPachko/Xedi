import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../lib/util';

/**
 * Tabs as pills in one row that scrolls sideways on a phone. The picked tab is a
 * filled pill (it slides between tabs) and is scrolled to the middle; a soft fade
 * and a small arrow at an edge say there are more tabs that way.
 * items: [{ id, label, badge?, count? }]
 */
export default function ScrollTabs({ items, value, onChange, label, layoutId = 'scrolltab', idPrefix, className, after }) {
  const row = useRef(null);
  const refs = useRef({});
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = () => {
    const el = row.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    measure();
    const el = row.current;
    const ro = new ResizeObserver(measure);
    if (el) ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Keep the picked tab in view (centred), e.g. after tapping one half off-screen.
  useEffect(() => {
    const el = row.current;
    const tab = refs.current[value];
    if (!el || !tab) return;
    const target = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [value]);

  const nudge = dir => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.6, behavior: 'smooth' });
  const onKeyDown = e => {
    const i = items.findIndex(x => x.id === value);
    const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
    if (j >= 0 && j < items.length && e.key.startsWith('Arrow')) { e.preventDefault(); onChange(items[j].id); refs.current[items[j].id]?.focus(); }
  };

  return (
    <div className={cn('relative', className)}>
      <div
        ref={row}
        role="tablist"
        aria-label={label}
        onScroll={measure}
        onKeyDown={onKeyDown}
        className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto scroll-px-4 py-2.5"
      >
        {items.map(it => {
          const on = it.id === value;
          return (
            <button
              key={it.id}
              ref={el => (refs.current[it.id] = el)}
              id={idPrefix ? `${idPrefix}${it.id}` : undefined}
              role="tab"
              type="button"
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(it.id)}
              className={cn(
                'relative flex h-10 shrink-0 snap-start items-center gap-1.5 rounded-full px-4 text-[14px] transition-colors duration-200',
                on ? 'text-canvas' : 'bg-surface-2/70 text-ink/75 hover:bg-surface-2 hover:text-ink',
              )}
            >
              {on && <motion.span layoutId={layoutId} transition={{ type: 'spring', stiffness: 460, damping: 38 }} className="absolute inset-0 -z-0 rounded-full bg-ink shadow-btn" />}
              <span className="relative whitespace-nowrap">{it.label}</span>
              {it.count != null && <span className={cn('relative font-mono text-[11px]', on ? 'text-canvas/70' : 'text-muted')}>{it.count}</span>}
              {it.badge > 0 && <span className="relative inline-grid min-w-[18px] place-items-center rounded-full bg-accent px-1 font-mono text-[10.5px] leading-[18px] text-on-accent">{it.badge}</span>}
            </button>
          );
        })}
        {after}
      </div>
      {/* edge fades + arrows: only where there is more to see */}
      {[['left', -1], ['right', 1]].map(([side, dir]) => (
        <div key={side} aria-hidden={!edges[side]}
          className={cn('pointer-events-none absolute inset-y-0 flex w-14 items-center transition-opacity duration-300', side === 'left' ? 'left-0 justify-start bg-gradient-to-r' : 'right-0 justify-end bg-gradient-to-l', 'from-canvas via-canvas/85 to-transparent', edges[side] ? 'opacity-100' : 'opacity-0')}>
          <button type="button" tabIndex={-1} onClick={() => nudge(dir)}
            className={cn('grid size-8 place-items-center rounded-full border border-line bg-surface text-ink shadow-card', edges[side] ? 'pointer-events-auto' : 'pointer-events-none')}>
            <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d={dir < 0 ? 'M7.5 2.5L4 6l3.5 3.5' : 'M4.5 2.5L8 6l-3.5 3.5'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      ))}
    </div>
  );
}
