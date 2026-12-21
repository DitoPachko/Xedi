import { CATEGORIES } from '../data/catalog';

/** Genres a photographer can pick, plus 'other' = their own words. */
export const ROLES = [...CATEGORIES, 'other'];
export const ROLE_CUSTOM_MAX = 40;

/** Clean a self-written genre: one line, no extra spaces, at most 40 characters. */
export const cleanRoleCustom = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, ROLE_CUSTOM_MAX);

/** The genre line under a name: the photographer's own words when they chose 'other'. */
export function roleLabel(t, c) {
  if (c?.role === 'other') return cleanRoleCustom(c.roleCustom ?? c.role_custom) || t('role.other');
  return t(`role.${c?.role}`);
}
