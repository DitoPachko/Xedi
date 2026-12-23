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

  // Alerts: new client requests for a photographer, profiles waiting for review for the admin.
  // Checked on sign-in, every minute while the tab is open, and whenever the tab comes back.
  const [alerts, setAlerts] = useState(0);
  const isAdmin = !!profile?.is_admin;
  const hasProfile = !!profile;
  // A device the admin signs in on stays out of the visitor stats from then on (see main.jsx).
  useEffect(() => { if (isAdmin) try { localStorage.setItem('photohub:no-stats', '1'); } catch { /* private mode */ } }, [isAdmin]);
  const checkAlerts = useCallback(async () => {
    if (!backend?.alertCount || !user || !hasProfile) { setAlerts(0); return; }
    try { setAlerts(await backend.alertCount(isAdmin)); } catch { /* keep the last count */ }
  }, [backend, user, hasProfile, isAdmin]);
  useEffect(() => {
    checkAlerts();
    const id = setInterval(() => { if (document.visibilityState === 'visible') checkAlerts(); }, 60000);
    const onShow = () => document.visibilityState === 'visible' && checkAlerts();
    document.addEventListener('visibilitychange', onShow);
    const off = backend?.subscribe(checkAlerts);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onShow); off?.(); };
  }, [checkAlerts, backend]);

  return (
    <AuthContext.Provider value={{ backend, user, profile, setProfile, refresh, profileReady, profileError, alerts, checkAlerts, loading: user === undefined }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
