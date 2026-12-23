import { motion, useScroll, useTransform } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useScrollTo } from '../lib/smooth';
import { CITIES } from '../data/catalog';
import { useCatalog } from '../data/store';
import DriftWall from '../components/motion/DriftWall';
import SpecularButton from '../components/motion/SpecularButton';
import { SplitHeading } from '../components/Reveal';

const ease = [0.16, 1, 0.3, 1];

export default function Hero() {
  const { t, lang } = useI18n();
  const scrollTo = useScrollTo();
  const { scrollY } = useScroll();
  const fade = useTransform(scrollY, [0, 520], [1, 0]);
  const lift = useTransform(scrollY, [0, 520], [0, -90]);
  const { creators: CREATORS, works } = useCatalog();
  const available = CREATORS.filter(c => c.available).length;

  const stats = [
    [CREATORS.length, 'stats.creators'],
    [works.length, 'stats.works'],
    [CITIES.length, 'stats.cities'],
  ];

  return (
    <section id="top" className="relative isolate flex min-h-[100svh] items-end overflow-hidden pb-[9svh] pt-36">
      {/* ambient light behind the wall */}
      <div
        aria-hidden
        className="absolute inset-0 -z-20"
        style={{ background: 'radial-gradient(55% 60% at 72% 38%, var(--glow-a), transparent 70%), radial-gradient(40% 40% at 20% 90%, var(--glow-b), transparent 70%)' }}
      />
      {works.length > 0 && <DriftWall items={works.slice(0, 60)} className="-z-10 opacity-55 md:opacity-100" />}

      {/* legibility: paper fades over the wall where the type sits */}
      <div aria-hidden className="absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,var(--canvas)_0%,color-mix(in_srgb,var(--canvas)_88%,transparent)_34%,transparent_68%)] md:block" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[85%] bg-gradient-to-t from-canvas via-canvas/90 md:h-[72%] to-transparent" />
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-canvas to-transparent" />

      <motion.div style={{ opacity: fade, y: lift }} className="container-x">
        {available > 0 && <motion.p
          className="meta mb-7 flex items-center gap-3"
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
          className="max-w-[13em] text-[clamp(2.1rem,0.8rem+4.5vw,5rem)] font-medium leading-[1] tracking-[-0.045em] [text-wrap:balance]"
        />

        <div className="mt-10 grid gap-8 md:mt-14 md:grid-cols-[minmax(0,34rem)_1fr] md:items-end">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.55, ease }}>
            <p className="max-w-[44ch] text-[16px] leading-relaxed text-muted">{t('hero.lede')}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <SpecularButton size="lg" onClick={() => scrollTo('#work')}>{t('hero.explore')}</SpecularButton>
              <SpecularButton size="lg" variant="ghost" dot onClick={() => scrollTo('#join')}>{t('nav.join')}</SpecularButton>
            </div>
          </motion.div>

          <motion.dl
            className="flex gap-8 md:justify-end md:gap-12"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.8 }}
          >
            {stats.map(([n, key]) => (
              <div key={key}>
                <dd className="font-mono text-[clamp(1.75rem,1.2rem+1.4vw,2.6rem)] leading-none tracking-[-0.04em]">{n}</dd>
                <dt className="meta mt-2">{t(key)}</dt>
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
