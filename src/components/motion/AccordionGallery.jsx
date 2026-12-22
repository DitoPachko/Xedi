import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn, pad } from '../../lib/util';

/**
 * AccordionGallery — strips of photographs; the active one expands to fill
 * the row while its metadata fades in. Desktop: hover (or focus) to expand.
 * Touch: first tap expands, second tap opens. Stacks vertically on phones.
 *
 * Width changes use Framer's `layout` (FLIP: transforms, not width), and the
 * images carry `layout` too so they are scale-corrected rather than stretched.
 */
export default function AccordionGallery({ items, renderMeta, renderLabel, onActiveChange, onOpen, initial = 0 }) {
  const [active, setActive] = useState(initial);
  const [opened, setOpened] = useState(() => new Set([initial]));

  const activate = i => {
    if (i === active) return;
    setActive(i);
    setOpened(o => (o.has(i) ? o : new Set(o).add(i)));
    onActiveChange?.(i);
  };

  return (
    <div className="flex h-[min(78svh,760px)] min-h-[520px] flex-col gap-2 md:flex-row md:gap-3">
      {items.map((item, i) => {
        const isActive = i === active;
        return (
          <motion.button
            key={item.id}
            type="button"
            layout
            transition={{ layout: { type: 'spring', stiffness: 140, damping: 24, mass: 0.9 } }}
            onPointerEnter={e => e.pointerType === 'mouse' && activate(i)}
            onFocus={() => activate(i)}
            onClick={() => (isActive ? onOpen?.(i) : activate(i))}
            aria-expanded={isActive}
            style={{ flexGrow: isActive ? 7 : 1, flexBasis: 0 }}
            className={cn(
              'relative min-h-[56px] min-w-0 overflow-hidden rounded-[10px] bg-surface-2 text-left shadow-card md:min-w-[56px]',
              isActive ? 'cursor-zoom-in' : 'cursor-pointer',
            )}
          >
            {/* Narrow strips need only the small copy; the full photo loads once a panel opens. */}
            <motion.div
              layout
              className="absolute inset-0"
              animate={{ scale: isActive ? 1 : 1.12 }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            >
              <img src={item.thumb ?? item.src} alt="" draggable="false" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              {item.thumb && opened.has(i) && (
                <img src={item.src} alt="" draggable="false" loading="lazy" decoding="async"
                  onLoad={e => { e.currentTarget.style.opacity = 1; }}
                  style={{ opacity: 0 }}
                  className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500" />
              )}
            </motion.div>

            {/* dim collapsed strips */}
            <motion.span
              aria-hidden
              className="absolute inset-0 bg-canvas"
              animate={{ opacity: isActive ? 0 : 0.42 }}
              transition={{ duration: 0.6 }}
            />
            {/* legibility scrim for metadata */}
            <motion.span
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
              animate={{ opacity: isActive ? 1 : 0 }}
              transition={{ duration: 0.6 }}
            />

            {/* collapsed label */}
            <motion.span
              layout="position"
              className="absolute left-4 top-1/2 flex -translate-y-1/2 items-center gap-3 md:left-1/2 md:top-auto md:bottom-5 md:-translate-x-1/2 md:translate-y-0 md:flex-col-reverse"
              animate={{ opacity: isActive ? 0 : 1 }}
              transition={{ duration: 0.3 }}
            >
              <span className="meta !text-ink">{pad(i + 1)}</span>
              <span className="text-[13px] font-medium text-ink md:[writing-mode:vertical-rl] md:rotate-180">
                {renderLabel?.(item)}
              </span>
            </motion.span>

            <AnimatePresence>
              {isActive && (
                <motion.div
                  key="meta"
                  className="absolute inset-x-0 bottom-0 p-5 text-on-photo md:p-8"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: 0.25, duration: 0.6, ease: [0.16, 1, 0.3, 1] } }}
                  exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
                >
                  {renderMeta?.(item, i)}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}
