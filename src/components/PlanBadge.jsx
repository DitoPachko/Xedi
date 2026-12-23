import { useI18n } from '../lib/i18n';
import { PLANS } from '../lib/plans';
import { cn } from '../lib/util';

/** The small "Pro" / "Max" mark next to a photographer's name. Nothing for other plans. */
export default function PlanBadge({ plan, className }) {
  const { t } = useI18n();
  if (!PLANS[plan]?.badge) return null;
  return (
    <span
      title={t(plan === 'max' ? 'badge.max' : 'badge.pro')}
      className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-[3px] align-middle font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em]',
        plan === 'max' ? 'bg-ink text-canvas' : 'border border-line text-ink', className)}
    >
      {plan === 'max' && <svg viewBox="0 0 10 10" className="size-2 text-accent" aria-hidden><path d="M5 0l1.3 3.7L10 5 6.3 6.3 5 10 3.7 6.3 0 5l3.7-1.3z" fill="currentColor" /></svg>}
      {t(plan === 'max' ? 'plan.max' : 'plan.pro')}
    </span>
  );
}

/** The ✓ an admin gives after checking a photographer is who they say they are. */
export function VerifiedMark({ on, className }) {
  const { t } = useI18n();
  if (!on) return null;
  return (
    <span title={t('badge.verified')} className={cn('inline-grid shrink-0 place-items-center align-middle text-[#2f6fdb]', className ?? 'size-[1em]')}>
      <svg viewBox="0 0 24 24" className="size-full" role="img" aria-label={t('badge.verified')}>
        <path fill="currentColor" d="M12 1.5l2.4 1.8 3-.2 1 2.8 2.6 1.6-.7 2.9 1.2 2.7-2.2 2 .1 3-2.9.9-1.5 2.6-2.9-.6L12 22.5l-2.4-1.8-3 .2-1-2.8-2.6-1.6.7-2.9-1.2-2.7 2.2-2-.1-3 2.9-.9L7 2.4l2.9.6z" />
        <path d="M7.8 12.3l2.8 2.8 5.6-5.8" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
