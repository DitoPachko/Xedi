import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext(null);
const KEY = 'khedi:theme';

let busy = false;
const current = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(current); // set before paint by the inline script in index.html

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0B0C0E' : '#F4F2EE');
  }, [theme]);

  /** Switches theme with a circular darkroom-iris reveal from the click point. */
  const toggle = useCallback(event => {
    const next = current() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;
    // Phones: the browser's page-snapshot iris makes phones pause, so a light one is drawn by hand instead.
    // A plain circle in the new paper colour grows from the button and covers the screen; under that cover
    // the theme switches (unseen); then the cover fades away. Only a flat colour ever animates.
    if (!reduce && matchMedia('(hover: none)').matches) {
      if (busy) return;
      busy = true;
      const x = event?.clientX ?? innerWidth - 40;
      const y = event?.clientY ?? 40;
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const veil = document.createElement('div');
      veil.setAttribute('aria-hidden', 'true');
      veil.style.cssText = `position:fixed;inset:0;z-index:2147483646;pointer-events:none;background:${next === 'dark' ? '#0B0C0E' : '#F4F2EE'};clip-path:circle(0px at ${x}px ${y}px)`;
      document.body.appendChild(veil);
      const grow = veil.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 420, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
      grow.finished.then(() => {
        root.classList.add('theme-swap');
        flushSync(() => setTheme(next));
        root.dataset.theme = next;
        // two frames later the new colours are painted under the cover; then it fades out
        requestAnimationFrame(() => requestAnimationFrame(() => {
          root.classList.remove('theme-swap');
          const fade = veil.animate({ opacity: [1, 0] }, { duration: 380, easing: 'ease-out', fill: 'forwards' });
          fade.finished.then(() => { veil.remove(); busy = false; });
        }));
      });
      return;
    }
    // Colours switch in one step (no per-element colour transitions), then transitions come back.
    root.classList.add('theme-swap');
    const release = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-swap')));
    if (!document.startViewTransition || reduce) { flushSync(() => setTheme(next)); root.dataset.theme = next; release(); return; }

    const x = event?.clientX ?? innerWidth / 2;
    const y = event?.clientY ?? 0;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => {
      flushSync(() => setTheme(next));
      document.documentElement.dataset.theme = next;
    });
    vt.finished.finally(release);
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  }, []);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
