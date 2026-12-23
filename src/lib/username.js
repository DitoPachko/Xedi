import { slugify } from './backend/shape';

/**
 * Usernames are the profile's address: photohub.ge/<username>.
 * 3–30 characters, a–z, 0–9 and single hyphens inside. Kept in step with
 * supabase/schema.sql (profiles_slug_check, public.reserved_slug).
 */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;

// Paths the site itself uses, or that would look official.
export const RESERVED = new Set([
  'about', 'admin', 'api', 'photographers', 'app', 'assets', 'auth', 'creator', 'creators', 'favicon', 'help', 'index', 'list',
  'login', 'logout', 'media', 'p', 'photohub', 'pricing', 'privacy', 'profile', 'robots', 'settings', 'shortlist',
  'signup', 'sitemap', 'static', 'studio', 'support', 'terms', 'www',
]);

/** What the user types → a username (lower case, spaces become hyphens, Georgian romanized). */
export const cleanUsername = s => slugify(String(s ?? '').replace(/[\s_.]+/g, '-')).slice(0, USERNAME_MAX);

/** null when fine, else an error key: 'short' | 'reserved'. */
export function usernameProblem(u) {
  if (!u || u.length < USERNAME_MIN) return 'short';
  if (RESERVED.has(u)) return 'reserved';
  return null;
}
