// After `vite build`: give search engines and AI assistants real text in the HTML.
//
// The site is drawn by JavaScript, so the built index.html has an empty page in it.
// This writes a copy of it per public page with that page's title, description,
// address (canonical) and its words inside #root. Visitors never see that copy:
// the page hides it as soon as JavaScript runs, and the app replaces it.
//
//   dist/app.html          the empty app (for Studio, sign-in, and api/share.js)
//   dist/index.html        home
//   dist/pages/<p>.html    about, terms, privacy, pricing (see vercel.json)
import { createServer } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const SITE = (process.env.VITE_SITE_URL || 'https://www.photohub.ge').replace(/\/+$/, '');
const SB_URL = (process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.VITE_SUPABASE_ANON_KEY || '';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { DICT } = await vite.ssrLoadModule('/src/lib/i18n.jsx');
const { LEGAL } = await vite.ssrLoadModule('/src/data/legal.js');
const { PLANS, SOLD } = await vite.ssrLoadModule('/src/lib/plans.js');
await vite.close();

const ka = DICT.ka;
const t = (k, vars = {}) => String(ka[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const GENRES = ['wedding', 'portrait', 'family', 'commercial', 'fashion', 'food', 'architecture', 'street', 'drone'];

const shell = await readFile('dist/index.html', 'utf8');
await writeFile('dist/app.html', shell);

function page({ title, description, path, body }) {
  const url = `${SITE}${path}`;
  return shell
    .replace(/(src|href)="\.\//g, '$1="/')
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(title)}</title>`)
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/gi, (m, a) => (description ? `${a}${esc(description)}"` : m))
    .replace(/(<meta property="og:title" content=")[^"]*"/i, `$1${esc(title)}"`)
    .replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(url)}">\n  <meta property="og:url" content="${esc(url)}">`)
    .replace('<div id="root"></div>', `<div id="root"><div data-ssr>\n${body}\n</div></div>`);
}

const nav = `<nav><a href="/">${esc(ka['nav.home'] ?? 'photohub.ge')}</a> · <a href="/pricing">${esc(t('footer.pricing'))}</a> · <a href="/about">${esc(t('footer.about'))}</a> · <a href="/terms">${esc(t('footer.terms'))}</a> · <a href="/privacy">${esc(t('footer.privacy'))}</a></nav>`;
const genreLinks = `<ul>${GENRES.map(g => `<li><a href="/photographers/${g}">${esc(t(`cat.${g}`))}</a></li>`).join('')}</ul>`;

// Photographers on the site when it was built: links for crawlers (genre pages list them live).
async function photographers() {
  if (!SB_URL || !SB_KEY) return [];
  try {
    const r = await fetch(`${SB_URL}/rest/v1/profiles?status=eq.approved&is_admin=eq.false&slug=not.is.null&select=slug,name_ka,name_en,role,city&order=updated_at.desc&limit=300`,
      { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }, signal: AbortSignal.timeout(8000) });
    return r.ok ? await r.json() : [];
  } catch { return []; }
}

const people = await photographers();
const home = page({
  title: t('meta.title'),
  description: null, // index.html already has the home description
  path: '/',
  body: [
    `<header>${nav}</header><main>`,
    `<h1>${esc(t('hero.title'))}</h1>`,
    `<p>${esc(t('hero.lede'))}</p>`,
    `<h2>${esc(t('filters.category'))}</h2>${genreLinks}`,
    people.length ? `<h2>${esc(t('creators.title'))}</h2><ul>${people.map(p => `<li><a href="/${esc(p.slug)}">${esc(p.name_ka || p.name_en)}</a>, ${esc(t(`cat.${p.role}`))}, ${esc(t(`city.${p.city}`))}</li>`).join('')}</ul>` : '',
    `<h2>${esc(LEGAL.about.title.ka)}</h2><p>${esc(LEGAL.about.lede.ka)}</p>`,
    `</main>`,
  ].join('\n'),
});
await writeFile('dist/index.html', home);

await mkdir('dist/pages', { recursive: true });
for (const key of ['about', 'terms', 'privacy']) {
  const L = LEGAL[key];
  const body = [
    `<header>${nav}</header><main><article>`,
    `<h1>${esc(L.title.ka)}</h1>`,
    `<p>${esc(L.lede.ka)}</p>`,
    ...L.sections.map(s => `<section><h2>${esc(s.h.ka)}</h2>${s.p.ka.map(x => `<p>${esc(x)}</p>`).join('')}</section>`),
    `</article></main>`,
  ].join('\n');
  await writeFile(`dist/pages/${key}.html`, page({ title: `${L.title.ka} | photohub.ge`, description: L.lede.ka.slice(0, 180), path: `/${key}`, body }));
}

const name = id => t(`plan.${id}`);
const pricing = [
  `<header>${nav}</header><main>`,
  `<h1>${esc(t('pricing.title'))}</h1>`,
  `<p>${esc(t('pricing.lede'))}</p>`,
  ...SOLD.map(id => {
    const p = PLANS[id];
    return `<section><h2>${esc(name(id))}</h2><p>${p.price.month} ₾ / თვე · ${p.price.year} ₾ / წელი</p><ul>`
      + `<li>${p.works >= 1000 ? 'ულიმიტო' : p.works} ფოტო</li><li>${p.albums} ალბომი</li><li>${p.packages} პაკეტი</li>`
      + (p.calendar ? `<li>${esc(t('pricing.f.calendar'))}</li>` : '')
      + (p.stats ? `<li>${esc(t('pricing.f.stats'))}</li>` : '')
      + (p.first ? `<li>${esc(t('pricing.f.first'))}</li>` : '')
      + (p.spotlight ? `<li>${esc(t('pricing.f.spotlight'))}</li>` : '')
      + `</ul></section>`;
  }),
  `<p>${esc(name('free'))}: ${PLANS.free.works} ფოტო, ${PLANS.free.albums} ალბომი, ${PLANS.free.packages} პაკეტი</p>`,
  `</main>`,
].join('\n');
await writeFile('dist/pages/pricing.html', page({ title: `${t('pricing.title')} | photohub.ge`, description: t('pricing.lede'), path: '/pricing', body: pricing }));

console.log(`prerender: home (${people.length} photographers), about, terms, privacy, pricing`);
