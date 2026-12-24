import { motion, useScroll, useTransform } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useScrollTo } from '../lib/smooth';
import { CITIES } from '../data/catalog';
import { useCatalog } from '../data/store';
import HeroWall from '../components/HeroWall';
import SpecularButton from '../components/motion/SpecularButton';
import { SplitHeading } from '../components/Reveal';

const ease = [0.16, 1, 0.3, 1];

export default function Hero() {
  const { t, lang } = useI18n();
  const { user, profile } = useAuth();
  const scrollTo = useScrollTo();
  const { scrollY } = useScroll();
  const fade = useTransform(scrollY, [0, 520], [1, 0]);
  const lift = useTransform(scrollY, [0, 520], [0, -90]);
  const { creators: CREATORS, total, loaded } = useCatalog();
  const available = CREATORS.filter(c => c.available).length;

  const stats = [
    [CREATORS.length, 'stats.creators'],
    [total, 'stats.works'],
    [CITIES.length, 'stats.cities'],
  ];

  return (
    <section id="top" className="relative isolate flex min-h-[100svh] items-stretch overflow-hidden pb-[max(20px,3svh)] pt-[104px] md:items-end md:pb-[7svh] md:pt-28">
      {/* ambient light behind the wall */}
      <div
        aria-hidden
        className="absolute inset-0 -z-20"
        style={{ background: 'radial-gradient(55% 60% at 72% 38%, var(--glow-a), transparent 70%), radial-gradient(40% 40% at 20% 90%, var(--glow-b), transparent 70%)' }}
      />
      <HeroWall className="-z-10" />
      {/* phones: a paper-coloured veil softens the wall (instead of making the wall itself see-through) */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-canvas/45 md:hidden" />

      {/* legibility: paper fades over the wall where the type sits */}
      <div aria-hidden className="absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,var(--canvas)_0%,color-mix(in_srgb,var(--canvas)_88%,transparent)_34%,transparent_68%)] md:block" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[85%] bg-gradient-to-t from-canvas via-canvas/90 md:h-[72%] to-transparent" />
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-canvas to-transparent" />

      {/* Phones: words a little above the middle, numbers at the bottom of the first screen. Desktop: all at the bottom. */}
      <motion.div style={{ opacity: fade, y: lift }} className="container-x flex w-full flex-col md:block">
        {/* Phones: part of the free height goes above the words, so they sit nearer the middle. */}
        <div aria-hidden className="flex-[0.55] md:hidden" />
        {available > 0 && <motion.p
          className="meta mb-4 flex items-center gap-3 md:mb-7"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease }}
        >
          <span className="rec-dot animate-pulse" aria-hidden />
          <span>{t('hero.live', { n: available })}</span>
        </motion.p>}

        <SplitHeading
          key={lang}
          as="h1"
          text={t('hero.title')}
          delay={0.15}
          className="max-w-[13em] text-[clamp(1.9rem,min(0.8rem+4.5vw,8.6svh),5rem)] font-medium leading-[1] tracking-[-0.045em] [text-wrap:balance]"
        />

        <div className="mt-5 flex flex-1 flex-col gap-5 md:mt-10 md:grid md:grid-cols-[minmax(0,34rem)_1fr] md:items-end md:gap-8">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.55, ease }}>
            <p className="max-w-[44ch] text-[14.5px] leading-[1.6] text-muted md:text-[16px] md:leading-relaxed">{t('hero.lede')}</p>
            {/* side by side on phones too, so both stay on the first screen */}
            <div className="mt-5 grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:gap-3 md:mt-7">
              <SpecularButton size="lg" className="!px-3 !text-[13.5px] sm:!px-7 sm:!text-[15px]" onClick={() => scrollTo('#work')}>{t('hero.explore')}</SpecularButton>
              {/* signed in: straight to the dashboard instead of "create a page" */}
              {user
                ? <SpecularButton as="a" href={profile?.is_admin ? '/admin' : '/studio'} size="lg" variant="ghost" dot className="!px-3 !text-[13.5px] sm:!px-7 sm:!text-[15px]">{t(profile?.is_admin ? 'nav.admin' : 'nav.studio')}</SpecularButton>
                : <SpecularButton size="lg" variant="ghost" dot className="!px-3 !text-[13.5px] sm:!px-7 sm:!text-[15px]" onClick={() => scrollTo('#join')}>{t('nav.join')}</SpecularButton>}
            </div>
          </motion.div>

          <motion.dl
            className="mt-auto flex justify-between border-t border-line pt-4 md:mt-0 md:justify-end md:gap-12 md:border-0 md:pt-0 [@media(max-height:600px)]:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.8 }}
          >
            {stats.map(([n, key]) => (
              <div key={key}>
                <dd className="font-mono text-[clamp(1.35rem,1rem+1.4vw,2.6rem)] leading-none tracking-[-0.04em]">
                  {/* Until the list arrives: a soft placeholder, not a 0 that then jumps. */}
                  {loaded || key === 'stats.cities' ? n : <span className="inline-block h-[0.82em] w-[1.5em] animate-pulse rounded-[4px] bg-ink/10 align-[-0.05em]" aria-hidden />}
                </dd>
                <dt className="meta mt-1.5 md:mt-2">{t(key)}</dt>
              </div>
            ))}
          </motion.dl>
        </div>
      </motion.div>

      <motion.div style={{ opacity: fade }} className="meta absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 md:flex" aria-hidden>
        {t('hero.scroll')}
        <span className="relative block h-10 w-px overflow-hidden bg-line-2">
          <motion.span className="absolute inset-x-0 top-0 h-1/2 bg-ink" animate={{ y: ['-100%', '200%'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
        </span>
      </motion.div>
    </section>
  );
}
