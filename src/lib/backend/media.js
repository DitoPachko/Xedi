import { readExif } from './exif';

/**
 * Client-side media processing, shared by both backends.
 * Images: sniff the real file type, decode, resize to a 1600px "full" and a
 * 640px thumbnail (WebP, JPEG where WebP can't be encoded), and measure the
 * photo's average colour — the "tone" that tints the page on hover.
 * Camera details (EXIF) are read from JPEGs by exif.js.
 */

export const LIMITS = {
  imageMB: 20,
  full: 1600,
  thumb: 640,
  avatar: 480,
};

export class MediaError extends Error {
  constructor(code) { super(code); this.code = code; }
}

/** Look at the first bytes, not the file name. */
export async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = (from, to) => String.fromCharCode(...b.slice(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    if (/^(heic|heix|hevc|mif1|msf1|avif)/.test(brand)) return 'heic';
    return 'mp4';
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  return null;
}

export async function kindOf(file) {
  const type = await sniff(file);
  if (type === 'jpeg' || type === 'png' || type === 'webp') return { kind: 'photo', type };
  if (type === 'heic') throw new MediaError('heic');
  throw new MediaError('type');
}

function canvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

async function toBlob(c, quality) {
  const encode = type => (c.convertToBlob ? c.convertToBlob({ type, quality }) : new Promise(r => c.toBlob(r, type, quality)));
  const webp = await encode('image/webp');
  if (webp && webp.type === 'image/webp') return webp;
  return encode('image/jpeg');                       // Safari < 17 can't encode WebP
}

async function resize(source, w0, h0, max, quality = 0.84) {
  const s = Math.min(1, max / Math.max(w0, h0));
  const w = Math.round(w0 * s), h = Math.round(h0 * s);
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  return toBlob(c, quality);
}

/** Average colour from a 24×24 sample, as #rrggbb. */
function tone(source, w0, h0) {
  const n = 24;
  const c = canvas(n, n);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w0, h0, 0, 0, n, n);
  const d = ctx.getImageData(0, 0, n, n).data;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  const px = d.length / 4;
  return '#' + [r, g, b].map(v => Math.round(v / px).toString(16).padStart(2, '0')).join('');
}

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new MediaError('decode');
  }
}

export async function processImage(file) {
  if (file.size > LIMITS.imageMB * 1024 * 1024) throw new MediaError('imageSize');
  const bmp = await decode(file);
  const { width, height } = bmp;
  const [full, thumb] = await Promise.all([resize(bmp, width, height, LIMITS.full), resize(bmp, width, height, LIMITS.thumb, 0.8)]);
  const out = { kind: 'photo', full, thumb, width, height, tone: tone(bmp, width, height) };
  bmp.close?.();
  return out;
}

/** Square-cropped avatar. */
export async function processAvatar(file) {
  const { kind } = await kindOf(file);
  if (kind !== 'photo') throw new MediaError('type');
  if (file.size > LIMITS.imageMB * 1024 * 1024) throw new MediaError('imageSize');
  const bmp = await decode(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = canvas(LIMITS.avatar, LIMITS.avatar);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, LIMITS.avatar, LIMITS.avatar);
  bmp.close?.();
  return toBlob(c, 0.86);
}

/** photohub.ge is photographs only: anything else is refused here. */
export async function processFile(file) {
  const { type } = await kindOf(file);
  const [img, exif] = await Promise.all([processImage(file), type === 'jpeg' ? readExif(file) : null]);
  return { ...img, exif };
}

