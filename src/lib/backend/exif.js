/**
 * Reads camera details from a JPEG's EXIF block: camera, lens, focal length,
 * aperture, shutter speed, ISO and when it was taken. Location (GPS) is
 * deliberately never read, and the resized copies we store carry no
 * metadata at all, so a photographer's whereabouts don't leak.
 */

const TAGS = {
  0x010f: 'make', 0x0110: 'model', 0x8769: 'exifIfd',
  0x829a: 'exposure', 0x829d: 'fnumber', 0x8827: 'iso', 0x920a: 'focal', 0xa434: 'lens', 0x9003: 'taken',
};
const SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

function readIfd(view, tiff, offset, little, out) {
  const count = view.getUint16(offset, little);
  for (let i = 0; i < count; i++) {
    const e = offset + 2 + i * 12;
    const name = TAGS[view.getUint16(e, little)];
    if (!name) continue;
    const type = view.getUint16(e + 2, little);
    const n = view.getUint32(e + 4, little);
    const size = (SIZES[type] ?? 1) * n;
    const at = size > 4 ? tiff + view.getUint32(e + 8, little) : e + 8;
    if (at + size > view.byteLength) continue;
    if (type === 2) {
      let s = '';
      for (let k = 0; k < n; k++) { const c = view.getUint8(at + k); if (!c) break; s += String.fromCharCode(c); }
      out[name] = s.trim();
    } else if (type === 3) out[name] = view.getUint16(at, little);
    else if (type === 4) out[name] = view.getUint32(at, little);
    else if (type === 5 || type === 10) {
      const num = type === 5 ? view.getUint32(at, little) : view.getInt32(at, little);
      const den = type === 5 ? view.getUint32(at + 4, little) : view.getInt32(at + 4, little);
      out[name] = den ? [num, den] : null;
    }
  }
}

function parse(buffer) {
  const view = new DataView(buffer);
  if (view.getUint16(0) !== 0xffd8) return null;
  let p = 2;
  while (p + 4 < view.byteLength) {
    const marker = view.getUint16(p);
    const len = view.getUint16(p + 2);
    if (marker === 0xffe1 && view.getUint32(p + 4) === 0x45786966) {      // "Exif"
      const tiff = p + 10;
      const little = view.getUint16(tiff) === 0x4949;
      const raw = {};
      readIfd(view, tiff, tiff + view.getUint32(tiff + 4, little), little, raw);
      if (raw.exifIfd) readIfd(view, tiff, tiff + raw.exifIfd, little, raw);
      return raw;
    }
    if (marker === 0xffda || (marker & 0xff00) !== 0xff00) break;         // image data: no EXIF
    p += 2 + len;
  }
  return null;
}

const num = r => (r ? r[0] / r[1] : null);

function shutter(r) {
  if (!r) return null;
  const s = r[0] / r[1];
  if (s >= 0.3) return String(Math.round(s * 10) / 10);
  return `1/${Math.round(1 / s)}`;
}

function camera(make = '', model = '') {
  const m = make.replace(/\b(corporation|corp\.?|co\.,? ?ltd\.?|imaging|company)\b/gi, '').trim();
  if (!model) return m || null;
  return model.toLowerCase().startsWith(m.split(' ')[0].toLowerCase()) ? model : `${m.split(' ')[0]} ${model}`.trim();
}

/** → { camera, lens, focal, aperture, shutter, iso, taken } or null. */
export async function readExif(file) {
  try {
    const raw = parse(await file.slice(0, 256 * 1024).arrayBuffer());
    if (!raw) return null;
    const out = {
      camera: camera(raw.make, raw.model),
      lens: raw.lens || null,
      focal: raw.focal ? Math.round(num(raw.focal)) : null,
      aperture: raw.fnumber ? Math.round(num(raw.fnumber) * 10) / 10 : null,
      shutter: shutter(raw.exposure),
      iso: raw.iso ?? null,
      taken: raw.taken ? raw.taken.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3') : null,
    };
    return Object.values(out).some(v => v != null) ? out : null;
  } catch {
    return null;
  }
}

/** "Leica M11 · 35mm · f/2 · 1/250 s · ISO 200" */
export function exifLine(e) {
  if (!e) return '';
  return [
    e.camera,
    e.focal && `${e.focal}mm`,
    e.aperture && `f/${e.aperture}`,
    e.shutter && `${e.shutter} s`,
    e.iso && `ISO ${e.iso}`,
  ].filter(Boolean).join(' · ');
}

/**
 * Files in the order they were taken (oldest first). Phones hand over picked photos in
 * their own order; this reads only each file's small header. Photos without a date keep
 * their file date, then their name ("DSC00065" before "DSC00083").
 */
export async function sortByTaken(files) {
  const list = await Promise.all([...files].map(async (f, i) => {
    let taken = null;
    try { taken = (await readExif(f))?.taken ?? null; } catch { taken = null; }
    return { f, i, key: taken ? Date.parse(taken.replace(' ', 'T')) || null : null };
  }));
  const at = x => x.key ?? x.f.lastModified ?? 0;
  return list
    .sort((a, b) => at(a) - at(b) || a.f.name.localeCompare(b.f.name, undefined, { numeric: true }) || a.i - b.i)
    .map(x => x.f);
}
