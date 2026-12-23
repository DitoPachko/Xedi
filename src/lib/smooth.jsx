import { createContext, useContext, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/**
 * Lenis inertial scrolling for wheels and trackpads. Touch screens keep the phone's own
 * scrolling (Lenis leaves touch alone by default). Off entirely under prefers-reduced-motion.
 */
const LenisContext = createContext(null);

export function SmoothScroll({ children }) {
  const [lenis, setLenis] = useState(null);
  const raf = useRef(0);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const instance = new Lenis({ duration: 1.1, easing: t => 1 - Math.pow(1 - t, 4), smoothWheel: true });
    const loop = time => { instance.raf(time); raf.current = requestAnimationFrame(loop); };
    raf.current = requestAnimationFrame(loop);
    setLenis(instance);
    return () => { cancelAnimationFrame(raf.current); instance.destroy(); setLenis(null); };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

export const useLenis = () => useContext(LenisContext);

/**
 * Scrolls to a selector: a smooth glide for in-page buttons; with { instant: true } a jump,
 * used when arriving from another page (no long glide over a page that is still drawing).
 * If the target isn't on the page yet (a page still mounting), it waits for it briefly.
 */
export function useScrollTo() {
  const lenis = useLenis();
  return (target, offset = -88, { instant = false } = {}) => {
    let tries = 0;
    const go = () => {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (!el) { if (tries++ < 90) requestAnimationFrame(go); return; }
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY + offset);
      if (lenis) {
        lenis.resize(); // the page height may have just changed (route switch, tab change)
        lenis.scrollTo(top, instant ? { immediate: true, force: true } : { duration: 1.2 });
      } else {
        window.scrollTo({ top, behavior: instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      }
    };
    go();
  };
}
