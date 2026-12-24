import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { inject } from '@vercel/analytics';
import App from './App.jsx';
import './index.css';

// Visitor stats (Vercel Web Analytics): only on the live site, where Vercel serves the script.
// A device the admin has signed in on is left out, so the numbers show real visitors only.
const ownDevice = () => { try { return localStorage.getItem('photohub:no-stats') === '1'; } catch { return false; } };
if (/(^|\.)photohub\.ge$|\.vercel\.app$/.test(location.hostname)) inject({ beforeSend: e => (ownDevice() ? null : e) });

// After a new release, a page opened earlier can ask for files that are gone: reload once.
const reloadOnce = () => {
  try {
    if (sessionStorage.getItem('photohub:reloaded')) return false;
    sessionStorage.setItem('photohub:reloaded', '1');
  } catch { return false; }
  location.reload();
  return true;
};
window.addEventListener('vite:preloadError', e => { if (reloadOnce()) e.preventDefault(); });
setTimeout(() => { try { sessionStorage.removeItem('photohub:reloaded'); } catch { /* ignore */ } }, 10000);

/** If anything breaks while drawing the page, say so with a way back instead of a blank screen. */
class Crash extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) {
    if (/dynamically imported module|Importing a module script|ChunkLoadError|Loading chunk/i.test(String(error?.message))) reloadOnce();
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const ka = !/^en/.test(document.documentElement.lang);
    return (
      <div style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
        <div style={{ maxWidth: 420 }}>
          <p style={{ fontSize: 20, fontWeight: 600 }}>{ka ? 'გვერდი ვერ ჩაიტვირთა' : 'The page didn’t load'}</p>
          <p style={{ marginTop: 8, opacity: 0.7 }}>{ka ? 'სცადე თავიდან ჩატვირთვა' : 'Try loading it again'}</p>
          <button type="button" onClick={() => location.reload()} style={{ marginTop: 20, padding: '12px 24px', borderRadius: 999, border: 0, background: '#141413', color: '#F4F2EE', fontSize: 15, cursor: 'pointer' }}>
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
