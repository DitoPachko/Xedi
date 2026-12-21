import { useI18n } from '../lib/i18n';
import { PLANS } from '../lib/plans';
import { cn } from '../lib/util';

/** The small "Max" mark next to a photographer's name. Nothing for other plans. */
export default function PlanBadge({ plan, className }) {
  const { t } = useI18n();
  if (!PLANS[plan]?.badge) return null;
  return (
    <span
      title={t('badge.max')}
      className={cn('inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-2 py-[3px] align-middle font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-canvas', className)}
    >
      <svg viewBox="0 0 10 10" className="size-2 text-accent" aria-hidden><path d="M5 0l1.3 3.7L10 5 6.3 6.3 5 10 3.7 6.3 0 5l3.7-1.3z" fill="currentColor" /></svg>
      {t('plan.max')}
    </span>
  );
}
