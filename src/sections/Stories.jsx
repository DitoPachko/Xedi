import { useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useCatalog } from '../data/store';
import { useRouter, storyHref } from '../lib/router';
import DepthCarousel from '../components/motion/DepthCarousel';
import AmbientTint from '../components/motion/AmbientTint';
import { SectionHead } from '../components/Reveal';

/**
 * Photo stories in the 3D depth carousel. The centred story fans out a
 * contact strip of its next frames; tapping it opens the story.
 */
export default function Stories() {
  const { stories } = useCatalog();
  const { t } = useI18n();
  const { navigate } = useRouter();
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(null);
  const onActive = useCallback(i => setActive(i), []);

  return (
    <section id="stories" className="relative isolate overflow-hidden py-24 md:py-36">
      <AmbientTint tones={stories.map(s => s.cover.tone)} active={hover ?? active} strength={0.42} />
      <SectionHead index="01" title={t('stories.title')} sub={t('stories.sub')} />
      <DepthCarousel
        items={stories}
        onActiveChange={onActive}
        onSelect={i => navigate(storyHref(stories[i].id))}
        labels={{ region: t('stories.title'), prev: t('lb.prev'), next: t('lb.next') }}
        renderItem={(story, { active: isActive, index }) => (
          <StoryCard story={story} active={isActive} onHover={h => setHover(h ? index : null)} />
        )}
      />
    </section>
  );
}

const strip = { type: 'spring', stiffness: 260, damping: 24 };

function StoryCard({ story, active, onHover }) {
  const { t, L } = useI18n();
  const next = story.works.slice(1, 4);
  return (
    <article
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      className="group relative aspect-[16/10] select-none overflow-hidden rounded-[12px] bg-surface-2 shadow-lift"
    >
      <img src={story.cover.src} alt="" draggable="false" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.03]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />

      {/* contact strip of the next frames */}
      <div className="absolute right-4 top-4 flex gap-1.5 md:right-5 md:top-5" aria-hidden>
        {next.map((w, i) => (
          <motion.span
            key={w.id}
            initial={false}
            animate={active ? { opacity: 1, y: 0, rotate: 0 } : { opacity: 0, y: -10, rotate: (i - 1) * 4 }}
            transition={{ ...strip, delay: active ? 0.25 + i * 0.07 : 0 }}
            className="block h-12 w-9 overflow-hidden rounded-[4px] border border-white/40 shadow-card md:h-16 md:w-12"
          >
            <img src={w.thumb} alt="" draggable="false" className="h-full w-full object-cover" />
          </motion.span>
        ))}
      </div>

      <div className="absolute left-4 top-4 rounded-full bg-black/55 px-3 py-1.5 font-mono text-[11px] text-on-photo md:left-5 md:top-5">
        {t('stories.frames', { n: story.works.length })}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-on-photo md:p-7">
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-on-photo/70">{t('stories.by')} {L(story.creator.name)}</p>
          <h3 className="mt-1.5 truncate text-[clamp(1.1rem,0.9rem+0.8vw,1.7rem)] font-medium tracking-[-0.02em]">{L(story.title)}</h3>
        </div>
        <motion.span
          animate={{ opacity: active ? 1 : 0, x: active ? 0 : -8 }}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-on-photo px-4 text-[13px] font-medium text-[#141413]"
        >
          {t('stories.open')} →
        </motion.span>
      </div>
    </article>
  );
}
