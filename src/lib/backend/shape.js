import { cleanGenres, cleanRoleCustom } from '../role';
import { limitsOf, planOf } from '../plans';

/**
 * One place that knows how database rows become the objects the public
 * site renders (the same shape as data/catalog.js), plus the defaults a new
 * creator starts with and the rules for "ready to submit".
 */

/** A photographer's main genre. */
export { ROLES } from '../role';
export const LANGS = ['ka', 'en', 'ru', 'tr', 'fr'];
export const MAX_PACKAGES = 4;
export const GEAR_MAX = 2000;
export const MIN_WORKS = 4;
export const THIS_YEAR = new Date().getFullYear();

const TRANSLIT = {
  ა: 'a', ბ: 'b', გ: 'g', დ: 'd', ე: 'e', ვ: 'v', ზ: 'z', თ: 't', ი: 'i', კ: 'k', ლ: 'l', მ: 'm', ნ: 'n', ო: 'o',
  პ: 'p', ჟ: 'zh', რ: 'r', ს: 's', ტ: 't', უ: 'u', ფ: 'p', ქ: 'k', ღ: 'gh', ყ: 'q', შ: 'sh', ჩ: 'ch', ც: 'ts',
  ძ: 'dz', წ: 'ts', ჭ: 'ch', ხ: 'kh', ჯ: 'j', ჰ: 'h',
};

/** "ნინო ბერიძე" → "nino-beridze" (national romanisation). */
export function slugify(s) {
  return [...(s || '').toLowerCase()].map(ch => TRANSLIT[ch] ?? ch).join('')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

export const romanize = s => [...(s || '')].map(ch => TRANSLIT[ch] ?? ch).join('').replace(/(^|\s)\S/g, m => m.toUpperCase());

/** A bilingual field where a missing side falls back to the other. */
export const bi = (ka, en) => ({ ka: ka || en || '', en: en || ka || '' });

const empty = () => ({ ka: '', en: '' });
/** A new, empty price package. */
export const blankPackage = (id = `pkg-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`) =>
  ({ id, name: empty(), time: empty(), delivery: empty(), items: [], price: 0, featured: false });


export function newProfile({ id, email, name = '', role = 'portrait', roleCustom = '' }) {
  const ka = /[\u10D0-\u10FF]/.test(name) ? name : '';
  const en = ka ? romanize(name) : name;
  return {
    id,
    is_admin: false,
    slug: null,
    name_ka: ka,
    name_en: en,
    role,
    role_custom: role === 'other' ? cleanRoleCustom(roleCustom) : '',
    genres: [],
    city: 'tbilisi',
    bio_ka: '',
    bio_en: '',
    available: true,
    rate: 300,
    since: THIS_YEAR - 3,
    response_hours: 4,
    languages: ['ka', 'en'],
    phone: '',
    instagram: '',
    contact_email: email ?? '',
    avatar_path: null,
    cover_work_id: null,
    packages: [],
    gear: '',
    status: 'draft',
    review_note: null,
    submitted_at: null,
    reviewed_at: null,
    views: 0,
    phone_reveals: 0,
    plan: 'free',
    plan_until: null,
    intro_offer: false,
    studio_lead: null,
  };
}

/** What still blocks a profile from going to review. Empty list = ready. */
export function missing(profile, works) {
  const m = [];
  if (!profile.name_ka && !profile.name_en) m.push('name');
  // A name and one photo are enough to be listed; the rest only makes the page better.
  if (!works.some(w => !w.hidden && !w.review)) m.push('works');
  return m;
}

/**
 * How complete a profile is, 0–100. Each item has a weight; the four review
 * requirements from missing() are marked `required`. Works count partially.
 */
export function completeness(profile, works) {
  const visible = works.filter(w => !w.hidden && !w.review).length;
  const pkgs = Array.isArray(profile.packages) ? profile.packages : [];
  const items = [
    { key: 'name', weight: 10, tab: 'profile', required: true, progress: profile.name_ka || profile.name_en ? 1 : 0 },
    { key: 'avatar', weight: 10, tab: 'profile', progress: profile.avatar_path ? 1 : 0 },
    { key: 'bio', weight: 15, tab: 'profile', progress: profile.bio_ka || profile.bio_en ? 1 : 0 },
    { key: 'contact', weight: 10, tab: 'profile', progress: profile.phone || profile.instagram ? 1 : 0 },
    { key: 'works', weight: 20, tab: 'portfolio', required: true, progress: Math.min(1, visible / MIN_WORKS) },
    { key: 'city', weight: 5, tab: 'profile', progress: profile.city ? 1 : 0 },
    { key: 'moreWorks', weight: 5, tab: 'portfolio', progress: visible >= 8 ? 1 : 0 },
    { key: 'english', weight: 10, tab: 'profile', progress: ((profile.name_en ? 1 : 0) + (profile.bio_en ? 1 : 0)) / 2 },
    { key: 'package', weight: 10, tab: 'packages', progress: pkgs.some(k => k.price > 0) ? 1 : 0 },
    { key: 'gear', weight: 5, tab: 'packages', progress: typeof profile.gear === 'string' && profile.gear.trim() ? 1 : 0 },
  ];
  const percent = Math.round(items.reduce((sum, i) => sum + i.weight * i.progress, 0));
  return { percent, items: items.map(i => ({ ...i, done: i.progress >= 1 })) };
}

const PHONE = /^\+?[\d\s()-]{9,20}$/;
export const validPhone = p => !p || PHONE.test(p);
export const normalizePhone = p => {
  const d = (p || '').replace(/\D/g, '');
  if (!d) return '';
  const full = d.startsWith('995') ? d : d.length === 9 ? `995${d}` : d;
  return full.length === 12 ? `+${full.slice(0, 3)} ${full.slice(3, 6)} ${full.slice(6, 8)} ${full.slice(8, 10)} ${full.slice(10)}` : `+${full}`;
};
export const cleanInstagram = s => (s || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, '');

/** Albums: [{ id, title, cat?, catText?, cover?, place?, date?, note?, hidden? }] kept on the profile, in the
 *  order the photographer set; each photo points at one with album_id. cat: the album's genre;
 *  cover: the id of the photo shown first; place / date ("2026-06") / note: a line about the shoot;
 *  hidden: not on the profile, only for whoever has the album's link. */
export const ALBUMS_MAX = 100;
export const ALBUM_TITLE_MAX = 60;
export const cleanAlbums = a => (Array.isArray(a) ? a : [])
  .filter(x => x && typeof x.id === 'string' && typeof x.title === 'string' && x.title.trim())
  .slice(0, ALBUMS_MAX);
/** The photos of an album that still lack the album's genre, with it added (to save one by one). */
export const albumCatPatches = (works, albumId, cat) => (!cat ? [] : works
  .filter(w => w.album_id === albumId && !(w.categories ?? []).includes(cat))
  .map(w => ({ id: w.id, categories: [...(w.categories ?? []).filter(c => c !== 'other'), cat] })));
export const ALBUM_PLACE_MAX = 60;
/** A category the photographer writes themselves, when none of the site's fits. */
export const ALBUM_CAT_MAX = 40;
export const ALBUM_NOTE_MAX = 200;
export const newAlbumId = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Database rows → the object the public site renders. */
export function toCreator(p, works) {
  const name = bi(p.name_ka, p.name_en);
  // Over the plan's limits (e.g. Pro has ended) the extra photos and packages are kept but not shown.
  const limit = limitsOf(p);
  const creator = {
    id: p.id,
    slug: p.slug,
    fromDb: true,
    status: p.status,
    name,
    role: p.role,
    roleCustom: p.role === 'other' ? (p.role_custom ?? '') : '',
    genres: cleanGenres(p.genres, p.role),
    city: p.city,
    available: p.available,
    rate: p.rate,
    since: p.since,
    bio: bi(p.bio_ka, p.bio_en),
    contacts: { phone: p.phone, instagram: p.instagram, email: p.contact_email },
    languages: p.languages?.length ? p.languages : ['ka'],
    packages: (p.packages ?? []).slice(0, limit.packages).filter(k => k.price > 0),
    gear: typeof p.gear === 'string' ? p.gear.trim() : '',
    response: p.response_hours,
    rating: p.rating?.n ? p.rating : null,
    avatar: p.avatar_url ?? null,
    albums: cleanAlbums(p.albums).map(a => ({
      id: a.id, title: { ka: a.title, en: a.title }, cat: typeof a.cat === 'string' ? a.cat : null,
      catText: typeof a.catText === 'string' ? a.catText.slice(0, ALBUM_CAT_MAX) : '',
      cover: typeof a.cover === 'string' ? a.cover : null,
      place: typeof a.place === 'string' ? a.place.slice(0, ALBUM_PLACE_MAX) : '',
      date: typeof a.date === 'string' && /^\d{4}(-\d{2})?$/.test(a.date) ? a.date : '',
      note: typeof a.note === 'string' ? a.note.slice(0, ALBUM_NOTE_MAX) : '',
      hidden: a.hidden === true,
    })),
    plan: planOf(p).id,
    featured: !!p.featured,
    verified: !!p.verified,
    busy: futureDates(p.busy_dates),
  };
  creator.works = works.filter(w => !w.hidden && !w.review).slice(0, limit.works).map((w, i) => ({
    id: w.id,
    no: String(200 + i).padStart(3, '0'),
    creator,
    kind: w.kind,
    categories: w.categories?.length ? w.categories : [p.role],
    city: w.city || p.city,
    w: w.width,
    h: w.height,
    title: bi(w.title_ka, w.title_en),
    tone: w.tone || '#808080',
    thumb: w.thumb_url,
    src: w.full_url,
    video: null,
    exif: w.exif ?? null,
    albumId: w.album_id ?? null,
    featured: !!w.featured,
  }));
  // Photos in a hidden album stay off the profile, the feed and the genre pages: only the album's
  // own link (?album=<id>) shows them, from creator.unlisted.
  const hiddenAlbums = new Set(creator.albums.filter(a => a.hidden).map(a => a.id));
  creator.unlisted = creator.works.filter(w => hiddenAlbums.has(w.albumId));
  if (creator.unlisted.length) creator.works = creator.works.filter(w => !hiddenAlbums.has(w.albumId));
  creator.cover = creator.works.find(w => w.id === p.cover_work_id)
    ?? creator.works.find(w => w.kind === 'photo' && w.w >= w.h)
    ?? creator.works[0]
    ?? null;
  return creator;
}

/** Booked days from today on, sorted: the past is of no use to a client. */
/** Average stars and how many approved reviews, for cards. */
export function ratingSummary(list) {
  const n = list.length;
  // month: reviews from the last 30 days (the home page's photographer of the month)
  const since = Date.now() - 30 * 864e5;
  const month = list.filter(r => r.created_at && Date.parse(r.created_at) >= since).length;
  return { n, month, avg: n ? Math.round((list.reduce((a, r) => a + r.rating, 0) / n) * 10) / 10 : 0 };
}

export function futureDates(list) {
  if (!Array.isArray(list)) return [];
  const from = todayIso();
  return [...new Set(list.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= from))].sort();
}
function todayIso() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
