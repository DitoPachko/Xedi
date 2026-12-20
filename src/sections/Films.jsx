import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useCatalog } from '../data/store';
import DepthCarousel from '../components/motion/DepthCarousel';
import AmbientTint from '../components/motion/AmbientTint';
import { SectionHead } from '../components/Reveal';
import { useLightbox } from '../components/Lightbox';

export default function Films() {
  const { films: FILMS } = useCatalog();
  const { t } = useI18n();
  const open = useLightbox();
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(null);
  const onActive = useCallback(i => setActive(i), []);

  return (
    <section id="films" className="relative isolate overflow-hidden py-24 md:py-36">
      <AmbientTint tones={FILMS.map(f => f.tone)} active={hover ?? active} strength={0.42} />
      <SectionHead index="01" title={t('films.title')} sub={t('films.sub')} />
      <DepthCarousel
        items={FILMS}
        onActiveChange={onActive}
        onSelect={i => open(FILMS, i)}
        labels={{ region: t('films.title'), prev: t('lb.prev'), next: t('lb.next') }}
        renderItem={(film, { active: isActive, index }) => (
          <FilmCard film={film} active={isActive} onHover={h => setHover(h ? index : null)} />
        )}
      />
    </section>
  );
}

function FilmCard({ film, active, onHover }) {
  const { t, L } = useI18n();
  return (
    <article
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      className="group relative aspect-[16/10] select-none overflow-hidden rounded-[12px] bg-surface-2 shadow-lift"
    >
      <img src={film.src} alt="" draggable="false" className="absolute inset-0 h-full w-full object-cover" />
      <AnimatePresence>
        {active && (
          <motion.video
            key="preview"
            src={film.video.url}
            autoPlay
            muted
            loop
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 0.35, duration: 0.8 } }}
            exit={{ opacity: 0 }}
          />
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

      <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 font-mono text-[11px] text-on-photo">
        <span className={active ? 'rec-dot animate-pulse' : 'rec-dot opacity-50'} aria-hidden />
        {film.video.duration}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-on-photo md:p-7">
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-on-photo/70">№ {film.no} · {t(`city.${film.city}`)}</p>
          <h3 className="mt-1.5 truncate text-[clamp(1.1rem,0.9rem+0.8vw,1.6rem)] font-medium tracking-[-0.02em]">{L(film.title)}</h3>
          <p className="mt-1 text-[13px] text-on-photo/75">{L(film.creator.name)}</p>
        </div>
        <motion.span
          animate={{ opacity: active ? 1 : 0, scale: active ? 1 : 0.8 }}
          className="grid size-12 shrink-0 place-items-center rounded-full bg-on-photo text-[#141413]"
          aria-label={t('films.play')}
        >
          <svg viewBox="0 0 12 12" className="ml-0.5 size-3" aria-hidden><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>
        </motion.span>
      </div>
    </article>
  );
}
