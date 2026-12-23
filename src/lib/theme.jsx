import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext(null);
const KEY = 'khedi:theme';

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
        { duration: matchMedia('(hover: none)').matches ? 560 : 650, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  }, []);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
