import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';

/**
 * ScrollStack — cards pin one after another and stack. As the next card
 * slides over, the ones beneath shrink slightly and dim, so the pile reads
 * as physical depth. One scroll listener for the whole stack; each card
 * derives scale and shade from it (transform + opacity only).
 */
export default function ScrollStack({ items, renderItem, top = 96, offset = 18, scaleStep = 0.045 }) {
  const container = useRef(null);
  const { scrollYProgress } = useScroll({ target: container, offset: ['start start', 'end end'] });
  const n = items.length;

  return (
    <div ref={container} className="relative">
      {items.map((item, i) => (
        <StackCard
          key={item.slug ?? i}
          i={i}
          n={n}
          progress={scrollYProgress}
          top={top}
          offset={offset}
          targetScale={1 - (n - 1 - i) * scaleStep}
        >
          {renderItem(item, i)}
        </StackCard>
      ))}
    </div>
  );
}

function StackCard({ i, n, progress, top, offset, targetScale, children }) {
  const start = i / n;
  const scale = useTransform(progress, [start, 1], [1, targetScale]);
  const shade = useTransform(progress, [start, 1], [0, (n - 1 - i) * 0.12]);

  return (
    <div className="pointer-events-none sticky flex h-[92svh] items-start justify-center" style={{ top: 0 }}>
      <motion.div
        style={{ scale, y: top + i * offset }}
        className="pointer-events-auto relative w-full origin-top will-change-transform"
      >
        {children}
        <motion.span aria-hidden style={{ opacity: shade }} className="pointer-events-none absolute inset-0 rounded-[inherit] bg-canvas" />
      </motion.div>
    </div>
  );
}
