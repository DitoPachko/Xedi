/**
 * Scrolling is the browser's own (no scroll library): it follows each phone's and
 * trackpad's native feel and refresh rate, and costs nothing per frame.
 * The two exports keep their old names so callers stay the same.
 */
export function SmoothScroll({ children }) {
  return children;
}

/** No scroll library any more; kept for callers that used to pause it. */
export const useLenis = () => null;

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Scrolls to a selector. In-page buttons glide there (the browser's own smooth scroll);
 * with { instant: true } it jumps, used when arriving from another page.
 * If the target isn't on the page yet (a page still mounting), it waits for it briefly.
 */
export function useScrollTo() {
  return (target, offset = -88, { instant = false } = {}) => {
    let tries = 0;
    const go = () => {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (!el) { if (tries++ < 90) requestAnimationFrame(go); return; }
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY + offset);
      window.scrollTo({ top, behavior: instant || reduce() ? 'instant' : 'smooth' });
    };
    go();
  };
}
