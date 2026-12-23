import { motion, useScroll, useTransform } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { glow, initials, money } from '../../lib/util';
import { ArrowLeftIcon } from '../Icons';
import { SplitHeading } from '../Reveal';
import { roleLabel } from '../../lib/role';
import ShortlistButton from '../ShortlistButton';
import CopyLink from './CopyLink';
import PlanBadge, { VerifiedMark } from '../PlanBadge';

const ease = [0.16, 1, 0.3, 1];
const YEAR = 2026;

/**
 * Cover photograph with scroll parallax, then the identity block:
 * monogram, name, role · city, availability, bio and quick facts.
 * The cover's own tone lights the page behind it.
 */
export default function ProfileHero({ creator: c, onBack }) {
  const { t, L, lang } = useI18n();
  const { scrollY } = useScroll();
  const coverY = useTransform(scrollY, [0, 700], [0, 160]);

  const facts = [
    [t('profile.works'), c.works.length],
    [t('profile.years'), t('profile.yearsN', { n: YEAR - c.since })],
    [t('profile.from'), t('spot.rate', { n: money(c.rate, lang) })],
    [t('profile.reply'), t('profile.replyN', { n: c.response })],
    [t('profile.langs'), c.languages.map(l => t(`lang.${l}`)).join(', ')],
  ];

  return (
    <header className="relative isolate">
      {/* cover: only the colours of the cover photo, deeply blurred (the photos themselves live in the portfolio).
          A small copy is enough for a blur; it moves with scroll but never rescales, so it stays cheap. */}
      <div className="relative h-[30svh] min-h-[220px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_40%,transparent_98%)] md:h-[56svh]">
        {c.cover ? <motion.img
          src={c.cover.thumb ?? c.cover.src}
          alt=""
          aria-hidden
          style={{ y: coverY }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.9 }}
          transition={{ duration: 1.2, ease }}
          className="absolute inset-0 h-full w-full scale-[1.35] object-cover blur-[42px] saturate-[1.2]"
        /> : <div className="absolute inset-0 bg-surface-2" />}
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-canvas/70 to-transparent" />
      </div>

      {/* ambient light in the cover's colour */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[120svh]"
        style={{ background: `radial-gradient(50% 40% at 30% 55%, ${glow(c.cover?.tone ?? '#8a7f74', 0.35)}, transparent 70%)` }}
      />

      <div className="container-x relative -mt-28 md:-mt-52">
        <motion.button
          type="button"
          onClick={onBack}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease }}
          className="mb-6 inline-flex items-center gap-2 rounded-full md:mb-8 border border-line bg-surface/90 px-4 py-2 text-[13px] text-ink shadow-card backdrop-blur transition-colors hover:border-accent"
        >
          <ArrowLeftIcon className="size-3.5" />
          {t('profile.back')}
        </motion.button>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-5">
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.25 }}
            className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface text-[28px] font-medium tracking-[-0.03em] shadow-lift ring-4 ring-canvas md:size-28"
            data-flight-target={c.avatar ? '' : undefined}
            aria-hidden
          >
            {c.avatar ? <img src={c.avatar} alt="" className="size-full object-cover" /> : initials(L(c.name))}
          </motion.span>
          <div className="min-w-0">
            <motion.p className="meta mb-3 flex flex-wrap items-center gap-x-2 gap-y-1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>
              {c.verified && <span className="inline-flex items-center gap-1.5 text-ink"><VerifiedMark on className="size-4" />{t('badge.verified')}</span>}
              <PlanBadge plan={c.plan} />
              <span>{roleLabel(t, c)} · {t(`city.${c.city}`)} · {t('spot.since', { n: c.since })}</span>
            </motion.p>
            <SplitHeading
              key={lang}
              as="h1"
              text={L(c.name)}
              delay={0.3}
              className="text-[clamp(2.6rem,1.2rem+5vw,6rem)] font-medium leading-[0.98] tracking-[-0.045em]"
            />
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55, ease }}
          className="mt-8 max-w-3xl"
        >
          <div className="flex flex-wrap items-center gap-3">
            <Availability available={c.available} />
            {!c.preview && <ShortlistButton creator={c} solid className="h-10" />}
            <CopyLink creator={c} />
          </div>
          <p className="mt-6 text-[clamp(1.05rem,0.95rem+0.4vw,1.3rem)] leading-relaxed tracking-[-0.01em]">{L(c.bio)}</p>
        </motion.div>

        <motion.dl
          initial="hidden"
          animate="show"
          transition={{ staggerChildren: 0.06, delayChildren: 0.7 }}
          className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-y border-line py-6 sm:grid-cols-3 lg:grid-cols-5"
        >
          {facts.map(([label, value]) => (
            <motion.div key={label} variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
              <dt className="meta">{label}</dt>
              <dd className="mt-1.5 text-[15px] font-medium">{value}</dd>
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
