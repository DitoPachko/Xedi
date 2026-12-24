import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { PLANS, lastDays, planOf } from '../../lib/plans';
import { cn, fmtDay } from '../../lib/util';
import { Card, Spinner } from './ui';
import { IS_APP } from '../../lib/native';

const DAYS = 30;
const KINDS = ['view', 'phone', 'whatsapp', 'instagram', 'email', 'request'];
const ease = [0.16, 1, 0.3, 1];

/**
 * Pro statistics: 30-day totals per kind as tiles; the chosen kind as daily bars.
 * One series at a time, so no legend; hover (or tap) a day for its number.
 * On Free: a short note and a link to the plans.
 */
export default function Stats({ backend, profile, works = 0 }) {
  const { t } = useI18n();
  const plan = planOf(profile);
  const open = !!PLANS[plan.id]?.stats;
  const days = useMemo(() => lastDays(DAYS), []);
  const [rows, setRows] = useState(null);
  const [kind, setKind] = useState('view');

  useEffect(() => {
    if (!open || !backend?.getStats) return undefined;
    let live = true;
    backend.getStats(days[0]).then(r => live && setRows(r)).catch(() => live && setRows([]));
    return () => { live = false; };
  }, [open, backend, days]);

  // All-time numbers on top of the card, on every plan.
  const totals = (
    <dl className="grid grid-cols-3 gap-3 border-b border-line pb-5">
      {[[profile.views ?? 0, 'studio.stat.views'], [profile.phone_reveals ?? 0, 'studio.stat.phone'], [works, 'studio.stat.works']].map(([n, key]) => (
        <div key={key} className="flex min-w-0 flex-col justify-between gap-2">
          <dt className="meta leading-snug">{t(key)}</dt>
          <dd className="text-[clamp(1.7rem,1.3rem+1.6vw,2.4rem)] font-medium leading-none tracking-[-0.04em]">{n}</dd>
        </div>
      ))}
    </dl>
  );

  if (!open) {
    return (
      <Card>
        <p className="meta mb-4">{t('stats.title')}</p>
        {totals}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          {!IS_APP && <p className="max-w-[60ch] text-[13.5px] text-muted">{t('stats.locked')}</p>}
          <a href="/pricing" className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] text-canvas shadow-btn transition-transform active:scale-[0.97]">
            {t('studio.plan.see')} <span aria-hidden>→</span>
          </a>
        </div>
      </Card>
    );
  }

  const byKind = Object.fromEntries(KINDS.map(k => [k, Object.fromEntries(days.map(d => [d, 0]))]));
  for (const r of rows ?? []) if (byKind[r.kind] && r.day in byKind[r.kind]) byKind[r.kind][r.day] += r.n;
  const total = k => Object.values(byKind[k]).reduce((a, b) => a + b, 0);

  return (
    <Card>
      <p className="meta mb-4">{t('stats.title')}</p>
      {totals}
      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13.5px] font-medium">{t('stats.last')}</p>
      </div>

      <div role="tablist" aria-label={t('stats.title')} className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {KINDS.map(k => {
          const on = k === kind;
          return (
            <button key={k} type="button" role="tab" aria-selected={on} onClick={() => setKind(k)}
              className={cn('rounded-xl border px-3 py-2.5 text-left transition-colors', on ? 'border-ink bg-surface-2/60' : 'border-line hover:border-line-2')}>
              <span className="block truncate text-[12px] text-muted">{t(`stats.k.${k}`)}</span>
              <span className="mt-1 block font-mono text-[22px] leading-none tracking-[-0.03em]">{rows ? total(k) : '–'}</span>
            </button>
          );
        })}
      </div>

      {PLANS[plan.id].stats !== 'full' ? (
        <a href="/pricing" className="mt-5 inline-flex text-[13px] text-muted underline decoration-line underline-offset-4 hover:text-ink">{t('stats.basicMore')} →</a>
      ) : rows ? <Bars days={days} values={days.map(d => byKind[kind][d])} label={t(`stats.k.${kind}`)} key={kind} /> : (
        <div className="grid h-[180px] place-items-center text-muted"><Spinner className="size-5" /></div>
      )}
    </Card>
  );
}

/** Daily bars with a light grid, three date labels and a tooltip on the hovered day. */
function Bars({ days, values, label }) {
  const { lang } = useI18n();
  const [hover, setHover] = useState(null);
  const max = Math.max(...values);
  const top = max <= 4 ? 4 : Math.ceil(max / 4) * 4;          // a round top so the grid reads well
  const H = 180;
  const day = d => fmtDay(d, lang).replace(/ \d{4}$/, '');          // "21 December"

  return (
    <figure className="mt-6">
      <div className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-3">
        {/* y axis: 0, half, top */}
        <div className="relative w-6 text-right font-mono text-[10.5px] text-muted" style={{ height: H }} aria-hidden>
          {[top, top / 2, 0].map((v, i) => (
            <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / 2) * 100}%` }}>{v}</span>
          ))}
        </div>
        <div className="relative" style={{ height: H }} onPointerLeave={() => setHover(null)}>
          {[0, 0.5, 1].map(f => <span key={f} className="absolute inset-x-0 border-t border-line" style={{ top: `${f * 100}%` }} aria-hidden />)}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {values.map((v, i) => (
              <button
                key={days[i]} data-bar
                type="button"
                onPointerEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => setHover(i)}
                aria-label={`${day(days[i])}: ${v}`}
                className="group relative flex h-full flex-1 items-end outline-none"
              >
                <motion.span
                  initial={{ height: 0 }}
                  animate={{ height: v ? `${Math.max((v / top) * 100, 2)}%` : 0 }}
                  transition={{ duration: 0.6, delay: i * 0.012, ease }}
                  className={cn('block w-full rounded-t-[4px]', hover === i ? 'bg-accent' : 'bg-ink')}
                />
              </button>
            ))}
          </div>
          <AnimatePresence>
            {hover != null && (
              <motion.div
                key="tip"
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] shadow-lift"
                style={{ left: `${((hover + 0.5) / values.length) * 100}%` }}
              >
                <span className="text-muted">{day(days[hover])}</span>
                <span className="ml-2 font-mono font-medium">{values[hover]}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="ml-9 mt-2 flex justify-between font-mono text-[10.5px] text-muted" aria-hidden>
        <span>{day(days[0])}</span><span>{day(days[Math.floor(days.length / 2)])}</span><span>{day(days[days.length - 1])}</span>
      </div>
      {/* the same numbers as a table, for screen readers */}
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{days.map((d, i) => <tr key={d}><th scope="row">{day(d)}</th><td>{values[i]}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
