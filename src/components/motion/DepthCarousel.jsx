import { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  useVelocity,
} from 'framer-motion';
import { clamp, pad } from '../../lib/util';

/**
 * DepthCarousel — a horizontal drag carousel set in 3D space.
 *
 * Every card derives its pose from one motion value (the track's x), so there
 * is no per-frame React work: distance from centre → scale falloff, rotateY,
 * translateZ and opacity. Track velocity adds a light motion blur that only
 * exists while moving. Drag, trackpad swipe, arrow keys and buttons all snap
 * to the nearest card; tapping a side card brings it to centre, tapping the
 * centre card calls onSelect.
 */
export default function DepthCarousel({ items, renderItem, onActiveChange, onSelect, gap = 28, labels = {} }) {
  const viewport = useRef(null);
  const [vw, setVw] = useState(1200);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const reduce = useReducedMotion();
  const n = items.length;

  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => setVw(entry.contentRect.width));
    ro.observe(viewport.current);
    return () => ro.disconnect();
  }, []);

  const itemW = clamp(vw * (vw < 640 ? 0.78 : 0.5), 260, 720);
  const step = itemW + gap;
  const x = useMotionValue(0);

  // keep position correct across resizes
  useEffect(() => { x.set(-indexRef.current * step); }, [step, x]);

  const goTo = i => {
    const next = clamp(i, 0, n - 1);
    animate(x, -next * step, reduce ? { duration: 0 } : { type: 'spring', stiffness: 200, damping: 32, mass: 0.9 });
  };

  useMotionValueEvent(x, 'change', v => {
    const i = clamp(Math.round(-v / step), 0, n - 1);
    if (i !== indexRef.current) { indexRef.current = i; setIndex(i); }
  });

  useEffect(() => { onActiveChange?.(index); }, [index, onActiveChange]);

  // motion blur from velocity (only while moving — filter is removed at rest)
  const velocity = useVelocity(x);
  const filter = useTransform(velocity, v => {
    const b = Math.min(Math.abs(v) / 1100, 2.5);
    return b < 0.25 || reduce ? 'none' : `blur(${b.toFixed(2)}px)`;
  });

  // trackpad horizontal swipe
  const wheel = useRef({ acc: 0, lock: 0 });
  const onWheel = e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const now = performance.now();
    if (now < wheel.current.lock) return;
    wheel.current.acc += e.deltaX;
    if (Math.abs(wheel.current.acc) > 50) {
      goTo(indexRef.current + Math.sign(wheel.current.acc));
      wheel.current = { acc: 0, lock: now + 420 };
    }
  };

  const onKeyDown = e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(indexRef.current + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(indexRef.current - 1); }
    if (e.key === 'Enter') onSelect?.(indexRef.current);
  };

  return (
    <div>
      <div
        ref={viewport}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={labels.region}
        onKeyDown={onKeyDown}
        onWheel={onWheel}
        className="relative overflow-hidden py-10 outline-none [perspective:1600px] focus-visible:outline-1"
      >
        <motion.div
          drag="x"
          dragConstraints={{ left: -(n - 1) * step, right: 0 }}
          dragElastic={0.14}
          dragMomentum={false}
          onDragEnd={(_, info) => goTo(Math.round(-(x.get() + info.velocity.x * 0.25) / step))}
          style={{ x, paddingLeft: (vw - itemW) / 2, filter }}
          className="flex w-max cursor-grab touch-pan-y items-center active:cursor-grabbing [transform-style:preserve-3d]"
        >
          {items.map((item, i) => (
            <DepthItem
              key={item.id ?? i}
              i={i}
              x={x}
              step={step}
              width={itemW}
              gap={gap}
              onTap={() => (i === indexRef.current ? onSelect?.(i) : goTo(i))}
            >
              {renderItem(item, { active: i === index, index: i })}
            </DepthItem>
          ))}
        </motion.div>
      </div>

      <div className="container-x mt-2 flex items-center gap-5">
        <span className="meta w-16">{pad(index + 1)} / {pad(n)}</span>
        <div className="relative h-px flex-1 overflow-hidden bg-line">
          <motion.div
            className="absolute inset-0 origin-left bg-ink"
            animate={{ scaleX: (index + 1) / n }}
            transition={{ type: 'spring', stiffness: 120, damping: 24 }}
          />
        </div>
        <div className="flex gap-2">
          <ArrowButton dir={-1} label={labels.prev} disabled={index === 0} onClick={() => goTo(index - 1)} />
          <ArrowButton dir={1} label={labels.next} disabled={index === n - 1} onClick={() => goTo(index + 1)} />
        </div>
      </div>
    </div>
  );
}

function DepthItem({ i, x, step, width, gap, onTap, children }) {
  const d = useTransform(x, v => (v + i * step) / step);                // 0 at centre
  const a = useTransform(d, v => Math.min(Math.abs(v), 3));
  const scale = useTransform(a, v => 1 - v * 0.13);
  const rotateY = useTransform(d, v => clamp(-v * 32, -58, 58));
  const z = useTransform(a, v => -v * 180);
  const shift = useTransform(d, v => -v * step * 0.16);                // pull neighbours in
  const opacity = useTransform(a, v => 1 - v * 0.24);

  return (
    <motion.div
      onTap={onTap}
      style={{ width, marginRight: gap, scale, rotateY, z, x: shift, opacity }}
      className="shrink-0 [transform-style:preserve-3d]"
    >
      {children}
    </motion.div>
  );
}

function ArrowButton({ dir, label, ...rest }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink shadow-card transition-[opacity,border-color] duration-300 hover:border-accent disabled:opacity-35 disabled:hover:border-line"
      {...rest}
    >
      <svg viewBox="0 0 16 16" className={`size-4 ${dir < 0 ? 'rotate-180' : ''}`} aria-hidden>
        <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.25" />
      </svg>
    </button>
  );
}
