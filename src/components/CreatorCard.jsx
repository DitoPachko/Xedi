import { useI18n } from '../lib/i18n';
import { profileHref } from '../lib/router';
import { initials } from '../lib/util';
import HoloCard from './motion/HoloCard';
import Status from './Status';
import ShortlistButton from './ShortlistButton';
import { roleLabel } from '../lib/role';
import PlanBadge from './PlanBadge';

/** Directory card: holo tilt + sheen, greyscale → colour cover reveal. */
export default function CreatorCard({ creator: c }) {
  const { t, L } = useI18n();
  const cover = c.fromDb ? c.cover : c.works[0];
  return (
    <HoloCard as="a" href={profileHref(c.slug)} className="block rounded-[14px] border border-line bg-surface p-2.5 shadow-card transition-shadow duration-500 hover:shadow-lift">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[9px] bg-surface-2">
        <img src={cover.thumb} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover grayscale" />
        <img src={cover.thumb} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-[1.03] object-cover opacity-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover/holo:scale-100 group-hover/holo:opacity-100" />
        <span className="absolute left-3 top-3 grid size-9 place-items-center overflow-hidden rounded-full bg-surface text-[12px] font-medium shadow-card">
          {c.avatar ? <img src={c.avatar} alt="" className="size-full object-cover" /> : initials(L(c.name))}
        </span>
        <ShortlistButton creator={c} compact className="absolute right-3 top-3" />
      </div>
      <div className="px-1.5 pb-1.5 pt-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="flex flex-wrap items-center gap-2 font-display text-[16px] leading-tight">{L(c.name)}<PlanBadge plan={c.plan} /></h3>
          <span className="text-muted transition-[color,transform] duration-300 group-hover/holo:translate-x-0.5 group-hover/holo:text-accent" aria-hidden>→</span>
        </div>
        <p className="mt-1 text-[12px] text-muted">{roleLabel(t, c)} · {t(`city.${c.city}`)}</p>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <Status available={c.available} />
          <span className="meta">{t('creators.works', { n: c.works.length })}</span>
        </div>
      </div>
    </HoloCard>
  );
}
