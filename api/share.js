// Link previews for shared profiles and stories (Vercel serverless function).
//
//   /p/<slug>  → a photographer      /s/<story-id> → a photo story
//
// Chat apps and Facebook don't run JavaScript and never see the part of a URL
// after "#", so these short links answer with a tiny HTML page that carries the
// Open Graph tags (photo, name, description) and then sends people on to the
// app at /#creator-<slug> or /#story-<id>. See vercel.json for the rewrites.
import { CREATORS, STORIES } from '../src/data/catalog.js';

const BRAND = { ka: 'ხედი', en: 'Khedi' };
const ROLE = {
  wedding: 'ქორწილის ფოტოგრაფი', portrait: 'პორტრეტის ფოტოგრაფი', family: 'საოჯახო ფოტოგრაფი',
  commercial: 'სარეკლამო ფოტოგრაფი', fashion: 'მოდის ფოტოგრაფი', food: 'კვების ფოტოგრაფი',
  architecture: 'არქიტექტურის ფოტოგრაფი', street: 'ქუჩის ფოტოგრაფი', drone: 'აეროფოტოგრაფი',
};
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
const fileUrl = p => (p ? `${SB_URL}/storage/v1/object/public/media/${p.split('/').map(encodeURIComponent).join('/')}` : null);
const firstWork = ws => (ws ?? []).filter(w => !w.hidden).sort((a, b) => a.position - b.position)[0];

async function profileMeta(slug, origin) {
  const row = await sb(`profiles?slug=eq.${encodeURIComponent(slug)}&status=eq.approved&select=slug,name_ka,name_en,role,city,bio_ka,bio_en,cover_work_id,works(id,full_path,position,hidden)`);
  if (row) {
    const w = row.works?.find(x => x.id === row.cover_work_id && !x.hidden) ?? firstWork(row.works);
    return {
      title: `${pick(row.name_ka, row.name_en)} — ${ROLE[row.role] ?? ''}`,
      description: clip(pick(row.bio_ka, row.bio_en) || `${ROLE[row.role] ?? ''} · ${CITY[row.city] ?? ''}`, 200),
      image: fileUrl(w?.full_path),
      to: `/#creator-${row.slug}`,
    };
  }
  const c = CREATORS.find(x => x.slug === slug);
  if (!c) return null;
  return {
    title: `${c.name.ka} — ${ROLE[c.role] ?? ''}`,
    description: clip(`${c.bio.ka} ${CITY[c.city] ?? ''}`, 200),
    image: `${origin}${(c.cover ?? c.works[0]).src}`,
    to: `/#creator-${c.slug}`,
  };
}

async function storyMeta(id, origin) {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    const row = await sb(`stories?id=eq.${id}&select=id,title_ka,title_en,text_ka,text_en,work_ids,profiles!inner(name_ka,name_en,status)&profiles.status=eq.approved`);
    if (row && row.work_ids?.length) {
      const w = await sb(`works?id=eq.${row.work_ids[0]}&select=full_path`);
      return {
        title: `${pick(row.title_ka, row.title_en)} — ${pick(row.profiles.name_ka, row.profiles.name_en)}`,
        description: clip(pick(row.text_ka, row.text_en), 200),
        image: fileUrl(w?.full_path),
        to: `/#story-${row.id}`,
      };
    }
  }
  const s = STORIES.find(x => x.id === id);
  if (!s) return null;
  return {
    title: `${s.title.ka} — ${s.creator.name.ka}`,
    description: clip(s.text.ka, 200),
    image: `${origin}${s.cover.src}`,
    to: `/#story-${s.id}`,
  };
}

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const origin = `${proto}://${host}`;
  const q = new URL(req.url, origin).searchParams;
  const slug = (q.get('p') || '').slice(0, 80);
  const story = (q.get('s') || '').slice(0, 80);

  const meta = (slug && await profileMeta(slug, origin)) || (story && await storyMeta(story, origin)) || {
    title: `${BRAND.ka} — ფოტოგრაფები საქართველოში`,
    description: 'შერჩეული ფოტოგრაფები საქართველოში: ნამუშევრები, ფასები და პირდაპირი კონტაქტი.',
    image: `${origin}/media/w01.jpg`,
    to: '/',
  };
  const to = esc(meta.to);
  const url = esc(`${origin}${req.url.split('?')[0]}`);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400');
  res.status(200).send(`<!doctype html>
<html lang="ka"><head><meta charset="utf-8">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="${BRAND.ka} · ${BRAND.en}">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${url}">
${meta.image ? `<meta property="og:image" content="${esc(meta.image)}">\n<meta name="twitter:image" content="${esc(meta.image)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=${to}">
<link rel="canonical" href="${url}">
</head><body><script>location.replace(${JSON.stringify(meta.to).replace(/</g, "\\u003c")})</script><a href="${to}">${esc(meta.title)}</a></body></html>`);
}
