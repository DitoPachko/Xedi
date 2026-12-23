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
      className="w-fit max-w-full rounded-[16px] border border-line bg-[color-mix(in_oklab,#9C9385_10%,var(--surface))] px-3 py-2 text-[12px] leading-tight shadow-card">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="rounded-full bg-[#8C8478] px-2 py-[3px] text-[11px] font-medium leading-none text-white">{t('pricing.freePack')}</span>
        <a href="/pricing" className="ml-auto inline-flex items-center gap-1 text-[11.5px] font-medium text-ink/80 hover:text-ink">{t('studio.plan.compare')} <span aria-hidden>→</span></a>
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        {has.map(x => <span key={x} className="inline-flex items-center gap-1 text-ink"><CheckIcon className="size-2.5 text-muted" />{x}</span>)}
        {lacks.map(k => <span key={k} className="inline-flex items-center gap-1 text-muted"><Cross /><span className="line-through decoration-muted/50">{t(k)}</span></span>)}
        <span className="inline-flex items-center gap-1 text-ink/80">
          <svg aria-hidden viewBox="0 0 10 10" className="size-2 shrink-0 text-danger/75"><path d="M5 1.5v7M2 5.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {t('pricing.freeLast')}
        </span>
      </p>
    </motion.div>
  );
}
