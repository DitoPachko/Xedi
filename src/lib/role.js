import { CATEGORIES } from '../data/catalog';

/** Genres a photographer can pick, plus 'other' = their own words. */
export const ROLES = [...CATEGORIES, 'other'];
export const ROLE_CUSTOM_MAX = 40;

/** Clean a self-written genre: one line, no extra spaces, at most 40 characters. */
export const cleanRoleCustom = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, ROLE_CUSTOM_MAX);

/** Extra genres besides the main one: known genres only, not the main one, at most 3. */
export const GENRES_MAX = 3;
export const cleanGenres = (list, role) =>
  [...new Set(Array.isArray(list) ? list : [])].filter(g => CATEGORIES.includes(g) && g !== role).slice(0, GENRES_MAX);

/** Main genre, extra genres, or the genre of any of their photos. */
export const inGenre = (c, cat) => c.role === cat || (c.genres ?? []).includes(cat) || (c.works ?? []).some(w => (w.categories ?? []).includes(cat));

/** The genre line under a name: the photographer's own words when they chose 'other'. */
export function roleLabel(t, c) {
  if (c?.role === 'other') return cleanRoleCustom(c.roleCustom ?? c.role_custom) || t('role.other');
  return t(`role.${c?.role}`);
}
