import { createContext, useCallback, useContext, useEffect, useState } from 'react';

/**
 * Router.
 *
 * On the real site (photohub.ge, *.vercel.app) every page has a plain address,
 * with no "#":
 *   /                     → home (sections are scrolled to; the address stays /)
 *   /<username>           → a photographer's page
 *   /studio /pricing /login /signup /reset /new-password /admin /shortlist
 *   /about /terms /privacy
 *   /shortlist?list=a--b  → a shortlist someone shared
 *   /photographers/<genre>[/<city>]
 * The server answers these (vercel.json). Older "#page" addresses (emails,
 * the bank's return link, Google sign-in) still work and are tidied at once.
 *
 * Anywhere else (a file opened locally, the dev server) the same routes live
 * in the hash: #studio, #creator-<slug>, #photographers/wedding…
 *
 * Links in the app are written as "/studio" or "#creator-<slug>"; on the real
 * site a click on any of them is caught here and becomes a plain address.
 */
const RouterContext = createContext(null);
const PAGES = ['login', 'signup', 'reset', 'new-password', 'studio', 'admin', 'shortlist', 'about', 'terms', 'privacy', 'pricing'];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Sections of the home page an address may point at (#work, #creators…). */
const SECTIONS = ['top', 'work', 'feed', 'feed-top', 'creators', 'join'];
/** Sign-in and password-reset callbacks put tokens in the hash; those are not routes. */
const AUTH_HASH = /(^|&)(access_token|refresh_token|error|error_description|code|type)=/;

export const CLEAN_URLS = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && (
  import.meta.env.VITE_CLEAN_URLS === '1' || /(^|\.)photohub\.ge$/.test(location.hostname) || location.hostname.endsWith('.vercel.app'));

/** A route from the app's own link form ("studio", "creator-x", "photographers/wedding"…). */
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
  const token = AUTH_HASH.test(h);
  const r = token ? null : parseHash(h);
  if (r) return r;
  if (CLEAN_URLS) {
    const p = decodeURIComponent(location.pathname).replace(/^\/+|\/+$/g, '');
    if (p === 'shortlist') {
      const list = new URLSearchParams(location.search).get('list');
      if (list && /^[a-z0-9-]+$/.test(list)) return { name: 'sharedList', slugs: list.split('--').filter(Boolean) };
    }
    if (PAGES.includes(p)) return { name: p };
    if (SLUG.test(p)) return { name: 'creator', slug: p };
    if (p.startsWith('photographers/')) return parseHash(p) ?? { name: 'notFound' };
    if (p && p !== 'index.html') return { name: 'notFound' };
  }
  if (token) return { name: 'home', anchor: null };
  // A plain word that is neither a page nor a home section: a wrong address.
  if (/^[a-z][a-z0-9-]*$/.test(h) && !SECTIONS.includes(h)) return { name: 'notFound' };
  return { name: 'home', anchor: h || null };
}

/** The plain address of a route (real site). */
export function pathOf(route) {
  switch (route.name) {
    case 'home': return '/';
    case 'creator': return `/${route.slug}`;
    case 'browse': return `/photographers/${route.cat}${route.city ? `/${route.city}` : ''}`;
    case 'sharedList': return `/shortlist?list=${route.slugs.join('--')}`;
    case 'notFound': return null;
    default: return `/${route.name}`;
  }
}

/** On the real site: swap a "#page" address for the plain one, keeping ?query (e.g. the bank's ?pay=). */
function tidy(route) {
  if (!CLEAN_URLS) return;
  if (AUTH_HASH.test(location.hash.replace(/^#/, ''))) return;      // let sign-in finish first
  const path = pathOf(route);
  if (!path) return;
  const [p, q] = path.split('?');
  const want = p + (q ? `?${q}` : location.search);
  if (want !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', want);
}

export const profileHref = slug => (CLEAN_URLS ? `/${slug}` : `#creator-${slug}`);
/** Slugs never contain "--", so a double hyphen separates them. */
export const listHref = slugs => (CLEAN_URLS ? `/shortlist?list=${slugs.join('--')}` : `#list-${slugs.join('--')}`);
/** Photographers of one genre, optionally in one city: /photographers/wedding/tbilisi */
export const browseHref = (cat, city) => `${CLEAN_URLS ? '/' : '#'}photographers/${cat}${city ? `/${city}` : ''}`;

/** Any link the app writes ("/studio", "/nika", "#creator-nika", "#work") → a route. */
function routeOf(target) {
  if (target.startsWith('/')) {
    const [p, q] = target.slice(1).split('?');
    if (p === 'shortlist' && q) {
      const list = new URLSearchParams(q).get('list');
      if (list) return { name: 'sharedList', slugs: list.split('--').filter(Boolean) };
    }
    if (!p) return { name: 'home', anchor: null };
    return parseHash(p) ?? (SLUG.test(p) ? { name: 'creator', slug: p } : { name: 'notFound' });
  }
  const h = target.replace(/^#/, '');
  if (!h) return { name: 'home', anchor: null };
  return parseHash(h) ?? (SECTIONS.includes(h) ? { name: 'home', anchor: h } : { name: 'notFound' });
}

export function RouterProvider({ children }) {
  const [route, setRoute] = useState(() => { const r = parse(); tidy(r); return r; });

  const navigate = useCallback(target => {
    target = target || '';
    if (CLEAN_URLS) {
      const r = routeOf(target);
      // a page's own options ride along ("/pricing?to=max"); a shared list already has its own
      const q = target.startsWith('/') && r.name !== 'sharedList' ? target.split('?')[1] : '';
      const path = pathOf(r) && pathOf(r) + (q ? `?${q}` : '');
      if (path && path !== location.pathname + location.search) history.pushState(null, '', path);
      setRoute(r);
      return;
    }
    // hash addresses: options go before the hash (?to=max#pricing)
    const [bare, opts] = target.startsWith('/') ? target.split('?') : [target];
    if (opts) { history.pushState(null, '', `${location.pathname}?${opts}#${bare.slice(1)}`); setRoute(parse()); return; }
    const hash = target.startsWith('/') ? `#${target.slice(1)}` : target;
    if (hash === location.hash || (hash === '' && !location.hash)) { setRoute(parse()); return; }
    location.hash = hash;
  }, []);

  useEffect(() => {
    const sync = () => { const r = parse(); tidy(r); setRoute(r); };
    addEventListener('hashchange', sync);
    addEventListener('popstate', sync);
    return () => { removeEventListener('hashchange', sync); removeEventListener('popstate', sync); };
  }, []);

  // A click on any in-app link ("/studio", "#creators") is handled here: no reload,
  // and on the real site no "#" in the address.
  useEffect(() => {
    const onClick = e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const href = a.getAttribute('href');
      if (!href || !/^[#/](?!\/)/.test(href) || href.startsWith('/api') || /\.[a-z0-9]{2,4}(\?|$)/i.test(href)) return;
      e.preventDefault();
      navigate(href);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [navigate]);

  return <RouterContext.Provider value={{ route, navigate }}>{children}</RouterContext.Provider>;
}

export const useRouter = () => useContext(RouterContext);
