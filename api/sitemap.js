// /sitemap.xml: the home page, pricing and info pages, genre pages and every approved photographer, for search engines.
// Sample photographers are left out: they are placeholders, not people to be found.
const SB_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const SITE = (process.env.VITE_SITE_URL || 'https://www.photohub.ge').replace(/\/+$/, '');

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));

async function profiles() {
  if (!SB_URL || !SB_KEY) return [];
  try {
    const get = cols => fetch(`${SB_URL}/rest/v1/profiles?status=eq.approved&is_admin=eq.false&select=${cols},works(categories,hidden)&order=updated_at.desc&limit=5000`,
      { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
    // genres may not exist yet in an older database: ask again without it.
    let r = await get('slug,updated_at,role,genres,city');
    if (!r.ok) r = await get('slug,updated_at,role,city');
    return r.ok ? await r.json() : [];
  } catch { return []; }
}

const GENRES = ['wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone'];
function genrePages(rows) {
  const out = new Set();
  for (const r of rows) {
    const cats = new Set([r.role, ...(r.genres ?? []), ...(r.works ?? []).filter(w => !w.hidden).flatMap(w => w.categories ?? [])]);
    for (const c of cats) {
      if (!GENRES.includes(c)) continue;
      out.add(`/photographers/${c}`);
      if (r.city) out.add(`/photographers/${c}/${r.city}`);
    }
  }
  return [...out].sort();
}

export default async function handler(req, res) {
  const rows = (await profiles()).filter(p => p.slug);
  const urls = [
    `<url><loc>${SITE}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    ...['/pricing', '/about', '/terms', '/privacy'].map(path => `<url><loc>${SITE}${path}</loc><changefreq>monthly</changefreq><priority>${path === '/pricing' ? '0.6' : '0.3'}</priority></url>`),
    // Genre pages, and genre-in-city pages, wherever at least one photographer is.
    ...genrePages(rows).map(path => `<url><loc>${SITE}${path}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`),
    // Profiles with no visible photo are noindex (api/share.js), so they stay out of the sitemap too.
    ...rows.filter(p => (p.works ?? []).some(w => !w.hidden)).map(p => `<url><loc>${SITE}/${esc(p.slug)}</loc>${p.updated_at ? `<lastmod>${esc(p.updated_at.slice(0, 10))}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>0.8</priority></url>`),
  ];
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
}
