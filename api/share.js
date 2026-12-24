// Profile addresses and their link previews (Vercel serverless function).
//
//   /<username>  → the app itself, with the photographer's Open Graph tags
//   /p/<slug>    → older short links; sends people on to /<slug>
//
// Chat apps and Facebook don't run JavaScript, so the tags (photo, name,
// description) have to be in the HTML the server sends. See vercel.json.
import { albumSlugs, findAlbumId } from '../src/lib/albumSlug.js';

const BRAND = { ka: 'photohub.ge', en: 'photohub.ge' };
const ROLE = {
  wedding: 'ქორწილის ფოტოგრაფი', portrait: 'პორტრეტის ფოტოგრაფი', family: 'საოჯახო ფოტოგრაფი',
  commercial: 'სარეკლამო ფოტოგრაფი', fashion: 'მოდის ფოტოგრაფი', food: 'კვების ფოტოგრაფი',
  architecture: 'არქიტექტურის ფოტოგრაფი', street: 'ქუჩის ფოტოგრაფი', drone: 'აეროფოტოგრაფი',
  other: 'ფოტოგრაფი',
};
const roleOf = r => (r.role === 'other' && r.role_custom ? r.role_custom : ROLE[r.role] ?? '');
const CITY = {
  tbilisi: 'თბილისი', batumi: 'ბათუმი', kutaisi: 'ქუთაისი', telavi: 'თელავი',
  mestia: 'მესტია', stepantsminda: 'სტეფანწმინდა', borjomi: 'ბორჯომი',
};

const SB_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const clip = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s ?? '');
const pick = (ka, en) => ka || en || '';

async function sb(path) {
  if (!SB_URL || !SB_KEY) return null;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
    if (!r.ok) return null;
    const rows = await r.json();
    return rows[0] ?? null;
  } catch { return null; }
}
async function sbAll(path, nullOnError = false) {
  const none = nullOnError ? null : [];
  if (!SB_URL || !SB_KEY) return none;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
    return r.ok ? await r.json() : none;
  } catch { return none; }
}

// /photographers/<genre>[/<city>]: the same words the page shows, for search engines.
const WHO = {
  wedding: 'ქორწილის ფოტოგრაფები', portrait: 'პორტრეტის ფოტოგრაფები', family: 'ოჯახის ფოტოგრაფები',
  commercial: 'კომერციული ფოტოგრაფები', fashion: 'მოდის ფოტოგრაფები', food: 'საკვების ფოტოგრაფები',
  architecture: 'არქიტექტურის ფოტოგრაფები', street: 'ქუჩის ფოტოგრაფები', drone: 'აეროფოტოგრაფები',
};
const IN = {
  tbilisi: 'თბილისში', batumi: 'ბათუმში', kutaisi: 'ქუთაისში', telavi: 'თელავში',
  mestia: 'მესტიაში', stepantsminda: 'სტეფანწმინდაში', borjomi: 'ბორჯომში',
};
async function browseMeta(cat, city, origin) {
  if (!WHO[cat] || (city && !IN[city])) return null;
  const q = 'profiles?status=eq.approved&is_admin=eq.false&select=slug,name_ka,name_en,role,city,rate,works(categories,hidden)&limit=1000';
  // genres: extra genres (supabase/schema.sql); asked for separately in case the column isn't there yet.
  const rows = (await sbAll(q.replace('role,city', 'role,genres,city'), true)) ?? await sbAll(q);
  const list = rows.filter(r => (r.role === cat || (r.genres ?? []).includes(cat) || (r.works ?? []).some(w => !w.hidden && (w.categories ?? []).includes(cat))) && (!city || r.city === city));
  const title = `${WHO[cat]} ${city ? IN[city] : 'საქართველოში'}`;
  const path = `/photographers/${cat}${city ? `/${city}` : ''}`;
  // Starting price: the lowest starting rate on the page (photographers set it in their profile).
  const rates = list.map(r => Number(r.rate)).filter(n => n > 0);
  const from = rates.length ? Math.min(...rates) : null;
  const facts = `${list.length} ფოტოგრაფი${from ? `, ფასი ${from} ₾-დან` : ''}`;
  // Links between the genre page and its cities, only where someone is.
  const cities = [...new Set(rows.filter(r => r.city && IN[r.city] && (r.role === cat || (r.genres ?? []).includes(cat) || (r.works ?? []).some(w => !w.hidden && (w.categories ?? []).includes(cat)))).map(r => r.city))];
  return {
    title: `${title} | photohub.ge`,
    description: list.length
      ? `${title}: ${facts}. ნახე ნამუშევრები და ფასები, დაუკავშირდი პირდაპირ.`
      : `${title}. ნახე ნამუშევრები და ფასები photohub.ge-ზე და დაუკავშირდი ფოტოგრაფს პირდაპირ.`,
    image: `${origin}/og.jpg`,
    path,
    empty: !list.length,
    body: [
      `<h1>${esc(title)}</h1>`,
      list.length && `<p>${esc(facts)}</p>`,
      list.length
        ? `<ul>${list.slice(0, 200).map(r => `<li><a href="/${esc(r.slug)}">${esc(pick(r.name_ka, r.name_en))}</a>, ${esc(roleOf(r))}${CITY[r.city] ? `, ${esc(CITY[r.city])}` : ''}</li>`).join('')}</ul>`
        : '<p>ამ კატეგორიაში ფოტოგრაფები ჯერ არ არიან.</p>',
      city
        ? `<p><a href="/photographers/${cat}">${esc(WHO[cat])} საქართველოში</a></p>`
        : cities.length > 0 && `<ul>${cities.map(c => `<li><a href="/photographers/${cat}/${c}">${esc(WHO[cat])} ${esc(IN[c])}</a></li>`).join('')}</ul>`,
      `<p><a href="/">photohub.ge</a></p>`,
    ].filter(Boolean).join('\n'),
    person: {
      '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: `${origin}${path}`,
      itemListElement: list.slice(0, 50).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${origin}/${r.slug}`, name: pick(r.name_ka, r.name_en) })),
    },
  };
}

const fileUrl = p => (p ? `${SB_URL}/storage/v1/object/public/media/${p.split('/').map(encodeURIComponent).join('/')}` : null);
const firstWork = ws => (ws ?? []).filter(w => !w.hidden).sort((a, b) => a.position - b.position)[0];

async function profileMeta(slug, origin, albumId) {
  const row = await sb(`profiles?slug=eq.${encodeURIComponent(slug)}&status=eq.approved&select=slug,name_ka,name_en,role,role_custom,city,bio_ka,bio_en,avatar_path,instagram,cover_work_id,albums,packages,works(id,full_path,thumb_path,title_ka,title_en,position,hidden,album_id)`);
  if (row) {
    // Photos in a "link only" album: never on the profile's preview, only on that album's own link.
    const hiddenAlbums = new Set((Array.isArray(row.albums) ? row.albums : []).filter(a => a && a.hidden === true).map(a => a.id));
    const allWorks = row.works ?? [];
    row.works = allWorks.filter(x => !hiddenAlbums.has(x.album_id));
    const w = row.works.find(x => x.id === row.cover_work_id && !x.hidden) ?? firstWork(row.works);
    const name = pick(row.name_ka, row.name_en);
    // /<username>?album=<id>: the preview shows that album (its name and first photo).
    const albumList = Array.isArray(row.albums) ? row.albums : [];
    const foundId = findAlbumId(albumList, albumId);
    const album = foundId && albumList.find(a => a && a.id === foundId);
    const inAlbum = album ? allWorks.filter(x => x.album_id === album.id) : [];
    const albumWork = album && (inAlbum.find(x => x.id === album.cover && !x.hidden) ?? firstWork(inAlbum));
    if (album && albumWork) {
      return {
        title: `${clip(String(album.title ?? ''), 80)} · ${name}`,
        description: `${roleOf(row)}${CITY[row.city] ? `, ${CITY[row.city]}` : ''}. ალბომი photohub.ge-ზე`,
        image: fileUrl(albumWork.full_path),
        to: `/${row.slug}?album=${encodeURIComponent(albumSlugs(albumList).get(album.id))}`,
        canonical: `${origin}/${row.slug}?album=${encodeURIComponent(albumSlugs(albumList).get(album.id))}`,
        thin: album.hidden === true,
        body: `<h1>${esc(String(album.title ?? ''))}</h1><p><a href="/${esc(row.slug)}">${esc(name)}</a>, ${esc(roleOf(row))}</p>`,
      };
    }
    const shown = (row.works ?? []).filter(x => !x.hidden).sort((a, b) => a.position - b.position).slice(0, 24);
    const alt = x => pick(x.title_ka, x.title_en) || `${name}, ${roleOf(row)}`;
    const pkgs = (Array.isArray(row.packages) ? row.packages : []).filter(k => k && k.price > 0).slice(0, 6);
    const pkgName = n => (typeof n === 'string' ? n : pick(n?.ka, n?.en));
    const body = [
      `<h1>${esc(name)}</h1>`,
      `<p>${esc(roleOf(row))}${CITY[row.city] ? `, ${esc(CITY[row.city])}` : ''}</p>`,
      pick(row.bio_ka, row.bio_en) && `<p>${esc(pick(row.bio_ka, row.bio_en))}</p>`,
      pkgs.length && `<h2>პაკეტები</h2><ul>${pkgs.map(k => `<li>${esc(pkgName(k.name))}: ${esc(k.price)} ₾</li>`).join('')}</ul>`,
      shown.length && `<h2>ნამუშევრები</h2>${shown.map(x => `<img src="${esc(fileUrl(x.thumb_path || x.full_path))}" alt="${esc(alt(x))}" loading="lazy" width="240">`).join('')}`,
      row.instagram && `<p>Instagram: <a href="https://www.instagram.com/${esc(row.instagram)}" rel="nofollow">@${esc(row.instagram)}</a></p>`,
      `<p><a href="/photographers/${esc(row.role)}">${esc(roleOf(row))}</a> · <a href="/">photohub.ge</a></p>`,
    ].filter(Boolean).join('\n');
    return {
      body,
      title: `${name} · ${roleOf(row)}${CITY[row.city] ? `, ${CITY[row.city]}` : ''}`,
      description: clip(pick(row.bio_ka, row.bio_en) || `${roleOf(row)} · ${CITY[row.city] ?? ''}`, 200),
      image: fileUrl(w?.full_path),
      to: `/${row.slug}`,
      // A page with no photos yet says nothing to a search engine: keep it out until it has some.
      thin: shown.length === 0,
      // Structured data, so search engines read this page as a photographer in a city, with their photos.
      person: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Person', '@id': `${origin}/${row.slug}#person`, name, jobTitle: roleOf(row),
            url: `${origin}/${row.slug}`, image: fileUrl(row.avatar_path) ?? fileUrl(w?.full_path) ?? undefined,
            address: CITY[row.city] ? { '@type': 'PostalAddress', addressLocality: CITY[row.city], addressCountry: 'GE' } : undefined,
            sameAs: row.instagram ? [`https://www.instagram.com/${row.instagram}`] : undefined,
          },
          ...shown.slice(0, 12).map(x => ({
            '@type': 'ImageObject', contentUrl: fileUrl(x.full_path), thumbnailUrl: fileUrl(x.thumb_path || x.full_path),
            name: alt(x), creator: { '@id': `${origin}/${row.slug}#person` }, creditText: name,
          })),
        ],
      },
    };
  }
  return null;
}

/** The built index.html, fetched once per instance. */
let shell = null;
async function appShell(origin) {
  if (shell) return shell;
  try {
    // app.html: the empty app (index.html carries the home page's text, see scripts/prerender.mjs).
    for (const file of ['/app.html', '/index.html']) {
      const r = await fetch(`${origin}${file}`);
      if (r.ok) { shell = await r.text(); break; }
    }
  } catch { /* fall through */ }
  return shell;
}

function withMeta(html, meta, url) {
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}">`,
    `<meta property="og:type" content="profile">`,
    `<meta property="og:site_name" content="${BRAND.en}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`,
    `<meta property="og:description" content="${esc(meta.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    meta.image && `<meta property="og:image" content="${esc(meta.image)}">`,
    meta.image && `<meta name="twitter:image" content="${esc(meta.image)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<link rel="canonical" href="${esc(url)}">`,
    meta.noindex && `<meta name="robots" content="noindex">`,
    meta.person && `<script type="application/ld+json">${JSON.stringify(meta.person).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('\n  ');
  return html
    // Assets are linked as ./assets/…; make them resolve from the root at any depth.
    .replace(/(src|href)="\.\//g, '$1="/')
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta (name="description"|property="og:[^"]*"|name="twitter:[^"]*")[^>]*>\s*/gi, '')
    .replace(/<link rel="canonical"[^>]*>\s*/gi, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, '')
    .replace(/<head>/i, `<head>\n  ${tags}`)
    // The page's words, for crawlers that don't run JavaScript (hidden once it runs).
    .replace(/<div id="root">[\s\S]*?<\/div><\/div>|<div id="root"><\/div>/, meta.body ? `<div id="root"><div data-ssr>\n${meta.body}\n</div></div>` : '<div id="root"></div>');
}

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const origin = `${proto}://${host}`;
  const q = new URL(req.url, origin).searchParams;
  const slug = (q.get('p') || '').slice(0, 80);

  // A genre page, with or without a city.
  if (q.get('c')) {
    const m = await browseMeta(q.get('c'), q.get('city') || null, origin);
    const html = await appShell(origin);
    if (html) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400');
      if (!m) return res.status(404).send(withMeta(html, { title: 'photohub.ge', description: '', noindex: true }, `${origin}/`));
      // Pages with nobody on them yet stay out of search results until someone joins.
      return res.status(200).send(withMeta(html, { ...m, noindex: m.empty }, `${origin}${m.path}`));
    }
    res.setHeader('Location', `/#photographers/${encodeURIComponent(q.get('c'))}${q.get('city') ? `/${encodeURIComponent(q.get('city'))}` : ''}`);
    return res.status(302).end();
  }

  const found = slug ? await profileMeta(slug, origin, (q.get('album') || '').slice(0, 60) || null) : null;
  const meta = found || {
    title: `${BRAND.ka} · იპოვე ფოტოგრაფი საქართველოში`,
    description: 'იპოვე ფოტოგრაფი საქართველოში: ნამუშევრები, ფასები, თავისუფალი დღეები და პირდაპირი კონტაქტი. ფოტოგრაფებისთვის: საკუთარი გვერდი პორტფოლიოსთვის და ფასებისთვის.',
    image: `${origin}/og.jpg`,
    to: '/',
  };
  // /<username>: serve the app's own page with this profile's tags in its <head>.
  if (q.get('page') === '1') {
    const html = await appShell(origin);
    if (html) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600');
      // Unknown username: the app shows its "not found" page; search engines get a real 404.
      const tags = { ...meta, noindex: !found || !!found.thin };
      return res.status(found ? 200 : 404).send(withMeta(html, tags, found?.canonical ?? `${origin}/${slug}`));
    }
    // No shell (shouldn't happen): fall back to the hash address the app understands.
    res.setHeader('Location', `/#creator-${encodeURIComponent(slug)}`);
    return res.status(302).end();
  }

  const to = esc(meta.to);
  const url = esc(`${origin}${req.url.split('?')[0]}`);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400');
  res.status(200).send(`<!doctype html>
<html lang="ka"><head><meta charset="utf-8">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="${BRAND.en}">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${url}">
${meta.image ? `<meta property="og:image" content="${esc(meta.image)}">\n<meta name="twitter:image" content="${esc(meta.image)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=${to}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
</head><body><script>location.replace(${JSON.stringify(meta.to).replace(/</g, "\\u003c")})</script><a href="${to}">${esc(meta.title)}</a></body></html>`);
}
