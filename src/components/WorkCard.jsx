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
const WorkCard = forwardRef(function WorkCard({ work: w, onOpen, showCreator = true, grid = false, more = 0, onMore }, ref) {
  const { t, L } = useI18n();
  return (
    <motion.article
      ref={ref}
      layout
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ ...spring, opacity: { duration: 0.25 } }}
      className={grid ? 'min-w-0' : 'mb-6 break-inside-avoid sm:mb-8'}
    >
      <motion.button
        type="button"
        layoutId={more ? undefined : `media-${w.id}`}
        onClick={more ? onMore : onOpen}
        whileTap={{ scale: 0.975 }}
        aria-label={more ? t('feed.moreAria', { n: more }) : L(w.title)}
        style={{ aspectRatio: grid ? '4 / 3' : `${w.w} / ${w.h}`, borderRadius: 8, backgroundColor: w.tone }}
        className={cn('group relative block w-full overflow-hidden bg-surface-2 shadow-card', more ? 'cursor-pointer' : 'cursor-zoom-in')}
      >
        <FadeImage src={w.thumb} full={w.src} w={w.w} h={w.h} sizes={grid ? '(min-width: 1024px) 25vw, 50vw' : '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw'} alt={more ? '' : altOf(w, L, t)} className={cn('transition-transform duration-[1200ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.045]', more && 'scale-[1.06] blur-[3px]')} />
        {more > 0 && (
          <span className="absolute inset-0 grid place-content-center justify-items-center gap-1.5 bg-black/55 text-white transition-colors duration-300 group-hover:bg-black/65">
            <span className="font-display text-[clamp(1.1rem,0.9rem+0.8vw,1.6rem)] font-medium tracking-[-0.02em]">{t('feed.seeMore')}</span>
            <span className="font-mono text-[12px] text-white/75">+{more}</span>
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
            {' · '}
            {t(`city.${w.city}`)}
          </p>
        </div>
        <span className="meta hidden pt-0.5 sm:block">{w.no}</span>
      </div>
    </motion.article>
  );
});

export default WorkCard;

/** A photo's alt text: its title, or else who took it and what it is (no keyword lists). */
export const altOf = (w, L, t) => L(w.title) || [L(w.creator?.name), w.categories?.[0] && t(`cat.${w.categories[0]}`)].filter(Boolean).join(', ');

// Stored sizes (src/lib/backend/media.js): thumb 640px, full 1600px on the long side, never upscaled.
const widthAt = (w, h, long) => Math.round(w * Math.min(1, long / Math.max(w, h)));

export function FadeImage({ src, full, w, h, sizes, className, alt = '' }) {
  const [loaded, setLoaded] = useState(false);
  const set = full && full !== src && w > 0 && h > 0 && widthAt(w, h, 1600) > widthAt(w, h, 640);
  const img = (
    <img
      src={src}
      width={w || undefined}
      height={h || undefined}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable="false"
      onLoad={() => setLoaded(true)}
      ref={el => { if (el?.complete && el.naturalWidth && !loaded) setLoaded(true); }}
      // Soft loading: the photo's own colour shows first, then the photo fades in (opacity only: cheap on phones).
      className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out', loaded ? 'opacity-100' : 'opacity-0', className)}
    />
  );
  if (!set) return img;
  // Phones always get the small copy (speed first); from tablets up the browser may pick the
  // 1600px copy when the slot is wide enough to need it (big or retina screens).
  return (
    <picture>
      <source media="(min-width: 640px)" srcSet={`${src} ${widthAt(w, h, 640)}w, ${full} ${widthAt(w, h, 1600)}w`} sizes={sizes} />
      {img}
    </picture>
  );
}
