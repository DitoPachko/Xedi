import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CREATORS, SPOTLIGHT, UP_CLOSE, WORKS } from './catalog';
import { toCreator } from '../lib/backend/shape';
import { useAuth } from '../lib/auth';

/**
 * The catalogue the public site renders: the curated sample creators plus
 * every creator approved in the database. The signed-in creator's own page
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
    const samples = withoutReplaced(CREATORS, WORKS, listed.flatMap(c => c.works));
    const all = [...samples.creators, ...listed];
    // Max photographers come first in the list, and a few of their photos lead the feed.
    const first = c => (c.plan === 'max' ? 0 : 1);
    const creators = all.map((c, i) => [c, i]).sort((a, b) => first(a[0]) - first(b[0]) || a[1] - b[1]).map(([c]) => c);
    const lead = roundRobin(creators.filter(c => c.plan === 'max').map(c => c.works.slice(0, BOOSTED)));
    const leadIds = new Set(lead.map(w => w.id));
    const works = [...lead, ...[...listed.flatMap(c => c.works), ...samples.works].filter(w => !leadIds.has(w.id))];
    // Sample pages stay reachable by link (the showcase sections point at them), just not listed.
    const bySlug = new Map([...CREATORS, ...creators].map(c => [c.slug, c]));
    if (own && !bySlug.has(own.slug)) { own.preview = true; bySlug.set(own.slug, own); }
    // Front page: Max photographers and the admin's picks lead; samples fill the rest.
    const picked = [...listed.filter(c => c.featured), ...creators.filter(c => c.fromDb && c.plan === 'max' && !c.featured)].slice(0, SPOT_MAX);
    const spotlight = [...picked, ...SPOTLIGHT.filter(c => !picked.some(p => p.slug === c.slug))].slice(0, Math.max(SPOT_MIN, picked.length));
    const shots = listed.flatMap(c => c.works.filter(w => w.featured)).slice(0, CLOSE_N);
    const upClose = [...shots, ...UP_CLOSE].slice(0, CLOSE_N);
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

/**
 * Sample content steps aside as real content arrives: every real photo takes the place of one
 * sample photo in its main category (the last ones go first). A sample photographer with no
 * photos left leaves the list too.
 */
export function withoutReplaced(creators, works, real) {
  const due = {};
  real.forEach(w => { const c = w.categories?.[0]; if (c) due[c] = (due[c] ?? 0) + 1; });
  const gone = new Set();
  for (let i = works.length - 1; i >= 0; i--) {
    const c = works[i].categories[0];
    if (due[c] > 0) { gone.add(works[i].id); due[c] -= 1; }
  }
  if (!gone.size) return { creators, works };
  return {
    works: works.filter(w => !gone.has(w.id)),
    creators: creators
      .map(c => {
        if (!c.works.some(w => gone.has(w.id))) return c;
        const left = c.works.filter(w => !gone.has(w.id));
        return { ...c, works: left, cover: gone.has(c.cover?.id) ? left[0] : c.cover };
      })
      .filter(c => c.works.length),
  };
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
