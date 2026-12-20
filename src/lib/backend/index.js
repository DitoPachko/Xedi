import { local } from './local';

/**
 * Picks the backend once, at startup.
 * With VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY set (see .env.example)
 * the app talks to Supabase; without them it runs the in-browser demo, so
 * the whole flow can be tried before a Supabase project exists.
 * The Supabase client is only downloaded when it is actually used.
 */
const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

let backendPromise;
export function getBackend() {
  if (!backendPromise) {
    backendPromise = URL_ && KEY
      ? import('./supabase').then(m => m.createSupabaseBackend(URL_, KEY))
      : Promise.resolve(local);
  }
  return backendPromise;
}
