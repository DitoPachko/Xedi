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
    const lead = roundRobin(creators.filter(c => c.plan === 'max').map(c => c.works.slice(0, BOOSTED)));
    const leadIds = new Set(lead.map(w => w.id));
    // The rest of the feed is mixed: a random order per visit, so it never reads as one
    // photographer's album after another (and stays put while the visitor browses).
    const works = [...lead, ...shuffled(listed.flatMap(c => c.works).filter(w => !leadIds.has(w.id)))];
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
const shuffled = list => list.map(w => [rank(String(w.id)), w]).sort((a, b) => a[0] - b[0]).map(([, w]) => w);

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
