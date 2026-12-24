import { motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { PLANS } from '../../lib/plans';
import { CheckIcon } from '../Icons';

const Cross = () => (
  <svg aria-hidden viewBox="0 0 10 10" className="size-2 shrink-0 text-danger/75"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
);

/** For a photographer on the free plan: a small, plain card with what it has (little) and what it lacks. */
export default function FreePlanBox() {
  const { t } = useI18n();
  const has = [t('pricing.f.works', { n: PLANS.free.works }), t('pricing.f.albums', { n: PLANS.free.albums }), t('pricing.f.packages', { n: PLANS.free.packages })];
  const lacks = ['pricing.f.calendar', 'pricing.f.counts', 'pricing.freeStats'];
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-[34rem] rounded-[16px] border border-line bg-surface px-3 py-2 text-[12px] leading-tight shadow-card">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="rounded-full border border-line bg-surface-2 px-2 py-[3px] text-[11px] font-medium leading-none text-ink">{t('pricing.freePack')}</span>
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        {has.map(x => <span key={x} className="inline-flex items-center gap-1 text-ink"><CheckIcon className="size-2.5 text-muted" />{x}</span>)}
        {lacks.map(k => <span key={k} className="inline-flex items-center gap-1 text-muted"><Cross /><span className="line-through decoration-muted/50">{t(k)}</span></span>)}
        <span className="inline-flex items-center gap-1 text-ink/80">
          <svg aria-hidden viewBox="0 0 10 10" className="size-2 shrink-0 text-danger/75"><path d="M5 1.5v7M2 5.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {t('pricing.freeLast')}
        </span>
      </p>
      {/* The way out of Free: the Pro card's blue, with a light that passes over it now and then. */}
      <a href="/pricing"
        className="buy-plan group relative mt-2.5 flex h-10 items-center justify-center gap-2 overflow-hidden rounded-full border border-[rgba(120,150,255,0.35)] bg-[linear-gradient(165deg,#2A55C0_0%,#14224F_100%)] px-5 text-[13.5px] font-medium text-white shadow-card transition-transform active:scale-[0.97]">
        <span aria-hidden className="buy-plan-shine pointer-events-none absolute inset-y-0 w-1/4 -skew-x-12 bg-white/25 blur-[6px]" />
        <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden><path d="M10 1.5l1.9 5.1 5.1 1.9-5.1 1.9L10 15.5l-1.9-5.1L3 8.5l5.1-1.9L10 1.5Zm6 11l.8 2.2 2.2.8-2.2.8L16 19.5l-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></svg>
        {t('studio.plan.buy')}
        <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
      </a>
    </motion.div>
  );
}
