import { createContext, useCallback, useContext, useEffect, useState } from 'react';

/**
 * Minimal hash router. Routes are plain hash names so they survive any host:
 *   (empty)              → home
 *   #creator-<slug>      → creator profile
 *   #login #signup       → account pages
 *   #studio              → Creator Studio (signed in)
 *   #admin               → moderation (admins)
 *   #story-<id>          → a photo story
 *   #shortlist           → the visitor's saved photographers
 *   #list-<a>--<b>       → a shortlist someone shared
 *   #about #terms #privacy
 * Swap for react-router once the app has a server that handles real paths.
 */
const RouterContext = createContext(null);
const PAGES = ['login', 'signup', 'studio', 'admin', 'shortlist', 'about', 'terms', 'privacy'];

function parse(hash) {
  const h = hash.replace(/^#/, '');
  const m = h.match(/^creator-([a-z0-9-]+)$/);
  if (m) return { name: 'creator', slug: m[1] };
  const st = h.match(/^story-([a-z0-9-]+)$/);
  if (st) return { name: 'story', id: st[1] };
  const sl = h.match(/^list-([a-z0-9-]+)$/);
  if (sl) return { name: 'sharedList', slugs: sl[1].split('--').filter(Boolean) };
  if (PAGES.includes(h)) return { name: h };
  return { name: 'home', anchor: h || null };
}

export const profileHref = slug => `#creator-${slug}`;
export const storyHref = id => `#story-${id}`;
/** Slugs never contain "--", so a double hyphen separates them. */
export const listHref = slugs => `#list-${slugs.join('--')}`;

export function RouterProvider({ children }) {
  const [route, setRoute] = useState(() => parse(location.hash));

  useEffect(() => {
    const onHash = () => setRoute(parse(location.hash));
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback(hash => {
    if (hash === location.hash || (hash === '' && !location.hash)) { setRoute(parse(hash)); return; }
    location.hash = hash;
  }, []);

  return <RouterContext.Provider value={{ route, navigate }}>{children}</RouterContext.Provider>;
}

export const useRouter = () => useContext(RouterContext);
