import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CREATORS, STORIES, WORKS } from './catalog';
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
      setLive(rows.map(r => toCreator(r.profile, r.works, r.stories)).filter(c => c.slug));
    } catch { /* keep what we have */ }
    try {
      const mine = user ? await backend.getOwnBundle() : null;
      setOwn(mine && !mine.profile.is_admin ? toCreator(mine.profile, mine.works, mine.stories) : null);
    } catch { setOwn(null); }
  }, [backend, user]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => backend?.subscribe(load), [backend, load]);

  const value = useMemo(() => {
    const listed = live.filter(c => c.cover);           // a creator needs at least one visible work
    const creators = [...CREATORS, ...listed];
    const newWorks = listed.flatMap(c => c.works);
    const works = [...newWorks, ...WORKS];
    const bySlug = new Map(creators.map(c => [c.slug, c]));
    if (own && !bySlug.has(own.slug)) { own.preview = true; bySlug.set(own.slug, own); }
    const stories = [...listed.flatMap(c => c.stories), ...STORIES];
    const storyById = new Map([...stories, ...(own?.stories ?? [])].map(s => [s.id, s]));
    return {
      creators,
      works,
      stories,
      creatorBySlug: slug => bySlug.get(slug),
      storyById: id => storyById.get(id),
      reload: load,
      track: (creator, kind) => { if (creator.fromDb && backend) backend.track(creator.id, kind).catch(() => {}); },
    };
  }, [live, own, load, backend]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
