import { motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { PLANS } from '../../lib/plans';

/** For a photographer on the free plan: one line with what it has (little), and the button to a paid plan. */
export default function FreePlanBox() {
  const { t } = useI18n();
  const has = [t('pricing.f.works', { n: PLANS.free.works }), t('pricing.f.albums', { n: PLANS.free.albums }), t('pricing.f.packages', { n: PLANS.free.packages })];
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="w-full min-w-0 max-w-[34rem] rounded-[16px] border border-line bg-surface p-2.5 text-[12.5px] leading-tight shadow-card">
      {/* One line: the plan, then the little it has. */}
      <p className="flex min-w-0 items-center gap-2 whitespace-nowrap">
        <span className="shrink-0 rounded-full border border-line bg-surface-2 px-2 py-[3px] text-[11px] font-medium leading-none text-ink">{t('pricing.freePack')}</span>
        <span className="truncate text-muted">{has.join(' · ')}</span>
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
