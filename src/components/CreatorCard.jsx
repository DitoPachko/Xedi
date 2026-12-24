import { flyFrom } from '../lib/flight';
import { useI18n } from '../lib/i18n';
import { profileHref } from '../lib/router';
import { glow, initials } from '../lib/util';
import HoloCard from './motion/HoloCard';
import Status from './Status';
import ShortlistButton from './ShortlistButton';
import { roleLabel } from '../lib/role';
import PlanBadge, { VerifiedMark } from './PlanBadge';

/** Directory card: the photographer's own picture, in colour (a slight zoom on hover), or their initials on their palette. */
export default function CreatorCard({ creator: c }) {
  const { t, L } = useI18n();
  const tone = (c.cover ?? c.works[0])?.tone ?? '#8a7f74';
  return (
    <HoloCard as="a" href={profileHref(c.slug)} onClick={e => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) flyFrom(e.currentTarget.querySelector('[data-flight-source]')); }} className="block rounded-[14px] border border-line bg-surface p-2.5 shadow-card transition-shadow duration-500 hover:shadow-lift">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[9px] bg-surface-2">
        {c.avatar ? (
          <img src={c.avatar} alt={`${L(c.name)}, ${roleLabel(t, c)}`} loading="lazy" decoding="async" data-flight-source className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover/holo:scale-[1.04]" />
        ) : (
          <span className="absolute inset-0 grid place-items-center" style={{ background: `radial-gradient(80% 70% at 50% 40%, ${glow(tone, 0.32)}, transparent 75%)` }}>
            <span className="font-display text-[clamp(2.6rem,2rem+2vw,3.6rem)] font-medium tracking-[-0.04em] text-ink/80 transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover/holo:scale-105">{initials(L(c.name))}</span>
          </span>
        )}
        <ShortlistButton creator={c} compact className="absolute right-3 top-3" />
      </div>
      <div className="px-1.5 pb-1.5 pt-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="flex flex-wrap items-center gap-2 font-display text-[16px] leading-tight">{L(c.name)}<VerifiedMark on={c.verified} className="-ml-1 size-4" /><PlanBadge plan={c.plan} /></h3>
          <span className="text-muted transition-[color,transform] duration-300 group-hover/holo:translate-x-0.5 group-hover/holo:text-accent" aria-hidden>→</span>
        </div>
        <p className="mt-1 text-[12px] text-muted">{roleLabel(t, c)} · {t(`city.${c.city}`)}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
          {c.rating && (
            <span className="inline-flex items-center gap-1" aria-label={t('card.ratingAria', { avg: c.rating.avg, n: c.rating.n })}>
              <svg viewBox="0 0 12 12" className="size-3 text-[#e0a92e]" aria-hidden><path fill="currentColor" d="M6 .8l1.6 3.3 3.6.5-2.6 2.5.6 3.6L6 9l-3.2 1.7.6-3.6L.8 4.6l3.6-.5z" /></svg>
              <span className="font-medium">{c.rating.avg.toFixed(1)}</span>
              <span className="text-muted">({c.rating.n})</span>
            </span>
          )}
          {c.response > 0 && <span className="text-muted">{t('card.replies', { n: c.response })}</span>}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <Status available={c.available} />
          <span className="meta">{t('creators.works', { n: c.works.length })}</span>
        </div>
      </div>
    </HoloCard>
  );
}
