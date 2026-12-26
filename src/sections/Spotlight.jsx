import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useCatalog } from '../data/store';
import { getBackend } from '../lib/backend';
import { fmtDay } from '../lib/util';
import SpecularButton from '../components/motion/SpecularButton';
import { SectionHead } from '../components/Reveal';
import { profileHref } from '../lib/router';
import { VerifiedMark } from '../components/PlanBadge';
import { Stars } from '../components/profile/Reviews';
import { roleLabel } from '../lib/role';

const GOLD = 'text-[#E5A823]';

/**
 * Photographer of the month: the one with the most approved client reviews in the last
 * 30 days (see the catalog). A small card: round photo, name, stars, and a few reviews.
 */
export default function Spotlight() {
  const { t, L, lang } = useI18n();
  const { monthly: c } = useCatalog();
  const [reviews, setReviews] = useState([]);
  useEffect(() => {
    if (!c?.id) return undefined;
    let live = true;
    getBackend().then(b => b.listReviews(c.id)).then(list => live && setReviews((list ?? []).slice(0, 3))).catch(() => {});
    return () => { live = false; };
  }, [c?.id]);
  if (!c?.rating?.n) return null;

  const name = L(c.name);
  const initials = name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <section className="relative pt-8">
      <SectionHead index="04" title={t('spot.title')} sub={t(c.rating.month ? 'spot.sub' : 'spot.subAll')} />
      <div className="container-x">
        <motion.article
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-[minmax(0,1fr)] gap-5 rounded-[18px] border border-line bg-surface p-5 shadow-card md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] md:gap-8 md:p-7">
          {/* who: a round photo with a gold ring, the name, the stars */}
          <div className="flex min-w-0 items-center gap-4 md:gap-5">
            <a href={profileHref(c.slug)} className="relative shrink-0" aria-label={name}>
              <span className="block size-20 overflow-hidden rounded-full bg-surface-2 ring-2 ring-[#E5A823] ring-offset-2 ring-offset-surface md:size-24">
                {c.avatar
                  ? <img src={c.avatar} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  : <span className="grid h-full w-full place-items-center text-[22px] font-medium">{initials}</span>}
              </span>
              <span className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full bg-[#E5A823] text-[#1a1406] shadow-card" aria-hidden>
                <svg viewBox="0 0 20 20" className="size-4" fill="currentColor"><path d="M10 1.8l2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7.9-5.6-4-3.9 5.6-.8z" /></svg>
              </span>
            </a>
            <div className="min-w-0">
              <p className="meta truncate">{[roleLabel(t, c), t(`city.${c.city}`)].filter(Boolean).join(' · ')}</p>
              <h3 className="mt-1 truncate text-[clamp(1.35rem,1.1rem+1vw,1.9rem)] font-medium leading-tight tracking-[-0.03em]">
                <a href={profileHref(c.slug)}>{name}</a><VerifiedMark on={c.verified} className="ml-1.5 inline-grid size-[0.6em] -translate-y-[0.08em]" />
              </h3>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]" aria-label={t('card.ratingAria', { avg: c.rating.avg, n: c.rating.n })}>
                <Stars value={c.rating.avg} className="size-4" tone={GOLD} />
                <span className="font-medium">{c.rating.avg.toFixed(1)}</span>
                <span className="text-muted">· {t('spot.reviews', { n: c.rating.n })}</span>
              </p>
              <SpecularButton as="a" href={profileHref(c.slug)} size="sm" className="mt-3">{t('spot.profile')} →</SpecularButton>
            </div>
          </div>

          {/* what clients say: up to three of the latest reviews */}
          {reviews.length > 0 && (
            <ul className="grid min-w-0 content-start gap-2.5">
              {reviews.map(r => (
                <li key={r.id} className="min-w-0 rounded-[14px] border border-line bg-surface-2/50 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <Stars value={r.rating} className="size-3.5" tone={GOLD} />
                    <span className="min-w-0 truncate text-[12px] text-muted">{r.name} · {fmtDay(r.created_at.slice(0, 10), lang)}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-ink/85">{r.body || t('spot.noText')}</p>
                </li>
              ))}
            </ul>
          )}
        </motion.article>
      </div>
    </section>
  );
}
