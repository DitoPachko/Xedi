// Share cards: a 1080×1350 image made in the browser (for Instagram stories,
// posts and chats) and the link that goes with it.
import { BRAND } from './brand';
import { CLEAN_URLS, profileHref } from './router';
import { albumSlugs } from './albumSlug';
import { IS_APP, SITE_ORIGIN } from './native';

const SITE = (import.meta.env.VITE_SITE_URL ?? '').replace(/\/+$/, '');

/**
 * The link to share: photohub.ge/<username> on the real site (the server
 * answers it with a proper link preview), this page's own address with the
 * hash anywhere else.
 */
export function shareUrl({ slug }) {
  if (SITE || IS_APP) return `${SITE || SITE_ORIGIN}/${encodeURIComponent(slug)}`;
  if (CLEAN_URLS) return `${location.origin}/${encodeURIComponent(slug)}`;
  return `${location.origin}${location.pathname}${profileHref(slug)}`;
}

/** One album's link: the profile link with ?album=<name in Latin letters> (before the hash on hash addresses). */
export function albumUrl(creator, id, albums) {
  const u = shareUrl(creator);
  const q = `?album=${encodeURIComponent(albumSlugs(albums ?? creator.albums).get(id) ?? id)}`;
  const i = u.indexOf('#');
  return i < 0 ? u + q : u.slice(0, i) + q + u.slice(i);
}

export const displayUrl = url => url.replace(/^https?:\/\//, '').replace(/\/index\.html/, '');

const W = 1080;
const H = 1350;
const PHOTO_H = 990;
const C = { paper: '#F4F2EE', ink: '#141413', muted: '#6E6A63', accent: '#2F5FD0', line: 'rgba(20,20,19,0.12)' };
const SANS = '"Mark GEO CAPS", "Noto Sans Georgian", "Helvetica Neue", Arial, sans-serif';
const MONO = '"IBM Plex Mono", "Mark GEO CAPS", "Noto Sans Georgian", monospace';
const DISPLAY = '"Mark GEO CAPS", "Noto Sans Georgian", sans-serif';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.decoding = 'async';
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
}

/** Draw `im` to cover the box, like object-fit: cover. */
function cover(ctx, im, x, y, w, h) {
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/** Shrink the font until the text fits `max` px wide. */
function fit(ctx, text, weight, size, family, max, min = 36) {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${family}`; s -= 2; } while (ctx.measureText(text).width > max && s > min);
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/**
 * @param {{ image: string, tone?: string, title: string, line: string,
 *           kicker: string, price?: string, url: string, lang: 'ka'|'en' }} c
 * @returns {Promise<Blob>}
 */
export async function renderShareCard(c) {
  await Promise.all([
    document.fonts?.load(`700 80px ${DISPLAY}`, c.title),
    document.fonts?.load(`400 30px ${SANS}`, c.line),
    document.fonts?.load(`500 24px ${MONO}`, 'photohub 0123'),
  ].filter(Boolean)).catch(() => {});

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // Photo, inset like a print on paper.
  const pad = 48;
  ctx.fillStyle = c.tone || '#d8d3ca';
  ctx.fillRect(pad, pad, W - pad * 2, PHOTO_H - pad);
  try {
    const im = await loadImage(c.image);
    cover(ctx, im, pad, pad, W - pad * 2, PHOTO_H - pad);
  } catch { /* keep the tone swatch */ }

  // Brand tag on the photo.
  const brand = BRAND[c.lang] ?? BRAND.ka;
  ctx.font = `700 24px ${DISPLAY}`;
  const bw = ctx.measureText(brand).width + 64;
  ctx.fillStyle = 'rgba(20,20,19,0.62)';
  ctx.beginPath();
  ctx.roundRect(pad + 28, pad + 28, bw, 54, 27);
  ctx.fill();
  ctx.fillStyle = C.accent;
  ctx.beginPath();
  ctx.arc(pad + 28 + 24, pad + 55, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.fillText(brand, pad + 28 + 40, pad + 56);

  // Text block.
  const x = pad;
  const inner = W - pad * 2;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.muted;
  ctx.font = `500 22px ${MONO}`;
  ctx.fillText(c.kicker.toUpperCase(), x, PHOTO_H + 72);

  // Price first, so the name knows how much room it has.
  let priceW = 0;
  if (c.price) {
    ctx.font = `500 46px ${SANS}`;
    priceW = ctx.measureText(c.price).width + 48;
  }

  ctx.fillStyle = C.ink;
  const title = fit(ctx, c.title, 700, 68, DISPLAY, inner - priceW);
  ctx.fillText(title, x - 3, PHOTO_H + 160);

  ctx.fillStyle = C.muted;
  ctx.font = `400 30px ${SANS}`;
  ctx.fillText(fit(ctx, c.line, 400, 30, SANS, inner - priceW, 22), x, PHOTO_H + 212);

  if (c.price) {
    ctx.textAlign = 'right';
    ctx.fillStyle = C.muted;
    ctx.font = `500 20px ${MONO}`;
    ctx.fillText(c.priceLabel?.toUpperCase() ?? '', W - pad, PHOTO_H + 112);
    ctx.fillStyle = C.ink;
    ctx.font = `500 46px ${SANS}`;
    ctx.fillText(c.price, W - pad, PHOTO_H + 160);
    ctx.textAlign = 'left';
  }

  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, H - 96);
  ctx.lineTo(W - pad, H - 96);
  ctx.stroke();

  ctx.fillStyle = C.ink;
  ctx.font = `500 22px ${MONO}`;
  ctx.fillText(fit(ctx, displayUrl(c.url), 500, 22, MONO, inner - 60, 14), x, H - 50);
  ctx.fillStyle = C.accent;
  ctx.textAlign = 'right';
  ctx.font = `500 30px ${SANS}`;
  ctx.fillText('↗', W - pad, H - 48);

  return new Promise((resolve, reject) => {
    try { canvas.toBlob(b => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.9); } catch (e) { reject(e); }
  });
}
