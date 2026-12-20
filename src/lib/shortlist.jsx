import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * A visitor's shortlist of photographers. No account: it lives in this
 * browser (localStorage) and can be shared as a link (#list-a--b--c).
 */
const KEY = 'khedi:shortlist';
const ShortlistContext = createContext(null);

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter(s => typeof s === 'string') : [];
  } catch { return []; }
}

export function ShortlistProvider({ children }) {
  const [slugs, setSlugs] = useState(read);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(slugs)); } catch { /* private mode */ }
  }, [slugs]);

  // keep several open tabs in step
  useEffect(() => {
    const onStorage = e => { if (e.key === KEY) setSlugs(read()); };
    addEventListener('storage', onStorage);
    return () => removeEventListener('storage', onStorage);
  }, []);

  const has = useCallback(slug => slugs.includes(slug), [slugs]);
  const toggle = useCallback(slug => setSlugs(s => (s.includes(slug) ? s.filter(x => x !== slug) : [...s, slug])), []);
  const addAll = useCallback(list => setSlugs(s => [...s, ...list.filter(x => !s.includes(x))]), []);
  const remove = useCallback(slug => setSlugs(s => s.filter(x => x !== slug)), []);
  const clear = useCallback(() => setSlugs([]), []);

  const value = useMemo(() => ({ slugs, has, toggle, addAll, remove, clear }), [slugs, has, toggle, addAll, remove, clear]);
  return <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>;
}

export const useShortlist = () => useContext(ShortlistContext);
