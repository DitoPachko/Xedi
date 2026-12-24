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

// The address everyone gets at sign-up: the name, then a short tail like k4x7.
// Kept in step with supabase/schema.sql (handle_new_user, guard_profile).
export const RANDOM_TAIL = /-[a-z][0-9][a-z][0-9]$/;
const LETTERS = 'abcdefghjkmnpqrstuvwxyz';
const DIGITS = '23456789';
const pick = s => s[Math.floor(Math.random() * s.length)];
/** name → e.g. gio-test-k4x7 (Georgian names are romanized). */
export function randomUsername(name) {
  let root = cleanUsername(name).slice(0, 20).replace(/-+$/, '');
  if (root.length < 3) root = 'photo';
  return `${root}-${pick(LETTERS)}${pick(DIGITS)}${pick(LETTERS)}${pick(DIGITS)}`;
}

/** null when fine, else an error key: 'short' | 'reserved'. */
export function usernameProblem(u) {
  if (!u || u.length < USERNAME_MIN) return 'short';
  if (RESERVED.has(u)) return 'reserved';
  return null;
}
