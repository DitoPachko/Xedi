import { forwardRef, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { cn } from '../../lib/util';

/**
 * SpecularButton — magnetic CTA with a specular highlight that follows the
 * pointer across its surface, like light catching a lacquered object.
 * Transform + opacity only.
 *
 *   <SpecularButton variant="primary" dot onClick={…}>გახდი ავტორი</SpecularButton>
 *   <SpecularButton as="a" href="#work" variant="ghost">…</SpecularButton>
 */
const VARIANTS = {
  primary: 'bg-ink text-canvas shadow-btn',
  ghost: 'bg-surface text-ink border border-line shadow-card hover:border-line-2',
  quiet: 'bg-surface-2 text-ink',
};
const SIZES = {
  sm: 'h-9 px-4 text-[13px]',
  md: 'h-11 px-5 text-[14px]',
  lg: 'h-14 px-7 text-[15px]',
};

const SpecularButton = forwardRef(function SpecularButton(
  { as = 'button', variant = 'primary', size = 'md', magnetic = 0.28, dot = false, className, children, ...rest },
  forwardedRef,
) {
  const localRef = useRef(null);
  const ref = forwardedRef ?? localRef;
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 260, damping: 18, mass: 0.5 });
  const y = useSpring(my, { stiffness: 260, damping: 18, mass: 0.5 });
  const labelX = useTransform(x, v => v * 0.35);   // label lags: reads as depth
  const labelY = useTransform(y, v => v * 0.35);
  const lx = useMotionValue(0);
  const ly = useMotionValue(0);

  const onPointerMove = e => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    lx.set(e.clientX - r.left);
    ly.set(e.clientY - r.top);
    if (reduce || e.pointerType !== 'mouse') return;
    mx.set((e.clientX - (r.left + r.width / 2)) * magnetic);
    my.set((e.clientY - (r.top + r.height / 2)) * magnetic * 1.2);
  };
  const reset = () => { mx.set(0); my.set(0); setHover(false); };

  const Comp = as === 'a' ? motion.a : motion.button;

  return (
    <Comp
      ref={ref}
      style={{ x, y }}
      onPointerEnter={() => setHover(true)}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      whileTap={{ scale: 0.97 }}
      className={cn(
        'group relative isolate inline-flex select-none items-center justify-center overflow-hidden rounded-full font-medium tracking-[-0.005em] whitespace-nowrap',
        'transition-[border-color,box-shadow,opacity] duration-300 disabled:pointer-events-none disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {/* specular highlight */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 -z-10 -ml-16 -mt-16 size-32 rounded-full"
        style={{
          x: lx,
          y: ly,
          background:
            variant === 'primary'
              ? 'radial-gradient(closest-side, rgba(255,255,255,.38), rgba(255,255,255,0))'
              : 'radial-gradient(closest-side, color-mix(in srgb, var(--accent) 22%, transparent), transparent)',
        }}
        animate={{ opacity: hover ? 1 : 0 }}
        transition={{ duration: 0.35 }}
      />
      {/* static top sheen — the lit edge */}
      <span aria-hidden className="pointer-events-none absolute inset-x-3 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent opacity-60" />
      <motion.span style={{ x: labelX, y: labelY }} className="relative flex items-center gap-2.5">
        {dot && <span className="rec-dot" aria-hidden />}
        {children}
      </motion.span>
    </Comp>
  );
});

export default SpecularButton;
