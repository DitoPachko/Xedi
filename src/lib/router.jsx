import { createContext, useCallback, useContext, useEffect, useState } from 'react';

/**
 * Hash router. Routes are plain hash names so they survive any host:
 *   (empty)              → home
 *   #creator-<slug>      → creator profile
 *   #login #signup       → account pages
 *   #studio              → Creator Studio (signed in)
 *   #admin               → moderation (admins)
 *   #shortlist           → the visitor's saved photographers
 *   #list-<a>--<b>       → a shortlist someone shared
 *   #about #terms #privacy #pricing
 *
 * On the real site (photohub.ge, *.vercel.app) a profile lives at a clean
 * address, photohub.ge/<username>: the server answers it (vercel.json), and
 * the address bar is kept tidy here with history.replaceState.
 */
const RouterContext = createContext(null);
const PAGES = ['login', 'signup', 'reset', 'new-password', 'studio', 'admin', 'shortlist', 'about', 'terms', 'privacy', 'pricing'];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Sections of the home page an address may point at (#work, #creators…). */
const SECTIONS = ['top', 'work', 'feed', 'feed-top', 'creators', 'join'];

export const CLEAN_URLS = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && (
  import.meta.env.VITE_CLEAN_URLS === '1' || /(^|\.)photohub\.ge$/.test(location.hostname) || location.hostname.endsWith('.vercel.app'));

function parseHash(h) {
  const b = h.match(/^photographers\/([a-z]+)(?:\/([a-z]+))?\/?$/);
  if (b) return { name: 'browse', cat: b[1], city: b[2] ?? null };
  const m = h.match(/^creator-([a-z0-9-]+)$/);
  if (m) return { name: 'creator', slug: m[1] };
  const sl = h.match(/^list-([a-z0-9-]+)$/);
  if (sl) return { name: 'sharedList', slugs: sl[1].split('--').filter(Boolean) };
  if (PAGES.includes(h)) return { name: h };
  return null;
}

function parse() {
  const h = location.hash.replace(/^#/, '');
  const r = parseHash(h);
  if (r) return r;
  if (CLEAN_URLS && !h) {
    const p = decodeURIComponent(location.pathname).replace(/^\/+|\/+$/g, '');
    if (SLUG.test(p)) return { name: 'creator', slug: p };
    if (p.startsWith('photographers/')) return parseHash(p) ?? { name: 'notFound' };
  }
  // A plain word that is neither a page nor a home section: a wrong address.
  if (/^[a-z][a-z0-9-]*$/.test(h) && !SECTIONS.includes(h)) return { name: 'notFound' };
  return { name: 'home', anchor: h || null };
}

/** The tidy address for a route: /<slug> for a profile, /#page for the rest. */
function cleanUrl(route) {
  const hash = location.hash.replace(/^#$/, '');
  const path = route.name === 'creator' ? `/${route.slug}` : route.name === 'browse' ? browsePath(route.cat, route.city) : '/';
  return path + location.search + (route.name === 'creator' || route.name === 'browse' ? '' : hash);
}

function tidy(route) {
  if (!CLEAN_URLS) return;
  const want = cleanUrl(route);
  if (want !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', want);
}

export const profileHref = slug => `#creator-${slug}`;
/** Photographers of one genre, optionally in one city: /photographers/wedding/tbilisi */
const browsePath = (cat, city) => `/photographers/${cat}${city ? `/${city}` : ''}`;
export const browseHref = (cat, city) => `#${browsePath(cat, city).slice(1)}`;
/** Slugs never contain "--", so a double hyphen separates them. */
export const listHref = slugs => `#list-${slugs.join('--')}`;

export function RouterProvider({ children }) {
  const [route, setRoute] = useState(() => { const r = parse(); tidy(r); return r; });

  useEffect(() => {
    const sync = () => { const r = parse(); tidy(r); setRoute(r); };
    addEventListener('hashchange', sync);
    addEventListener('popstate', sync);
    return () => { removeEventListener('hashchange', sync); removeEventListener('popstate', sync); };
  }, []);

  const navigate = useCallback(hash => {
    if (CLEAN_URLS) {
      const r = parseHash(hash.replace(/^#/, '')) ?? { name: 'home' };
      const url = r.name === 'creator' ? `/${r.slug}` : r.name === 'browse' ? browsePath(r.cat, r.city) : `/${hash}`;
      if (url !== location.pathname + location.hash) history.pushState(null, '', url);
      setRoute(parse());
      return;
    }
    if (hash === location.hash || (hash === '' && !location.hash)) { setRoute(parse()); return; }
    location.hash = hash;
  }, []);

  return <RouterContext.Provider value={{ route, navigate }}>{children}</RouterContext.Provider>;
}

export const useRouter = () => useContext(RouterContext);
