import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useCatalog } from '../data/store';
import CreatorCard from '../components/CreatorCard';
import { SectionHead } from '../components/Reveal';
import { todayIso } from '../components/Calendar';
import { cn } from '../lib/util';

const ease = [0.16, 1, 0.3, 1];

export default function Creators() {
  const { t, L, lang } = useI18n();
  const { creators: CREATORS } = useCatalog();
  const [date, setDate] = useState('');
  // Max photographers first, then verified, then by name.
  const sorted = [...CREATORS].sort((a, b) =>
    (a.plan === 'max' ? 0 : 1) - (b.plan === 'max' ? 0 : 1) || (b.verified ? 1 : 0) - (a.verified ? 1 : 0) || L(a.name).localeCompare(L(b.name), lang));
  const shown = date ? sorted.filter(c => c.available !== false && !(c.busy ?? []).includes(date)) : sorted;

  return (
    <section id="creators" className="relative py-24 md:py-36">
      <SectionHead index="04" title={t('creators.title')} sub={t('creators.sub')} />
      {sorted.length > 0 && <div className="container-x -mt-4 mb-8 flex flex-wrap items-center gap-3 md:-mt-8">
        <label className={cn('group inline-flex h-11 items-center gap-3 rounded-full border bg-surface pl-4 pr-2 text-[14px] shadow-card transition-colors', date ? 'border-ink' : 'border-line hover:border-line-2')}>
          <svg viewBox="0 0 16 16" className="size-4 text-muted" aria-hidden><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
          <span className="text-muted">{t('cal.filter')}</span>
          <input type="date" min={todayIso()} value={date} onChange={e => setDate(e.target.value)} aria-label={t('cal.filter')}
            className="h-8 rounded-full bg-transparent px-1 font-mono text-[13px] text-ink outline-none [color-scheme:light] dark:[color-scheme:dark]" />
        </label>
        <AnimatePresence>
          {date && (
            <motion.p initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3 text-[13.5px] text-muted">
              <span>{t('cal.filterCount', { n: shown.length })}</span>
              <button type="button" onClick={() => setDate('')} className="rounded-full px-3 py-1.5 text-ink hover:bg-surface-2">{t('cal.filterClear')}</button>
            </motion.p>
          )}
        </AnimatePresence>
      </div>}
      <motion.ul
        className="container-x grid grid-cols-1 gap-4 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-10% 0px' }}
        transition={{ staggerChildren: 0.06 }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map(c => (
            <motion.li
              key={c.slug}
              layout
              variants={{ hidden: { opacity: 0, y: 30 }, show: { opacity: 1, y: 0 } }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.25 } }}
              transition={{ duration: 0.8, ease, layout: { type: 'spring', stiffness: 260, damping: 30 } }}
            >
              <CreatorCard creator={c} />
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
      {shown.length === 0 && (date
        ? <p className="container-x py-12 text-center text-muted">{t('cal.filterNone')}</p>
        : (
          <div className="container-x">
            <div className="grid justify-items-center gap-4 rounded-[22px] border border-dashed border-line-2 px-6 py-16 text-center">
              <p className="max-w-[28ch] text-[clamp(1.3rem,1.1rem+0.8vw,1.8rem)] font-medium leading-snug tracking-[-0.02em]">{t('creators.emptyTitle')}</p>
              <p className="max-w-[46ch] text-[14.5px] text-muted">{t('creators.emptySub')}</p>
              <a href="#signup" className="mt-2 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-[14px] text-canvas">{t('nav.join')} <span aria-hidden>→</span></a>
            </div>
          </div>
        ))}
    </section>
  );
}
