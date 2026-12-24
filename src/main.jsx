import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { inject } from '@vercel/analytics';
import App from './App.jsx';
import './index.css';
import { startNative } from './lib/native';

// The phone app: native status bar, splash, back button (nothing happens on the website).
startNative().catch(() => {});

// A Studio invite (photohub.ge/studio?join=<code>): kept until the person has signed in,
// then the dashboard offers to join (components/studio/Team.jsx reads the same key).
try {
  const code = new URLSearchParams(location.search).get('join');
  if (code && /^[a-z0-9]{6,40}$/i.test(code)) localStorage.setItem('photohub:join', code);
} catch { /* private mode: open the link again after signing in */ }

// Visitor stats (Vercel Web Analytics): only on the live site, where Vercel serves the script.
// A device the admin has signed in on is left out, so the numbers show real visitors only.
const ownDevice = () => { try { return localStorage.getItem('photohub:no-stats') === '1'; } catch { return false; } };
if (/(^|\.)photohub\.ge$|\.vercel\.app$/.test(location.hostname)) inject({ beforeSend: e => (ownDevice() ? null : e) });

// After a new release, a page opened earlier can ask for files that are gone. Load the page
// again from the server (a fresh address, so no browser keeps the old copy). At most once
// in 30 seconds, so a real outage can't loop.
const STALE = /dynamically imported module|Importing a module script|ChunkLoadError|Loading chunk|Unable to preload CSS/i;
const freshLoad = () => {
  const u = new URL(location.href);
  u.searchParams.set('v', Date.now().toString(36));
  location.replace(u.toString());
};
const reloadOnce = () => {
  try {
    const last = Number(sessionStorage.getItem('photohub:reloaded') || 0);
    if (Date.now() - last < 30000) return false;
    sessionStorage.setItem('photohub:reloaded', String(Date.now()));
  } catch { return false; }
  freshLoad();
  return true;
};
window.addEventListener('vite:preloadError', e => { if (reloadOnce()) e.preventDefault(); });
window.addEventListener('unhandledrejection', e => { if (STALE.test(String(e.reason?.message ?? e.reason))) reloadOnce(); });
// The fresh address has done its job: take ?v= back out of the address bar.
if (new URLSearchParams(location.search).has('v')) {
  const u = new URL(location.href); u.searchParams.delete('v');
  history.replaceState(history.state, '', u.pathname + u.search + u.hash);
}

/** If anything breaks while drawing the page, say so with a way back instead of a blank screen. */
class Crash extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) {
    if (STALE.test(String(error?.message)) && reloadOnce()) this.setState({ reloading: true });
  }
  render() {
    const { error, reloading } = this.state;
    if (!error) return this.props.children;
    if (reloading) return null;
    const ka = !/^en/.test(document.documentElement.lang);
    return (
      <div style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
        <div style={{ maxWidth: 420 }}>
          <p style={{ fontSize: 20, fontWeight: 600 }}>{ka ? 'გვერდი ვერ ჩაიტვირთა' : 'The page didn’t load'}</p>
          <p style={{ marginTop: 8, opacity: 0.7 }}>{ka ? 'სცადე თავიდან ჩატვირთვა' : 'Try loading it again'}</p>
          <button type="button" onClick={freshLoad} style={{ marginTop: 20, padding: '12px 24px', borderRadius: 999, border: 0, background: '#141413', color: '#F4F2EE', fontSize: 15, cursor: 'pointer' }}>
            {ka ? 'თავიდან ჩატვირთვა' : 'Reload'}
          </button>
          <p style={{ marginTop: 24, fontFamily: 'monospace', fontSize: 11, opacity: 0.5, wordBreak: 'break-word' }}>{String(error?.message ?? error).slice(0, 300)}</p>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Crash>
      <App />
    </Crash>
  </StrictMode>,
);
