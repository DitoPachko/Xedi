import { motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { PLANS } from '../../lib/plans';
import { CheckIcon } from '../Icons';

/** For a photographer on the free plan: a plain, dull "package" with what it has (little) and what it lacks. */
export default function FreePlanBox() {
  const { t } = useI18n();
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="w-fit max-w-full rounded-[16px] border border-dashed border-[#9C9385]/50 bg-[color-mix(in_oklab,#9C9385_13%,var(--surface))] px-3 py-2.5 text-[12.5px] leading-tight">
      <span className="inline-block rounded-full bg-[#8C8478] px-2.5 py-1 text-[11.5px] font-medium leading-none text-white">{t('pricing.freePack')}</span>
      <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        {[t('pricing.f.works', { n: PLANS.free.works }), t('pricing.f.albums', { n: PLANS.free.albums }), t('pricing.f.packages', { n: PLANS.free.packages })].map(x => (
          <span key={x} className="inline-flex items-center gap-1.5 text-ink"><CheckIcon className="size-2.5 text-muted" />{x}</span>
        ))}
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-dashed border-[#9C9385]/45 pt-2 text-muted">
        {['pricing.f.calendar', 'pricing.f.counts', 'pricing.freeStats'].map(k => (
          <span key={k} className="inline-flex items-center gap-1.5"><svg aria-hidden viewBox="0 0 10 10" className="size-2.5 shrink-0 text-danger/70"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg><span className="line-through decoration-muted/50">{t(k)}</span></span>
        ))}
        <span className="inline-flex items-center gap-1.5 text-ink/80">
          <svg aria-hidden viewBox="0 0 10 10" className="size-2.5 shrink-0 text-danger/70"><path d="M5 1.5v7M2 5.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {t('pricing.freeLast')}
        </span>
      </p>
      <a href="/pricing" className="mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink underline-offset-4 hover:underline">{t('studio.plan.compare')} <span aria-hidden>→</span></a>
    </motion.div>
  );
}
