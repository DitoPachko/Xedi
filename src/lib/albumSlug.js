// Readable album links: the album's name in Latin letters (ქორწილი → qorwili),
// used in photohub.ge/<username>?album=qorwili. Shared by the app and api/share.js.

const GEO = {
  ა: 'a', ბ: 'b', გ: 'g', დ: 'd', ე: 'e', ვ: 'v', ზ: 'z', თ: 't', ი: 'i', კ: 'k', ლ: 'l', მ: 'm', ნ: 'n', ო: 'o',
  პ: 'p', ჟ: 'zh', რ: 'r', ს: 's', ტ: 't', უ: 'u', ფ: 'f', ქ: 'q', ღ: 'gh', ყ: 'y', შ: 'sh', ჩ: 'ch', ც: 'c', ძ: 'dz',
  წ: 'w', ჭ: 'ch', ხ: 'x', ჯ: 'j', ჰ: 'h',
};

const titleText = t => (t && typeof t === 'object' ? t.ka || t.en || '' : String(t ?? ''));

/** One title in Latin letters, lower case, words joined by dashes. */
export function latinSlug(title) {
  return [...titleText(title).toLowerCase()].map(c => GEO[c] ?? c).join('')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '');
}

/** Every album's link name, unique within the profile (a second "ქორწილი" becomes qorwili-2). */
export function albumSlugs(albums) {
  const used = new Map();
  const out = new Map();
  for (const a of Array.isArray(albums) ? albums : []) {
    if (!a?.id) continue;
    const base = latinSlug(a.title) || 'album';
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    out.set(a.id, n > 1 ? `${base}-${n}` : base);
  }
  return out;
}

/** The album a link asks for: by its readable name, or by its id (older links). */
export function findAlbumId(albums, asked) {
  if (!asked) return null;
  const list = Array.isArray(albums) ? albums : [];
  if (list.some(a => a?.id === asked)) return asked;
  for (const [id, s] of albumSlugs(list)) if (s === asked.toLowerCase()) return id;
  return null;
}
