import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { inject } from '@vercel/analytics';
import App from './App.jsx';
import './index.css';

// Visitor stats (Vercel Web Analytics): only on the live site, where Vercel serves the script.
// A device the admin has signed in on is left out, so the numbers show real visitors only.
const ownDevice = () => { try { return localStorage.getItem('photohub:no-stats') === '1'; } catch { return false; } };
if (/(^|\.)photohub\.ge$|\.vercel\.app$/.test(location.hostname)) inject({ beforeSend: e => (ownDevice() ? null : e) });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
