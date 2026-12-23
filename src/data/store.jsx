import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toCreator } from '../lib/backend/shape';
import { useAuth } from '../lib/auth';

/**
 * The catalogue the public site renders: every creator approved in the database. The signed-in creator's own page
 * is also reachable by slug (as a preview) before it is approved, but it
 * never shows up in lists until then.
 */
const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const { backend, user } = useAuth();
  const [live, setLive] = useState([]);
  const [own, setOwn] = useState(null);
  const [loaded, setLoaded] = useState(false);       // the database has answered at least once

  const load = useCallback(async () => {
    if (!backend) return;
    try {
      const rows = await backend.listPublished();
      setLive(rows.map(r => toCreator(r.profile, r.works)).filter(c => c.slug));
    } catch { /* keep what we have */ }
    setLoaded(true);
    try {
      const mine = user ? await backend.getOwnBundle() : null;
      setOwn(mine && !mine.profile.is_admin ? toCreator(mine.profile, mine.works) : null);
    } catch { setOwn(null); }
  }, [backend, user]);

  useEffect(() => { load(); }, [load]);
  // No database at all (or it never answers): stop waiting after a few seconds.
  useEffect(() => { const id = setTimeout(() => setLoaded(true), 5000); return () => clearTimeout(id); }, []);
  useEffect(() => backend?.subscribe(load), [backend, load]);

  const value = useMemo(() => {
    const listed = live.filter(c => c.cover);           // a creator needs at least one visible work
    // Max photographers come first in the list, and a few of their photos lead the feed.
    const first = c => (c.plan === 'max' ? 0 : 1);
    const creators = listed.map((c, i) => [c, i]).sort((a, b) => first(a[0]) - first(b[0]) || a[1] - b[1]).map(([c]) => c);
    // The feed shows a handful of each photographer's photos (their whole work is on their
    // page), picked across their albums, and photographers take turns - so one big upload
    // never fills the feed. The order is random per visit and stays put while browsing.
    const picks = new Map(creators.map(c => [c.id ?? c.slug, feedPicks(c)]));
    const pickOf = c => picks.get(c.id ?? c.slug);
    const lead = roundRobin(creators.filter(c => c.plan === 'max').map(c => pickOf(c).slice(0, BOOSTED)));
    const leadIds = new Set(lead.map(w => w.id));
    const works = [...lead, ...roundRobin(shuffled(creators, c => c.slug).map(c => pickOf(c).filter(w => !leadIds.has(w.id))))];
    const total = listed.reduce((n, c) => n + c.works.length, 0);
    const bySlug = new Map(creators.map(c => [c.slug, c]));
    if (own && !bySlug.has(own.slug)) { own.preview = true; bySlug.set(own.slug, own); }
    // Front page: the admin's picks and Max photographers lead; other photographers fill in.
    const picked = [...creators.filter(c => c.featured), ...creators.filter(c => c.plan === 'max' && !c.featured)];
    const spotlight = [...picked, ...creators.filter(c => !picked.includes(c))].slice(0, Math.max(SPOT_MIN, Math.min(picked.length, SPOT_MAX)));
    const shots = works.filter(w => w.featured);
    const upClose = [...shots, ...roundRobin(creators.map(c => c.works)).filter(w => !shots.includes(w))].slice(0, CLOSE_N);
    return {
      creators,
      works,
      total,
      spotlight,
      upClose,
      creatorBySlug: slug => bySlug.get(slug),
      loaded,
      reload: load,
      track: (creator, kind) => { if (creator.fromDb && backend) backend.track(creator.id, kind).catch(() => {}); },
    };
  }, [live, own, load, backend, loaded]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

/** A random order that is the same for the whole visit (seeded once per page load). */
const SEED = Math.floor(Math.random() * 2 ** 31);
function rank(id) {
  let h = SEED ^ 0x9e3779b9;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x5bd1e995) ^ (h >>> 15);
  return (h ^ (h >>> 13)) >>> 0;
}
const shuffled = (list, key = w => w.id) => list.map(w => [rank(String(key(w))), w]).sort((a, b) => a[0] - b[0]).map(([, w]) => w);

/** How many of a photographer's photos the main feed shows, by plan. */
const FEED_PER = { free: 6, pro: 8, studio: 8, max: 12 };
/**
 * A photographer's feed photos: admin picks and the cover first, then taking turns
 * between their albums (each album in a random order), up to the plan's number.
 */
function feedPicks(c) {
  const n = FEED_PER[c.plan] ?? FEED_PER.free;
  const first = [...c.works.filter(w => w.featured), ...(c.cover ? [c.cover] : [])];
  const seen = new Set(first.map(w => w.id));
  const byAlbum = new Map();
  for (const w of c.works) {
    if (seen.has(w.id)) continue;
    const k = w.albumId ?? '-';
    if (!byAlbum.has(k)) byAlbum.set(k, []);
    byAlbum.get(k).push(w);
  }
  const rest = roundRobin(shuffled([...byAlbum.keys()], k => k).map(k => shuffled(byAlbum.get(k))));
  return [...new Map([...first, ...rest].map(w => [w.id, w])).values()].slice(0, n);
}

/** Spotlight: at least 4 cards, up to 6 real ones. Up close: 7 photos. */
const SPOT_MIN = 4;
const SPOT_MAX = 6;
const CLOSE_N = 7;

/** How many photos of each Max photographer lead the feed. */
const BOOSTED = 4;
/** [[a1, a2], [b1]] → [a1, b1, a2]: so no single photographer fills the top. */
function roundRobin(lists) {
  const out = [];
  for (let i = 0; lists.some(l => i < l.length); i++) lists.forEach(l => { if (i < l.length) out.push(l[i]); });
  return out;
}

export const useCatalog = () => useContext(CatalogContext);
