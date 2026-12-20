import { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { cn } from '../../lib/util';

/**
 * HoloCard — tilts toward the pointer and carries two light layers:
 *   1. a soft specular glare centred on the pointer
 *   2. a monochrome holographic sheen band that slides across with the tilt
 * No rainbow foil: the sheen is white light at low opacity, gallery-grade.
 */
export default function HoloCard({ as = 'div', className, intensity = 9, children, ...rest }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const [active, setActive] = useState(false);

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const spring = { stiffness: 180, damping: 18, mass: 0.6 };
  const rotateY = useSpring(useTransform(px, v => (v - 0.5) * intensity * 2), spring);
  const rotateX = useSpring(useTransform(py, v => (0.5 - v) * intensity * 2), spring);

  // glare element is 200% of the card; offset so its centre sits under the pointer
  const glareX = useTransform(px, v => `${(v - 1) * 50}%`);
  const glareY = useTransform(py, v => `${(v - 1) * 50}%`);
  const sheenX = useSpring(useTransform(px, v => `${(v - 0.5) * 60}%`), spring);

  const onPointerMove = e => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const onLeave = () => { px.set(0.5); py.set(0.5); setActive(false); };

  const Comp = as === 'a' ? motion.a : motion.div;

  return (
    <Comp
      ref={ref}
      onPointerEnter={() => setActive(true)}
      onPointerMove={onPointerMove}
      onPointerLeave={onLeave}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      className={cn('group/holo relative isolate [transform-style:preserve-3d]', className)}
      {...rest}
    >
      {children}
      <span aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit]">
        <motion.span
          className="absolute left-0 top-0 h-[200%] w-[200%]"
          style={{
            x: glareX,
            y: glareY,
            background: 'radial-gradient(closest-side, rgba(255,255,255,.32), rgba(255,255,255,0) 70%)',
            mixBlendMode: 'soft-light',
          }}
          animate={{ opacity: active ? 1 : 0 }}
          transition={{ duration: 0.4 }}
        />
        <motion.span
          className="absolute -inset-1/2"
          style={{
            x: sheenX,
            background:
              'linear-gradient(115deg, transparent 38%, rgba(255,255,255,.16) 45%, rgba(255,255,255,.04) 49%, rgba(255,255,255,.14) 53%, transparent 60%)',
            mixBlendMode: 'overlay',
          }}
          animate={{ opacity: active ? 1 : 0 }}
          transition={{ duration: 0.5 }}
        />
      </span>
    </Comp>
  );
}
