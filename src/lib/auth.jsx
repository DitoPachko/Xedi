import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getBackend } from './backend';

/**
 * Session + the signed-in user's profile row, for the navbar, Studio and
 * admin pages. `backend` is null until the backend module has loaded.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [backend, setBackend] = useState(null);
  const [user, setUser] = useState(undefined);        // undefined = still checking
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let off = () => {};
    let alive = true;
    getBackend().then(async b => {
      if (!alive) return;
      setBackend(b);
      setUser(await b.getSession());
      off = b.onAuthChange(setUser);
    }).catch(() => setUser(null));
    return () => { alive = false; off(); };
  }, []);

  // profileReady: the profile has been asked for at least once, so a null profile
  // means "there is none" rather than "still loading".
  const [profileReady, setProfileReady] = useState(false);
  const [profileError, setProfileError] = useState('');
  const refresh = useCallback(async () => {
    if (!backend || !user) { setProfile(null); setProfileReady(!!backend && user === null); return null; }
    try {
      const p = await backend.getProfile();
      setProfile(p);
      setProfileError('');
      return p;
    } catch (e) {
      // Shown on the Studio's "no profile" screen so a setup problem can be read off it.
      const c = e?.cause;
      setProfileError([e?.code, c?.code, c?.message].filter(Boolean).join(' · ') || String(e));
      setProfile(null);
      return null;
    }
    finally { setProfileReady(true); }
  }, [backend, user]);

  useEffect(() => { setProfileReady(false); refresh(); }, [refresh]);
  useEffect(() => backend?.subscribe(refresh), [backend, refresh]);

  return (
    <AuthContext.Provider value={{ backend, user, profile, setProfile, refresh, profileReady, profileError, loading: user === undefined }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
