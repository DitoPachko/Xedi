import { hasCalendar, rankOf } from '../lib/plans';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useCatalog } from '../data/store';
import CreatorCard from '../components/CreatorCard';
import { SectionHead } from '../components/Reveal';
import { MONTHS, todayIso } from '../components/Calendar';
import { cn } from '../lib/util';
import { CATEGORIES } from '../data/catalog';

// A photographer's genre: the one they chose, or any genre among their photos.
const inGenre = (c, cat) => c.role === cat || (c.works ?? []).some(w => (w.categories ?? []).includes(cat));

const ease = [0.16, 1, 0.3, 1];

export default function Creators() {
  const { t, L, lang } = useI18n();
  const { user, profile } = useAuth();
  const { creators: CREATORS } = useCatalog();
  const [date, setDate] = useState('');
  const [type, setType] = useState('');
  // Higher plans first (Max, Pro, Standard, Free), then verified, then by name.
  const sorted = [...CREATORS].sort((a, b) =>
    rankOf(b.plan) - rankOf(a.plan) || (b.verified ? 1 : 0) - (a.verified ? 1 : 0) || L(a.name).localeCompare(L(b.name), lang));
  // A date only finds photographers who keep a calendar (Standard and up).
  const byType = type ? sorted.filter(c => inGenre(c, type)) : sorted;
  const shown = date ? byType.filter(c => c.available !== false && hasCalendar(c) && !(c.busy ?? []).includes(date)) : byType;
  const types = CATEGORIES.map(k => [k, sorted.filter(c => inGenre(c, k)).length]);

  return (
    <section id="creators" className="relative py-20 md:py-16">
      <SectionHead index="03" title={t('creators.title')} sub={t('creators.sub')} />
      {sorted.length > 0 && <div className="container-x -mt-4 mb-7 flex flex-wrap items-center gap-1.5 sm:gap-2 md:-mt-8">
        {/* A plain button that reads "pick a date" (or the chosen date); the browser's own date picker opens on tap. */}
        <label className={cn('group relative inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border pl-2.5 text-[12px] sm:pl-3 transition-colors sm:text-[13px]', date ? 'border-ink bg-ink text-canvas pr-1' : 'border-line pr-2.5 text-ink/80 sm:pr-3 hover:border-ink/40 hover:text-ink')}>
          <svg viewBox="0 0 16 16" className="hidden size-3.5 opacity-60 sm:block" aria-hidden><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
          <span>{date ? t('cal.freeOn', { date: niceDay(date, lang) }) : t('cal.pick')}</span>
          <input type="date" min={todayIso()} value={date} onChange={e => setDate(e.target.value)} aria-label={t('cal.pick')}
            onClick={e => { try { e.currentTarget.showPicker?.(); } catch { /* older browsers open it themselves */ } }}
            className="absolute inset-0 size-full cursor-pointer opacity-0 [color-scheme:light] dark:[color-scheme:dark]" />
          {date && (
            <button type="button" onClick={e => { e.preventDefault(); setDate(''); }} aria-label={t('cal.filterClear')}
              className="relative z-10 grid size-7 place-items-center rounded-full text-canvas/70 transition-colors hover:bg-canvas/15 hover:text-canvas">
              <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
            </button>
          )}
        </label>
        {/* Photographer type: same look as the date button; the phone's own list opens on tap. */}
        <label className={cn('group relative inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border pl-2.5 text-[12px] sm:pl-3 transition-colors sm:text-[13px]', type ? 'border-ink bg-ink text-canvas pr-1' : 'border-line pr-2.5 text-ink/80 sm:pr-3 hover:border-ink/40 hover:text-ink')}>
          <svg viewBox="0 0 16 16" className="hidden size-3.5 opacity-60 sm:block" aria-hidden><rect x="1.5" y="4" width="13" height="9.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M5.5 4l1-2h3l1 2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /><circle cx="8" cy="8.75" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>
          <span>{type ? t(`cat.${type}`) : t('creators.type')}</span>
          {!type && <svg viewBox="0 0 10 10" className="size-2.5 opacity-60" aria-hidden><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          <select value={type} onChange={e => setType(e.target.value)} aria-label={t('creators.type')}
            className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0">
            <option value="">{t('creators.typeAll')}</option>
            {types.map(([k, n]) => <option key={k} value={k} disabled={!n}>{t(`cat.${k}`)} ({n})</option>)}
          </select>
          {type && (
            <button type="button" onClick={e => { e.preventDefault(); setType(''); }} aria-label={t('creators.typeClear')}
              className="relative z-10 grid size-7 place-items-center rounded-full text-canvas/70 transition-colors hover:bg-canvas/15 hover:text-canvas">
              <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
            </button>
          )}
        </label>
        <AnimatePresence>
          {(date || type) && (
            <motion.p initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3 pl-1 text-[12.5px] text-muted">
              <span>{date ? t('cal.filterCount', { n: shown.length }) : t('creators.typeCount', { n: shown.length })}</span>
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
      {shown.length === 0 && (date || type
        ? <p className="container-x py-12 text-center text-muted">{t(date ? 'cal.filterNone' : 'creators.typeNone')}</p>
        : (
          <div className="container-x">
            <div className="grid justify-items-center gap-4 rounded-[22px] border border-dashed border-line-2 px-6 py-16 text-center">
              <p className="max-w-[28ch] text-[clamp(1.3rem,1.1rem+0.8vw,1.8rem)] font-medium leading-snug tracking-[-0.02em]">{t('creators.emptyTitle')}</p>
              <p className="max-w-[46ch] text-[14.5px] text-muted">{t('creators.emptySub')}</p>
              {!user && <a href="/signup" className="mt-2 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-[14px] text-canvas">{t('nav.join')} <span aria-hidden>→</span></a>}
            </div>
          </div>
        ))}
    </section>
  );
}

/** 2026-06-12 → "12 ივნისი" (the year only when it isn't this year). */
function niceDay(iso, lang) {
  const [y, m, d] = iso.split('-').map(Number);
  const month = (MONTHS[lang] ?? MONTHS.en)[m - 1];
  const sameYear = y === new Date().getFullYear();
  return lang === 'en' ? `${month} ${d}${sameYear ? '' : `, ${y}`}` : `${d} ${month}${sameYear ? '' : ` ${y}`}`;
}
