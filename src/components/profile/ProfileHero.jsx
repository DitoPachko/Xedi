import { motion } from 'framer-motion';
import HeroWall from '../HeroWall';
import { useI18n } from '../../lib/i18n';
import { cn, glow, initials, money } from '../../lib/util';
import { ArrowLeftIcon } from '../Icons';
import { SplitHeading } from '../Reveal';
import { roleLabel } from '../../lib/role';
import ShortlistButton from '../ShortlistButton';
import { useCatalog } from '../../data/store';
import { copyText } from '../LinkCopy';
import { shareUrl } from '../../lib/shareCard';
import { PhoneIcon } from '../Icons';
import { useState } from 'react';
import PlanBadge, { VerifiedMark } from '../PlanBadge';

const ease = [0.16, 1, 0.3, 1];
const YEAR = 2026;

/**
 * Cover photograph with scroll parallax, then the identity block:
 * monogram, name, role · city, availability, bio and quick facts.
 * The cover's own tone lights the page behind it.
 */
export default function ProfileHero({ creator: c, onBack, backLabel }) {
  const { t, L, lang } = useI18n();
  const { works: feed, track } = useCatalog();
  // Background: the home page's moving wall, made of this photographer's first 2-3 albums, heavily blurred
  // (any other photos of theirs, then the site's, fill in when the albums are small).
  const photosOf = c.works.filter(w => w.kind === 'photo' && w.thumb);
  const fromAlbums = (c.albums ?? []).slice(0, 3).flatMap(a => photosOf.filter(w => w.albumId === a.id));
  const wall = [...new Set([...fromAlbums, ...photosOf, ...feed.filter(w => w.creator?.slug !== c.slug && w.thumb)])].slice(0, 24);
  const { phone = '' } = c.contacts ?? {};

  const facts = [
    [t('profile.works'), c.works.length],
    [t('profile.years'), t('profile.yearsN', { n: YEAR - c.since })],
    [t('profile.from'), t('spot.rate', { n: money(c.rate, lang) })],
    [t('profile.reply'), t('profile.replyN', { n: c.response })],
    [t('profile.langs'), c.languages.map(l => t(`lang.${l}`)).join(', ')],
  ];

  return (
    <header className="relative isolate">
      {/* cover: a still, tilted wall of photos, deeply blurred and faded to paper. Drawn once, never moves. */}
      <div aria-hidden className="relative h-[24svh] min-h-[200px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_40%,transparent_98%)] md:h-[38svh]">
        {/* the blur sits on the whole layer (one pass), not on each photo */}
        <div className="absolute inset-0 blur-[28px] md:blur-[36px]">
          <HeroWall photos={wall} />
        </div>
        <div className="absolute inset-0 bg-canvas/70" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-canvas/70 to-transparent" />
      </div>

      {/* ambient light in the cover's colour */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[120svh]"
        style={{ background: `radial-gradient(50% 40% at 30% 55%, ${glow(c.cover?.tone ?? '#8a7f74', 0.35)}, transparent 70%)` }}
      />

      <div className="container-x relative -mt-28 md:-mt-40">
        <motion.button
          type="button"
          onClick={onBack}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease }}
          className="mb-4 inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface/90 px-3.5 text-[12.5px] text-ink shadow-card backdrop-blur transition-colors hover:border-accent md:mb-5 md:h-10 md:px-4 md:text-[13px]"
        >
          <ArrowLeftIcon className="size-3.5" />
          {backLabel ?? t('profile.back')}
        </motion.button>

        {/* photo and name side by side; on computers the quick actions sit at the far right */}
        <div className="flex items-center gap-4 md:items-end md:gap-6">
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.25 }}
            className={cn('grid shrink-0 place-items-center rounded-full shadow-lift', RING[c.plan] ? `p-[2px] ${RING[c.plan]}` : 'p-px bg-line')}
            title={RING[c.plan] ? t(c.plan === 'max' ? 'badge.max' : 'badge.pro') : undefined}
          >
            {/* a thin gap of paper between the coloured ring and the photo */}
            <span
              className="grid size-[76px] place-items-center overflow-hidden rounded-full border-[3px] border-canvas bg-surface text-[24px] font-medium tracking-[-0.03em] md:size-28 md:text-[28px]"
              data-flight-target={c.avatar ? '' : undefined}
              aria-hidden
            >
              {c.avatar ? <img src={c.avatar} alt="" className="size-full object-cover" /> : initials(L(c.name))}
            </span>
          </motion.span>
          <div className="min-w-0 flex-1">
            <SplitHeading
              key={lang}
              as="h1"
              text={L(c.name)}
              delay={0.3}
              className="text-[clamp(2rem,1.2rem+4vw,4.5rem)] font-medium leading-[0.98] tracking-[-0.045em]"
            />
          </div>
          {!c.preview && <IconRail c={c} className="hidden self-start md:flex" />}
        </div>

        <motion.p className="meta mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 !text-[11px] md:mt-4 md:!text-[12px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>
          {c.verified && <span className="inline-flex items-center gap-1.5 text-ink"><VerifiedMark on className="size-4" />{t('badge.verified')}</span>}
          <PlanBadge plan={c.plan} />
          <span>{roleLabel(t, c)}{c.genres?.length ? `, ${c.genres.map(g => t(`cat.${g}`)).join(', ')}` : ''} · {t(`city.${c.city}`)} · {t('spot.since', { n: c.since })}</span>
        </motion.p>

        {/* one row of actions: the phone number, free or busy, and on phones copy link and save */}
        <motion.div
          initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.6, ease }}
          className="mt-4 flex flex-wrap items-center gap-2"
        >
          {phone && (
            <a
              href={`tel:+${phone.replace(/\D/g, '')}`}
              onClick={() => track(c, 'phone')}
              className="inline-flex h-10 items-center gap-2.5 rounded-full border border-line bg-surface/80 pl-1 pr-4 shadow-card backdrop-blur transition-colors hover:border-ink/40"
            >
              <span className="grid size-8 place-items-center rounded-full bg-ink text-canvas"><PhoneIcon className="size-[14px]" /></span>
              <span className="font-mono text-[14px] tracking-[-0.01em]">{phone}</span>
            </a>
          )}
          {c.preview ? <Availability available={c.available} compact /> : <IconRail c={c} row className="md:hidden" />}
        </motion.div>

        {L(c.bio) && (
          <motion.p
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.55, ease }}
            className="mt-4 max-w-3xl text-[clamp(1rem,0.95rem+0.4vw,1.3rem)] leading-relaxed tracking-[-0.01em] md:mt-5"
          >
            {L(c.bio)}
          </motion.p>
        )}

        <motion.dl
          initial="hidden"
          animate="show"
          transition={{ staggerChildren: 0.06, delayChildren: 0.7 }}
          className="mt-5 grid grid-cols-3 gap-x-3 gap-y-3 rounded-[18px] border border-line bg-surface/50 p-3.5 md:mt-6 md:grid-cols-5 md:gap-x-6 md:rounded-none md:border-x-0 md:bg-transparent md:px-0 md:py-4"
        >
          {facts.map(([label, value]) => (
            <motion.div key={label} className={cn('min-w-0', label === t('profile.langs') && 'col-span-2 md:col-span-1')} variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
              <dt className="meta truncate !text-[10px] md:!text-[11px]">{label}</dt>
              <dd className="mt-0.5 truncate text-[13.5px] font-medium leading-snug md:mt-1 md:whitespace-normal md:text-[15px]">{value}</dd>
            </motion.div>
          ))}
        </motion.dl>
      </div>
    </header>
  );
}

export function Availability({ available, compact = false }) {
  const { t } = useI18n();
  return (
    <span className={`inline-flex items-center gap-2.5 rounded-full border border-line bg-surface shadow-card ${compact ? 'px-3 py-1.5 text-[12px]' : 'px-4 py-2 text-[13px]'}`}>
      <span className="relative grid size-2 place-items-center" aria-hidden>
        {available && <span className="absolute inset-0 animate-ping rounded-full bg-available opacity-50" />}
        <span className={`relative size-2 rounded-full ${available ? 'bg-available' : 'bg-muted/60'}`} />
      </span>
      {t(available ? 'profile.availableLong' : 'profile.busyLong')}
    </span>
  );
}

/** Pro (and Studio) and Max photographers get a thin coloured ring around their photo: orange for Pro, red for Max. */
export const RING = {
  pro: 'bg-[conic-gradient(from_210deg,#ffb15c,#f2711c,#ff9a3c,#ffb15c)]',
  max: 'bg-[conic-gradient(from_210deg,#ff6b5c,#d1281e,#8f0f16,#e5372b,#ff6b5c)]',
};
// Studio wears the Pro mark, so the Pro ring too
RING.studio = RING.pro;

/** Copy-link as just an icon: a link mark that turns into a check. */
export function CopyIcon({ url, className }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      onClick={async () => { if (await copyText(url)) { setDone(true); setTimeout(() => setDone(false), 1600); } }}
      aria-label={done ? t('profile.copied') : t('share.copy')}
      title={done ? t('profile.copied') : t('share.copy')}
      className={cn('grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface/80 text-ink shadow-card backdrop-blur transition-colors hover:border-ink/40', done && 'border-ink bg-ink text-canvas', className)}
    >
      {done ? (
        <svg viewBox="0 0 20 20" className="size-[18px]" aria-hidden><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      ) : (
        <svg viewBox="0 0 20 20" className="size-[18px]" aria-hidden>
          <path d="M8.5 11.5a3.2 3.2 0 0 0 4.6.1l2.4-2.4a3.3 3.3 0 0 0-4.7-4.7l-1 1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M11.5 8.5a3.2 3.2 0 0 0-4.6-.1l-2.4 2.4a3.3 3.3 0 0 0 4.7 4.7l1-1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </motion.button>
  );
}

/** The three quick actions beside the photo, one above the other: copy the link, free or busy, save. */
function IconRail({ c, row = false, className }) {
  const { t } = useI18n();
  const label = t(c.available ? 'profile.availableLong' : 'profile.busyLong');
  return (
    <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.45, duration: 0.6, ease }} className={cn('flex items-center gap-2', row ? 'flex-row' : 'flex-col', className)}>
      <CopyIcon url={shareUrl(c)} />
      <span role="img" aria-label={label} title={label} className="grid size-10 place-items-center rounded-full border border-line bg-surface/80 shadow-card backdrop-blur">
        <span className="relative grid size-3 place-items-center" aria-hidden>
          {c.available && <span className="absolute inset-0 animate-ping rounded-full bg-available opacity-50" />}
          <span className={cn('relative size-3 rounded-full', c.available ? 'bg-available' : 'bg-muted/60')} />
        </span>
      </span>
      <ShortlistButton creator={c} compact className="!z-auto border border-line" />
    </motion.div>
  );
}
