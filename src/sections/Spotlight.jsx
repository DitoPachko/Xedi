import { useI18n } from '../lib/i18n';
import { useCatalog } from '../data/store';
import { pad, money } from '../lib/util';
import { motion } from 'framer-motion';
import SpecularButton from '../components/motion/SpecularButton';
import Status from '../components/Status';
import { SectionHead } from '../components/Reveal';
import { useLightbox } from '../components/Lightbox';
import { profileHref } from '../lib/router';
import { VerifiedMark } from '../components/PlanBadge';
import { roleLabel } from '../lib/role';

export default function Spotlight() {
  const { t, L, lang } = useI18n();
  const open = useLightbox();
  const { spotlight: SPOTLIGHT } = useCatalog();
  if (!SPOTLIGHT.length) return null;

  return (
    <section className="relative pt-8 md:pt-8">
      <SectionHead index="04" title={t('spot.title')} sub={t('spot.sub')} />
      <div className="container-x">
        {/* A plain list: each card fades in once as it comes into view, nothing is tied to the scroll. */}
        <div className="grid gap-6 md:gap-8">
          {SPOTLIGHT.map((c, i) => {
            const cover = (c.fromDb && c.cover) || c.works[0];
            const rest = c.works.filter(w => w !== cover);
            return (
              <motion.article
                key={c.slug}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px -10% 0px' }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="grid min-h-[min(64svh,560px)] grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[18px] border border-line bg-surface shadow-card md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                <button type="button" onClick={() => open(c.works, Math.max(0, c.works.indexOf(cover)))} className="group relative h-[38svh] cursor-zoom-in overflow-hidden md:h-auto">
                  <img src={cover.src} alt={L(cover.title)} loading="lazy" decoding="async" draggable="false" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" />
                  <span className="absolute left-4 top-4 rounded-full bg-black/55 px-3 py-1.5 font-mono text-[11px] text-on-photo">
                    {pad(i + 1)} / {pad(SPOTLIGHT.length)}
                  </span>
                </button>

                <div className="flex flex-col justify-between gap-6 p-6 md:p-10">
                  <div>
                    <p className="meta">{[roleLabel(t, c), t(`city.${c.city}`), c.since ? t('spot.since', { n: c.since }) : null].filter(Boolean).join(' · ')}</p>
                    <h3 className="font-display mt-4 text-[clamp(2rem,1.2rem+2.6vw,3.75rem)] font-medium leading-[1] tracking-[-0.035em]">{L(c.name)}<VerifiedMark on={c.verified} className="ml-2 inline-grid size-[0.55em] -translate-y-[0.1em]" /></h3>
                    <p className="mt-5 max-w-[38ch] text-[15px] leading-relaxed text-muted">{L(c.bio)}</p>
                  </div>

                  <div className="hidden grid-cols-3 gap-2 sm:grid">
                    {rest.slice(0, 3).map(w => (
                      <button key={w.id} type="button" onClick={() => open(c.works, c.works.indexOf(w))} className="group relative aspect-[4/5] overflow-hidden rounded-[6px] bg-surface-2">
                        <img src={w.thumb} alt={L(w.title)} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.05]" />
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
                    <div className="grid gap-1">
                      <Status available={c.available} />
                      {c.rate > 0 && <span className="font-mono text-[13px]">{t('spot.rate', { n: money(c.rate, lang) })}</span>}
                    </div>
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                      <SpecularButton as="a" href={profileHref(c.slug)} variant="ghost" size="sm" className="!px-3 sm:!px-5">{t('spot.contact')}</SpecularButton>
                      <SpecularButton as="a" href={profileHref(c.slug)} size="sm" className="!px-3 sm:!px-5">{t('spot.profile')}<span className="hidden sm:inline"> →</span></SpecularButton>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
