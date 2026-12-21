import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CREATORS, WORKS } from './catalog';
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

  const load = useCallback(async () => {
    if (!backend) return;
    try {
      const rows = await backend.listPublished();
      setLive(rows.map(r => toCreator(r.profile, r.works)).filter(c => c.slug));
    } catch { /* keep what we have */ }
    try {
      const mine = user ? await backend.getOwnBundle() : null;
      setOwn(mine && !mine.profile.is_admin ? toCreator(mine.profile, mine.works) : null);
    } catch { setOwn(null); }
  }, [backend, user]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => backend?.subscribe(load), [backend, load]);

  const value = useMemo(() => {
    const listed = live.filter(c => c.cover);           // a creator needs at least one visible work
    const all = [...CREATORS, ...listed];
    // Max photographers come first in the list, and a few of their photos lead the feed.
    const first = c => (c.plan === 'max' ? 0 : 1);
    const creators = all.map((c, i) => [c, i]).sort((a, b) => first(a[0]) - first(b[0]) || a[1] - b[1]).map(([c]) => c);
    const lead = roundRobin(creators.filter(c => c.plan === 'max').map(c => c.works.slice(0, BOOSTED)));
    const leadIds = new Set(lead.map(w => w.id));
    const works = [...lead, ...[...listed.flatMap(c => c.works), ...WORKS].filter(w => !leadIds.has(w.id))];
    const bySlug = new Map(creators.map(c => [c.slug, c]));
    if (own && !bySlug.has(own.slug)) { own.preview = true; bySlug.set(own.slug, own); }
    return {
      creators,
      works,
      creatorBySlug: slug => bySlug.get(slug),
      reload: load,
      track: (creator, kind) => { if (creator.fromDb && backend) backend.track(creator.id, kind).catch(() => {}); },
    };
  }, [live, own, load, backend]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

/** How many photos of each Max photographer lead the feed. */
const BOOSTED = 4;
/** [[a1, a2], [b1]] → [a1, b1, a2]: so no single photographer fills the top. */
function roundRobin(lists) {
  const out = [];
  for (let i = 0; lists.some(l => i < l.length); i++) lists.forEach(l => { if (i < l.length) out.push(l[i]); });
  return out;
}

export const useCatalog = () => useContext(CatalogContext);
