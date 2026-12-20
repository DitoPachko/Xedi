import { forwardRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { profileHref } from '../lib/router';
import { cn } from '../lib/util';

const spring = { type: 'spring', stiffness: 260, damping: 32, mass: 0.8 };

/**
 * One work in a masonry column. `layout` + AnimatePresence give the filter
 * re-flow; the media's layoutId lets the lightbox grow out of it.
 */
const WorkCard = forwardRef(function WorkCard({ work: w, onOpen, showCreator = true }, ref) {
  const { t, L } = useI18n();
  return (
    <motion.article
      ref={ref}
      layout
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ ...spring, opacity: { duration: 0.25 } }}
      className="mb-6 break-inside-avoid sm:mb-8"
    >
      <motion.button
        type="button"
        layoutId={`media-${w.id}`}
        onClick={onOpen}
        aria-label={L(w.title)}
        style={{ aspectRatio: `${w.w} / ${w.h}`, borderRadius: 8 }}
        className="group relative block w-full cursor-zoom-in overflow-hidden bg-surface-2 shadow-card"
      >
        <FadeImage src={w.thumb} className="transition-transform duration-[1200ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.045]" />
        {w.video && (
          <span className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[10px] text-on-photo">
            <span className="rec-dot !size-[5px]" aria-hidden />
            {w.video.duration}
          </span>
        )}
      </motion.button>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-medium leading-snug sm:text-[14px]">{L(w.title)}</h3>
          <p className="mt-0.5 truncate text-[12px] text-muted">
            {showCreator ? (
              <a href={profileHref(w.creator.slug)} className="transition-colors hover:text-accent">{L(w.creator.name)}</a>
            ) : (
              w.categories.map(c => t(`cat.${c}`)).join(', ')
            )}
            {' — '}
            {t(`city.${w.city}`)}
          </p>
        </div>
        <span className="meta hidden pt-0.5 sm:block">{w.no}</span>
      </div>
    </motion.article>
  );
});

export default WorkCard;

export function FadeImage({ src, className, alt = '' }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable="false"
      onLoad={() => setLoaded(true)}
      ref={el => { if (el?.complete && el.naturalWidth && !loaded) setLoaded(true); }}
      className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-700', loaded ? 'opacity-100' : 'opacity-0', className)}
    />
  );
}
