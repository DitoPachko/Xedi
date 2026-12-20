import { createContext, useContext, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/** Lenis inertial scrolling. Off entirely under prefers-reduced-motion. */
const LenisContext = createContext(null);

export function SmoothScroll({ children }) {
  const [lenis, setLenis] = useState(null);
  const raf = useRef(0);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const instance = new Lenis({ duration: 1.15, easing: t => 1 - Math.pow(1 - t, 4), smoothWheel: true });
    const loop = time => { instance.raf(time); raf.current = requestAnimationFrame(loop); };
    raf.current = requestAnimationFrame(loop);
    setLenis(instance);
    return () => { cancelAnimationFrame(raf.current); instance.destroy(); setLenis(null); };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

export const useLenis = () => useContext(LenisContext);

/** Scrolls to a selector with Lenis when available, natively otherwise. */
export function useScrollTo() {
  const lenis = useLenis();
  return (target, offset = -88) => {
    if (lenis) {
      lenis.resize();          // page height may have just changed (route switch, tab change)
      lenis.scrollTo(target, { offset, duration: 1.4 });
    }
    else document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
  };
}
