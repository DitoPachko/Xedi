import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/util';

const pad2 = n => String(n).padStart(2, '0');
export const isoDay = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
export const todayIso = () => {
  const d = new Date();
  return isoDay(d.getFullYear(), d.getMonth(), d.getDate());
};

export const MONTHS = {
  ka: ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const WEEK = { ka: ['ორ', 'სა', 'ოთ', 'ხუ', 'პა', 'შა', 'კვ'], en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] };
const MAX_AHEAD = 18;                                            // months a photographer can plan ahead

/**
 * Month calendar, Monday first. Past days are faded and can't be picked.
 * `busy` is a Set of YYYY-MM-DD; `onPick(day)` is called for a future day
 * (to toggle it in the Studio, or to start a request on the profile).
 */
export default function Calendar({ busy, onPick, months = 2, selected, labelFree, labelBusy, className }) {
  const { lang } = useI18n();
  const now = new Date();
  const [offset, setOffset] = useState(0);
  const [dir, setDir] = useState(1);
  const today = todayIso();
  const shown = useMemo(() => Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + offset + i, 1);
    return [d.getFullYear(), d.getMonth()];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [offset, months]);

  const go = step => { setDir(step); setOffset(o => Math.min(MAX_AHEAD - months, Math.max(0, o + step))); };
  const names = MONTHS[lang] ?? MONTHS.en;

  return (
    <div className={cn('select-none', className)}>
      <div className="mb-3 flex items-center justify-between">
        <Arrow dir={-1} disabled={offset === 0} onClick={() => go(-1)} label={lang === 'ka' ? 'წინა თვე' : 'Previous month'} />
        <p className="text-[14px] font-medium" aria-live="polite">
          {shown.map(([y, m]) => `${names[m]} ${y}`).join(' · ')}
        </p>
        <Arrow dir={1} disabled={offset >= MAX_AHEAD - months} onClick={() => go(1)} label={lang === 'ka' ? 'შემდეგი თვე' : 'Next month'} />
      </div>
      <div className="relative overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={offset}
            custom={dir}
            variants={{ enter: d => ({ x: `${d * 30}%`, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: d => ({ x: `${d * -30}%`, opacity: 0 }) }}
            initial="enter" animate="center" exit="exit"
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className={cn('grid gap-6', months > 1 && 'sm:grid-cols-2')}
          >
            {shown.map(([y, m]) => (
              <Month key={`${y}-${m}`} y={y} m={m} lang={lang} today={today} busy={busy} selected={selected} onPick={onPick} labelFree={labelFree} labelBusy={labelBusy} />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function Month({ y, m, lang, today, busy, selected, onPick, labelFree, labelBusy }) {
  const first = (new Date(y, m, 1).getDay() + 6) % 7;            // Monday = 0
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 pb-1">
        {(WEEK[lang] ?? WEEK.en).map(w => <span key={w} className="text-center font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted">{w}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-y-1" role="grid">
        {cells.map((d, i) => {
          if (!d) return <span key={`x${i}`} />;
          const day = isoDay(y, m, d);
          const past = day < today;
          const isBusy = busy.has(day);
          const isSel = selected === day;
          return (
            <button
              key={day}
              type="button"
              role="gridcell"
              disabled={past || !onPick}
              data-day={day}
              data-busy={isBusy || undefined}
              aria-pressed={onPick ? isBusy : undefined}
              aria-label={`${d} ${(MONTHS[lang] ?? MONTHS.en)[m]}, ${isBusy ? labelBusy : labelFree}`}
              onClick={() => onPick?.(day)}
              className={cn(
                'relative mx-auto grid size-9 place-items-center rounded-full text-[13px] sm:size-10 tabular-nums transition-[background-color,color,transform] duration-200',
                past && 'text-muted/40',
                !past && !isBusy && 'text-ink',
                !past && isBusy && 'bg-ink/[0.07] text-muted line-through decoration-accent decoration-[1.5px]',
                !past && onPick && 'hover:scale-[1.08] hover:bg-ink/10 active:scale-95',
                !onPick && 'cursor-default',
                day === today && 'font-semibold ring-1 ring-line-2',
                isSel && 'bg-ink text-canvas no-underline',
              )}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Arrow({ dir, onClick, disabled, label }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label}
      className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-surface-2 disabled:pointer-events-none disabled:opacity-25">
      <svg viewBox="0 0 16 16" className={cn('size-3.5', dir < 0 && 'rotate-180')} aria-hidden><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}

/** Legend: a plain day is free, a crossed one is booked. */
export function CalendarLegend({ free, busy }) {
  return (
    <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-muted">
      <span className="inline-flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full ring-1 ring-line-2 text-[10px] text-ink">7</span>{free}</span>
      <span className="inline-flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full bg-ink/[0.07] text-[10px] line-through decoration-accent">7</span>{busy}</span>
    </p>
  );
}
