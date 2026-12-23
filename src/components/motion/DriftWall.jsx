import { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion';

/**
 * DriftWall — an endless, 3D-tilted wall of photographs.
 *
 * - Each column drifts on its own speed, alternating direction, wrapping seamlessly
 *   (content is rendered twice and the offset is wrapped by one set's height).
 * - Scroll velocity and pointer velocity both feed a "boost" that speeds the drift,
 *   then eases back — the wall feels like it has mass.
 * - The plane tilts toward the pointer (parallax) on a spring.
 * - Pauses when off-screen; static under prefers-reduced-motion.
 */
export default function DriftWall({ items: all, columns: wide = 6, baseSpeed = 22, tilt = { x: 22, z: -12 }, className }) {
  const root = useRef(null);
  // Phones get a lighter wall: fewer columns and photos (it sits faint behind the text there).
  const phone = typeof innerWidth !== 'undefined' && innerWidth < 768;
  const columns = phone ? 4 : wide;
  const items = useMemo(() => all.slice(0, phone ? 20 : 42), [all, phone]);
  // Start after the page has painted and settled, then fade in: the first screen never waits for it.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const idle = window.requestIdleCallback ?? (fn => setTimeout(fn, 300));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const id = idle(() => setReady(true), { timeout: 1200 });
    return () => cancel(id);
  }, []);
  const inView = useInView(root, { margin: '20% 0px' });
  const reduce = useReducedMotion();

  // distribute items round-robin, rotating the start so columns differ
  const cols = useMemo(() => {
    const out = Array.from({ length: columns }, () => []);
    const n = items.length;
    if (!n) return [];
    for (let c = 0; c < columns; c++) {
      for (let k = 0; k < Math.ceil(n / columns) + 3; k++) out[c].push(items[(c * 5 + k * columns + c) % n]);
    }
    return out;
  }, [items, columns]);

  // --- velocity boost (scroll + pointer)
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const pointerBoost = useRef(0);
  const lastPointer = useRef(null);
  const boost = useRef(0);

  // --- pointer parallax
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const spring = { stiffness: 50, damping: 18, mass: 1 };
  const rotateX = useSpring(useTransform(py, v => tilt.x - v * 6), spring);
  const rotateY = useSpring(useTransform(px, v => v * 8), spring);
  const shiftX = useSpring(useTransform(px, v => v * -30), spring);

  useEffect(() => {
    if (reduce) return;
    const onMove = e => {
      px.set(e.clientX / innerWidth - 0.5);
      py.set(e.clientY / innerHeight - 0.5);
      if (lastPointer.current) {
        const d = Math.hypot(e.clientX - lastPointer.current[0], e.clientY - lastPointer.current[1]);
        pointerBoost.current = Math.min(pointerBoost.current + d / 220, 2.5);
      }
      lastPointer.current = [e.clientX, e.clientY];
    };
    addEventListener('pointermove', onMove, { passive: true });
    return () => removeEventListener('pointermove', onMove);
  }, [reduce, px, py]);

  // one clock drives every column
  const offsets = useRef(cols.map(() => 0));
  const colRefs = useRef([]);
  const speeds = useMemo(() => cols.map((_, i) => (0.75 + ((i * 37) % 10) / 20) * (i % 2 ? 1 : -1)), [cols]);

  // Column heights, measured when they change (not on every frame).
  const heights = useRef([]);
  useEffect(() => {
    if (!ready) return undefined;
    const ro = new ResizeObserver(() => colRefs.current.forEach((el, i) => { if (el) heights.current[i] = el.scrollHeight; }));
    colRefs.current.forEach(el => el && ro.observe(el));
    return () => ro.disconnect();
  }, [ready, cols]);

  useAnimationFrame((_, delta) => {
    if (!ready || reduce || !inView || document.hidden) return;
    const dt = Math.min(delta, 50) / 1000;
    const target = Math.min(Math.abs(scrollVelocity.get()) / 900, 4) + pointerBoost.current;
    boost.current += (target - boost.current) * Math.min(1, dt * 4);   // ease toward target
    pointerBoost.current *= Math.pow(0.08, dt);                         // decay

    colRefs.current.forEach((el, i) => {
      if (!el) return;
      const half = (heights.current[i] ?? 0) / 2;
      if (!half) return;
      let y = offsets.current[i] + speeds[i] * baseSpeed * (1 + boost.current) * dt;
      y = ((y % half) + half) % half;                 // wrap into [0, half)
      offsets.current[i] = y;
      el.style.transform = `translate3d(0, ${-y}px, 0)`;
    });
  });

  return (
    // Layers: this wall never depends on the theme (no theme colours, shadows or opacity on it), so a theme
    // switch or a scroll only moves it and never repaints it. Fading it is done by a veil above it (see Hero).
    // Opacity is set only while it fades in: opacity on a 3D wall makes the browser redraw it as one picture.
    <div ref={root} aria-hidden style={{ contain: 'strict' }} className={`pointer-events-none absolute inset-0 overflow-hidden [perspective:1400px] ${ready ? 'animate-[wall-in_1.4s_ease-out]' : 'opacity-0'} ${className ?? ''}`}>
      {ready && (
      <motion.div
        className="absolute left-[-25%] top-[-45%] flex h-[190%] w-[150%] gap-3 sm:gap-4 [transform-style:preserve-3d]"
        style={{ rotateX, rotateY, rotateZ: tilt.z, x: shiftX }}
      >
        {cols.map((col, i) => (
          <div key={i} className="min-w-0 flex-1 overflow-visible">
            <div ref={el => (colRefs.current[i] = el)} className="flex flex-col gap-3 will-change-transform sm:gap-4">
              {[...col, ...col].map((item, k) => (
                <div
                  key={k}
                  className="rounded-[6px] bg-[#8080801f]"
                  style={{ aspectRatio: `${item.w} / ${item.h}` }}
                >
                  {/* all loaded up front: a photo drifting into view never has to load mid-motion */}
                  <img
                    src={item.thumb}
                    alt=""
                    decoding="async"
                    draggable="false"
                    className="h-full w-full rounded-[6px] object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </motion.div>
      )}
    </div>
  );
}
