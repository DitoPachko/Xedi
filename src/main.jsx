import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { inject } from '@vercel/analytics';
import App from './App.jsx';
import './index.css';

// Visitor stats (Vercel Web Analytics): only on the live site, where Vercel serves the script.
if (/(^|\.)photohub\.ge$|\.vercel\.app$/.test(location.hostname)) inject();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
