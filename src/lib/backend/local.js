import { cleanAlbums, newProfile, missing, ratingSummary } from './shape';
import { cleanUsername, randomUsername, usernameProblem } from '../username';
import { INTRO, MAX_SEATS, PLANS, hasCustomLink, limitsOf, rankOf, today } from '../plans';
import { processAvatar, processFile } from './media';

/**
 * Demo backend. Same API as the Supabase backend, but everything lives in
 * this browser: rows in localStorage, media blobs in IndexedDB. It applies
 * the same rules the database enforces with row-level security, so the
 * Studio and moderation flows behave the way they will in production.
 */

const DB_KEY = 'khedi:demo-db';
const SESSION_KEY = 'khedi:demo-session';
const ADMIN = { email: 'admin@photohub.ge', password: 'photohub-admin' };

/* ---------------------------------------------------------------- storage */

const memory = new Map();
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return memory.get(k) ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { memory.set(k, v); } },
  del(k) { try { localStorage.removeItem(k); } catch { memory.delete(k); } },
};

let idbPromise;
function idb() {
  if (!idbPromise) {
    idbPromise = new Promise(res => {
      try {
        const req = indexedDB.open('khedi-demo', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('media');
        req.onsuccess = () => res(req.result);
        req.onerror = () => res(null);
      } catch { res(null); }
    });
  }
  return idbPromise;
}
const blobMemory = new Map();
async function putBlob(path, blob) {
  const db = await idb();
  if (!db) { blobMemory.set(path, blob); return; }
  await new Promise((res, rej) => {
    const tx = db.transaction('media', 'readwrite');
    tx.objectStore('media').put(blob, path);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}
async function getBlob(path) {
  const db = await idb();
  if (!db) return blobMemory.get(path) ?? null;
  return new Promise(res => {
    const req = db.transaction('media').objectStore('media').get(path);
    req.onsuccess = () => res(req.result ?? null);
    req.onerror = () => res(null);
  });
}
async function delBlob(path) {
  urls.get(path) && URL.revokeObjectURL(urls.get(path));
  urls.delete(path);
  const db = await idb();
  if (!db) { blobMemory.delete(path); return; }
  db.transaction('media', 'readwrite').objectStore('media').delete(path);
}

const urls = new Map();
async function urlFor(path) {
  if (!path) return null;
  if (urls.has(path)) return urls.get(path);
  const blob = await getBlob(path);
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  urls.set(path, u);
  return u;
}

/* -------------------------------------------------------------- database */

let db = load();
function load() {
  try {
    const d = JSON.parse(store.get(DB_KEY));
    if (d?.users && d.profiles && d.works) { delete d.stories; d.daily ??= []; d.requests ??= []; d.reviews ??= []; d.payments ??= []; return d; }
  } catch { /* fresh */ }
  return { users: [], profiles: {}, works: {}, daily: [], requests: [], reviews: [], payments: [] };
}
function save() {
  store.set(DB_KEY, JSON.stringify(db));
  emit();
}

const listeners = new Set();
const emit = () => listeners.forEach(fn => fn());
const authListeners = new Set();

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
const now = () => new Date().toISOString();
const wait = (ms = 220) => new Promise(r => setTimeout(r, ms));

async function hash(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0;
  for (const b of data) h = (h * 31 + b) | 0;
  return String(h);
}

class AuthError extends Error {
  constructor(code) { super(code); this.code = code; }
}

async function seedAdmin() {
  if (db.users.some(u => u.email === ADMIN.email)) return;
  const id = uid();
  const salt = uid();
  db.users.push({ id, email: ADMIN.email, salt, hash: await hash(ADMIN.password, salt), created_at: now() });
  db.profiles[id] = { ...newProfile({ id, email: ADMIN.email, name: 'photohub.ge' }), is_admin: true, account: 'admin' };
  save();
}
const ready = seedAdmin();

/* ------------------------------------------------------------------ auth */

function currentUser() {
  const id = store.get(SESSION_KEY);
  const u = id && db.users.find(x => x.id === id);
  return u ? { id: u.id, email: u.email } : null;
}
function requireUser() {
  const u = currentUser();
  if (!u) throw new AuthError('session');
  return u;
}
const isAdmin = id => !!db.profiles[id]?.is_admin;
/** Max places left in a genre (MAX_SEATS each), not counting the asker. */
const seatsLeft = (role, me) => Math.max(0, MAX_SEATS - Object.values(db.profiles)
  .filter(p => p.id !== me && p.plan === 'max' && p.plan_until >= today() && p.role === role).length);
const setSession = id => {
  id ? store.set(SESSION_KEY, id) : store.del(SESSION_KEY);
  const user = currentUser();
  authListeners.forEach(fn => fn(user));
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------------------------------------------------------------- helpers */

const worksOf = id => Object.values(db.works).filter(w => w.creator_id === id).sort((a, b) => a.position - b.position);

async function withUrls(profile) {
  return { ...profile, avatar_url: await urlFor(profile.avatar_path) };
}
async function workWithUrls(w) {
  const [thumb_url, full_url] = await Promise.all([urlFor(w.thumb_path), urlFor(w.full_path)]);
  return { ...w, thumb_url, full_url };
}
async function bundle(profile) {
  const rating = ratingSummary((db.reviews ?? []).filter(r => r.creator_id === profile.id && r.status === 'approved'));
  return { profile: { ...(await withUrls(profile)), rating }, works: await Promise.all(worksOf(profile.id).map(workWithUrls)) };
}

/** One more of `kind` today for a profile's daily statistics. */
function count(profileId, kind) {
  const day = today();
  const row = db.daily.find(r => r.profile_id === profileId && r.day === day && r.kind === kind);
  if (row) row.n += 1; else db.daily.push({ profile_id: profileId, day, kind, n: 1 });
}

const takenSlugs = selfId => new Set([
  ...Object.values(db.profiles).filter(p => p.id !== selfId).map(p => p.slug),
]);


/** The columns an owner may change. status, is_admin, counters: not. */
const OWNER_FIELDS = new Set(['paused', 'busy_dates', 'email_alerts', 'newsletter', 'name_ka', 'name_en', 'role', 'role_custom', 'city', 'bio_ka', 'bio_en', 'available', 'rate', 'since', 'response_hours',
  'languages', 'phone', 'instagram', 'contact_email', 'cover_work_id', 'packages', 'gear', 'slug', 'albums', 'auto_renew', 'genres']);
const WORK_FIELDS = new Set(['title_ka', 'title_en', 'categories', 'city', 'album_id']);

const PLAN_FIELDS = ['plan', 'plan_until', 'intro_offer', 'studio_lead'];
const pickPlan = patch => Object.fromEntries(Object.entries(patch).filter(([k]) => PLAN_FIELDS.includes(k)));
const introUsed = () => Object.values(db.profiles).filter(p => p.intro_offer).length;

/* ------------------------------------------------------------------- API */

export const local = {
  mode: 'demo',
  demoAdmin: ADMIN,

  async getSession() { await ready; return currentUser(); },
  onAuthChange(fn) { authListeners.add(fn); return () => authListeners.delete(fn); },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  async usernameAvailable(u) {
    await ready;
    u = cleanUsername(u);
    return !usernameProblem(u) && !takenSlugs(null).has(u);
  },

  async signUp({ email, password, name, role, roleCustom, newsletter = false }) {
    await ready; await wait();
    email = email.trim().toLowerCase();
    // Everyone starts at name-k4x7; Pro and Max can pick their own address later.
    let username = randomUsername(name);
    while (takenSlugs(null).has(username)) username = randomUsername(name);
    if (!EMAIL.test(email)) throw new AuthError('email');
    if (password.length < 8) throw new AuthError('password');
    if (db.users.some(u => u.email === email)) throw new AuthError('exists');
    const id = uid();
    const salt = uid();
    db.users.push({ id, email, salt, hash: await hash(password, salt), created_at: now() });
    const p = newProfile({ id, email, name: name.trim(), role, roleCustom });
    p.slug = username;
    p.newsletter = !!newsletter;
    p.created_at = p.updated_at = now();
    db.profiles[id] = p;
    save();
    setSession(id);
    return { user: currentUser(), needsConfirm: false };
  },

  // Google needs the real (Supabase) backend.
  async signInWithGoogle() { await wait(); throw new AuthError('googleDemo'); },
  async signInWithProvider() { await wait(); throw new AuthError('googleDemo'); },

  async signIn({ email, password }) {
    await ready; await wait();
    const u = db.users.find(x => x.email === email.trim().toLowerCase());
    if (!u || u.hash !== await hash(password, u.salt)) throw new AuthError('credentials');
    setSession(u.id);
    return currentUser();
  },

  async signOut() { setSession(null); },

  async deleteAccount() {
    const u = requireUser();
    for (const [id, w] of Object.entries(db.works)) if (w.creator_id === u.id) delete db.works[id];
    delete db.profiles[u.id];
    db.users = db.users.filter(x => x.id !== u.id);
    save();
    setSession(null);
  },

  async updatePassword(password) {
    const u = requireUser();
    if (password.length < 8) throw new AuthError('password');
    const row = db.users.find(x => x.id === u.id);
    row.salt = row.salt ?? uid();
    row.hash = await hash(password, row.salt);
    save();
  },

  async resetPassword(email) {
    await wait();
    if (!EMAIL.test(email.trim())) throw new AuthError('email');
    // Demo: no email is sent. Supabase sends a reset link.
  },

  async getProfile() {
    const u = currentUser();
    return u && db.profiles[u.id] ? withUrls(db.profiles[u.id]) : null;
  },

  async updateProfile(patch) {
    const u = requireUser();
    const p = db.profiles[u.id];
    // Same rule as the database: packages can't grow past the plan. Editing or removing
    // is always fine, so a photographer whose Pro ended can still tidy up.
    const n = patch.packages?.length ?? 0;
    if ('packages' in patch && n > limitsOf(p).packages && n > (p.packages?.length ?? 0)) throw new AuthError('planLimit');
    const na = patch.albums?.length ?? 0;
    if ('albums' in patch && na > limitsOf(p).albums && na > (p.albums?.length ?? 0)) throw new AuthError('planLimit');
    if ('slug' in patch && patch.slug !== p.slug) {
      // Same rule as the database: a chosen address is for Pro and up.
      if (!hasCustomLink(p)) throw new AuthError('customLink');
      const slug = cleanUsername(patch.slug);
      if (usernameProblem(slug)) throw new AuthError('username');
      if (takenSlugs(u.id).has(slug)) throw new AuthError('usernameTaken');
    }
    for (const [k, v] of Object.entries(patch)) if (OWNER_FIELDS.has(k)) p[k] = k === 'slug' ? cleanUsername(v) : v;
    p.updated_at = now();
    save();
    return withUrls(p);
  },

  async uploadAvatar(file) {
    const u = requireUser();
    const blob = await processAvatar(file);
    const p = db.profiles[u.id];
    if (p.avatar_path) await delBlob(p.avatar_path);
    p.avatar_path = `${u.id}/avatar-${Date.now()}`;
    await putBlob(p.avatar_path, blob);
    save();
    return withUrls(p);
  },

  async submitForReview() {
    const u = requireUser();
    const p = db.profiles[u.id];
    if (missing(p, worksOf(u.id)).length) throw new AuthError('incomplete');
    if (p.status === 'draft' || p.status === 'rejected') {
      // No manual review for now: a complete page goes live at once.
      p.status = 'approved';
      p.submitted_at = now();
      p.reviewed_at = now();
      p.review_note = null;
      save();
    }
    return withUrls(p);
  },

  async listMyWorks() {
    const u = requireUser();
    return Promise.all(worksOf(u.id).map(workWithUrls));
  },

  /** onStage('processing' | 'uploading' | 'done') */
  async addWork(file, meta = {}, onStage = () => {}) {
    const u = requireUser();
    if (worksOf(u.id).length >= limitsOf(db.profiles[u.id]).works) throw new AuthError('planLimit');
    if (!(db.profiles[u.id].albums ?? []).some(a => a.id === meta.album_id)) throw new AuthError('album');
    onStage('processing');
    const m = await processFile(file);
    onStage('uploading');
    const id = uid();
    const dir = `${u.id}/${id}`;
    const w = {
      id,
      creator_id: u.id,
      kind: m.kind,
      title_ka: meta.title_ka ?? '',
      title_en: meta.title_en ?? '',
      categories: meta.categories ?? [db.profiles[u.id].role],
      album_id: meta.album_id ?? null,
      city: meta.city ?? db.profiles[u.id].city,
      width: m.width,
      height: m.height,
      tone: m.tone,
      full_path: `${dir}/full`,
      thumb_path: `${dir}/thumb`,
      exif: m.exif ?? null,
      position: worksOf(u.id).length,
      hidden: false,
      review: !!(await meta.review),
      created_at: now(),
    };
    await putBlob(w.full_path, m.full);
    await putBlob(w.thumb_path, m.thumb);
    db.works[id] = w;
    // A name and one photo: the page is listed at once (same as the database does).
    const p = db.profiles[u.id];
    if (p && p.status === 'draft' && !w.review && (p.name_ka || p.name_en)) Object.assign(p, { status: 'approved', submitted_at: now(), reviewed_at: now() });
    save();
    onStage('done');
    return workWithUrls(w);
  },

  async updateWork(id, patch) {
    const u = requireUser();
    const w = db.works[id];
    if (!w || w.creator_id !== u.id) throw new AuthError('forbidden');
    for (const [k, v] of Object.entries(patch)) if (WORK_FIELDS.has(k)) w[k] = v;
    save();
    return workWithUrls(w);
  },

  async deleteWork(id) {
    const u = requireUser();
    const w = db.works[id];
    if (!w || w.creator_id !== u.id) throw new AuthError('forbidden');
    await Promise.all([w.full_path, w.thumb_path].map(delBlob));
    delete db.works[id];
    const p = db.profiles[u.id];
    if (p.cover_work_id === id) p.cover_work_id = null;
    worksOf(u.id).forEach((x, i) => { x.position = i; });
    save();
  },

  async reorderWorks(ids) {
    const u = requireUser();
    ids.forEach((id, i) => { if (db.works[id]?.creator_id === u.id) db.works[id].position = i; });
    save();
  },

  /** Approved creators with their visible works, newest approval first. */
  async listPublished() {
    await ready;
    const live = Object.values(db.profiles).filter(p => p.status === 'approved' && !p.paused)
      .sort((a, b) => (b.reviewed_at ?? '').localeCompare(a.reviewed_at ?? ''));
    return Promise.all(live.map(bundle));
  },

  /** The signed-in creator's own page, approved or not (for preview). */
  async getOwnBundle() {
    const u = currentUser();
    return u && db.profiles[u.id] ? bundle(db.profiles[u.id]) : null;
  },

  async track(profileId, kind) {
    const p = db.profiles[profileId];
    if (!p || p.status !== 'approved' || currentUser()?.id === profileId) return;
    if (!['view', 'phone', 'whatsapp', 'instagram', 'email'].includes(kind)) return;
    if (kind === 'view') p.views += 1;
    if (kind === 'phone') p.phone_reveals += 1;
    count(profileId, kind);
    store.set(DB_KEY, JSON.stringify(db));      // no re-render for counters
  },

  async getStats(from) {
    const u = requireUser();
    return db.daily.filter(r => r.profile_id === u.id && r.day >= from).map(({ day, kind, n }) => ({ day, kind, n }));
  },

  async sendRequest(creatorId, f) {
    await wait();
    const p = db.profiles[creatorId];
    if (!p || p.status !== 'approved' || !limitsOf(p).requests) throw new AuthError('requestClosed');
    db.requests.push({
      id: uid(), creator_id: creatorId, name: f.name.trim().slice(0, 80), contact: f.contact.trim().slice(0, 120),
      event_date: f.date || null, package: (f.package || '').slice(0, 120), message: (f.message || '').trim().slice(0, 1500),
      status: 'new', created_at: now(),
    });
    count(creatorId, 'request');
    save();
  },

  /** Admin: profiles and reviews waiting for a look. Photographer: unread client requests. */
  async alertCount(admin) {
    const u = currentUser();
    if (!u) return 0;
    if (admin) return isAdmin(u.id) ? Object.values(db.profiles).filter(p => p.status === 'pending' && !p.is_admin).length + db.reviews.filter(r => r.status === 'pending').length : 0;
    return db.requests.filter(r => r.creator_id === u.id && r.status === 'new').length;
  },

  /** Demo: no bank. The plan switches on at once, as the real callback would. */
  async startPayment(plan, period, { save: keepCard = true } = {}) {
    const u = requireUser();
    await wait();
    const p = db.profiles[u.id];
    const price = ['standard', 'pro', 'max', 'studio'].includes(plan) ? PLANS[plan].price[period] : null;
    if (!price) throw new AuthError('payment');
    const intro = INTRO.slots > 0 && plan === 'pro' && period === 'month' && !p.intro_offer && !db.payments.some(x => x.profile_id === u.id && x.status === 'completed');
    const day = new Date().toISOString().slice(0, 10);
    if (p.plan_until >= day && rankOf(plan) < rankOf(p.plan)) throw new AuthError('downgrade');
    if (plan === 'max' && !(p.plan === 'max' && p.plan_until >= day) && seatsLeft(p.role, u.id) <= 0) throw new AuthError('maxFull');
    const MONTH = { standard: PLANS.standard.price.month, pro: PLANS.pro.price.month, max: PLANS.max.price.month, studio: PLANS.studio.price.month };
    const left = p.plan_until > day && MONTH[p.plan] ? Math.round((new Date(p.plan_until) - new Date(day)) / 864e5) : 0;
    // Same plan: add to its end. Moving up: the unused days carry over at their value.
    const from = p.plan === plan && p.plan_until >= day ? p.plan_until
      : left ? new Date(Date.parse(`${day}T12:00:00Z`) + Math.floor(left * MONTH[p.plan] / MONTH[plan]) * 864e5).toISOString().slice(0, 10) : day;
    const d = new Date(`${from}T12:00:00Z`);
    if (period === 'year') d.setUTCFullYear(d.getUTCFullYear() + 1); else d.setUTCMonth(d.getUTCMonth() + 1);
    const until = d.toISOString().slice(0, 10);
    const pay = { id: uid(), profile_id: u.id, plan, period, amount: intro ? INTRO.price : price, intro, card_saved: !intro && keepCard, auto: false, status: 'completed', plan_until: until, created_at: now(), paid_at: now() };
    db.payments.push(pay);
    const wasOwner = p.studio_lead === p.id;
    Object.assign(p, { plan, plan_until: until, intro_offer: p.intro_offer || intro, studio_lead: plan === 'studio' ? p.id : null });
    for (const m of Object.values(db.profiles).filter(x => x.studio_lead === p.id && x.id !== p.id)) {
      if (plan === 'studio') m.plan_until = until;
      else if (wasOwner) Object.assign(m, { plan: 'free', plan_until: null, studio_lead: null });
    }
    save();
    return `${location.pathname}?pay=${pay.id}#studio`;
  },

  async studioTeam() {
    const u = requireUser();
    const me = db.profiles[u.id];
    const day = new Date().toISOString().slice(0, 10);
    const active = x => x.plan === 'studio' && x.plan_until >= day;
    if (me.studio_lead && me.studio_lead !== me.id && active(me)) {
      const o = db.profiles[me.studio_lead];
      return { role: 'member', owner: { name: o?.name_ka || o?.name_en, slug: o?.slug } };
    }
    if (!(active(me) && me.studio_lead === me.id)) return { role: 'none' };
    if (!me.studio_code) { me.studio_code = uid().replace(/-/g, '').slice(0, 18); save(); }
    const members = Object.values(db.profiles).filter(x => x.studio_lead === me.id && x.id !== me.id).map(x => ({ id: x.id, name: x.name_ka || x.name_en, slug: x.slug }));
    return { role: 'owner', code: me.studio_code, seats: PLANS.studio.seats, until: me.plan_until, members };
  },
  async studioNewCode() {
    const u = requireUser();
    const me = db.profiles[u.id];
    if (me.studio_lead !== me.id) throw new AuthError('forbidden');
    me.studio_code = uid().replace(/-/g, '').slice(0, 18); save();
    return me.studio_code;
  },
  async studioInvite(code) {
    const day = new Date().toISOString().slice(0, 10);
    const o = Object.values(db.profiles).find(x => x.studio_code === code && x.plan === 'studio' && x.plan_until >= day && x.studio_lead === x.id);
    if (!o) return null;
    return { name: o.name_ka || o.name_en, slug: o.slug, free: PLANS.studio.seats - 1 - Object.values(db.profiles).filter(x => x.studio_lead === o.id && x.id !== o.id).length };
  },
  async studioJoin(code) {
    const u = requireUser();
    const me = db.profiles[u.id];
    const day = new Date().toISOString().slice(0, 10);
    const o = Object.values(db.profiles).find(x => x.studio_code === code && x.plan === 'studio' && x.plan_until >= day && x.studio_lead === x.id);
    if (!o) throw new AuthError('studioLink');
    if (o.id === me.id || me.studio_lead === o.id) return;
    if (me.plan !== 'free' && me.plan_until >= day) throw new AuthError('studioHasPlan');
    if (Object.values(db.profiles).filter(x => x.studio_lead === o.id && x.id !== o.id).length >= PLANS.studio.seats - 1) throw new AuthError('studioFull');
    Object.assign(me, { plan: 'studio', plan_until: o.plan_until, studio_lead: o.id });
    save();
  },
  async studioRemove(memberId = null) {
    const u = requireUser();
    const m = db.profiles[memberId ?? u.id];
    if (!m || !m.studio_lead || m.studio_lead === m.id || !(m.id === u.id || m.studio_lead === u.id)) throw new AuthError('forbidden');
    Object.assign(m, { plan: 'free', plan_until: null, studio_lead: null });
    save();
  },

  async paymentStatus(id) {
    const u = requireUser();
    const x = db.payments.find(r => r.id === id && r.profile_id === u.id);
    return x ? { id: x.id, plan: x.plan, period: x.period, amount: x.amount, status: x.status, plan_until: x.plan_until } : null;
  },

  async renewal() {
    const u = requireUser();
    return db.payments.filter(r => r.profile_id === u.id && r.status === 'completed' && !r.auto)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;
  },

  async listPayments() {
    const u = requireUser();
    return db.payments.filter(r => r.profile_id === u.id && r.status !== 'created').sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async listReviews(creatorId) {
    await ready;
    return db.reviews.filter(r => r.creator_id === creatorId && r.status === 'approved')
      .sort((a, b) => b.created_at.localeCompare(a.created_at)).map(({ id, name, rating, body, created_at }) => ({ id, name, rating, body, created_at }));
  },

  async sendReview(creatorId, f) {
    await wait();
    if (db.profiles[creatorId]?.status !== 'approved') throw new AuthError('reviewClosed');
    if (db.reviews.filter(r => r.creator_id === creatorId && r.status === 'pending').length >= 10) throw new AuthError('rate');
    const rating = Math.round(f.rating);
    const name = f.name.trim().slice(0, 60); const body = f.body.trim().slice(0, 1000);
    if (!name || rating < 1 || rating > 5 || body.length < 10) throw new AuthError('forbidden');
    db.reviews.push({ id: uid(), creator_id: creatorId, name, rating, body, status: 'pending', created_at: now() });
    save();
  },

  async listPendingReviews() {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    return db.reviews.filter(r => r.status === 'pending').sort((a, b) => a.created_at.localeCompare(b.created_at)).map(r => {
      const p = db.profiles[r.creator_id];
      return { ...r, creator: p ? { slug: p.slug, name: p.name_ka || p.name_en } : null };
    });
  },

  async approveReview(id) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    const r = db.reviews.find(x => x.id === id);
    if (r) { r.status = 'approved'; save(); }
  },

  async deleteReview(id) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    db.reviews = db.reviews.filter(x => x.id !== id);
    save();
  },

  async listRequests() {
    const u = requireUser();
    return db.requests.filter(r => r.creator_id === u.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async setRequestStatus(id, status) {
    const u = requireUser();
    const r = db.requests.find(x => x.id === id && x.creator_id === u.id);
    if (r) { r.status = status; save(); }
  },

  async deleteRequest(id) {
    const u = requireUser();
    db.requests = db.requests.filter(x => !(x.id === id && x.creator_id === u.id));
    save();
  },

  /* -------------------------------------------------------------- admin */

  async listForReview() {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    const all = Object.values(db.profiles).filter(p => !p.is_admin)
      .sort((a, b) => (b.submitted_at ?? b.created_at ?? '').localeCompare(a.submitted_at ?? a.created_at ?? ''));
    return Promise.all(all.map(bundle));
  },

  async setStatus(profileId, status, note = null) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    const p = db.profiles[profileId];
    p.status = status;
    p.review_note = status === 'rejected' ? note : null;
    p.reviewed_at = now();
    save();
  },

  /** Admin: plan, end date, intro offer and studio membership. */
  async setPlan(profileId, patch) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    const p = db.profiles[profileId];
    if (!p) throw new AuthError('forbidden');
    const next = { ...p, ...pickPlan(patch) };
    if (!PLANS[next.plan]) throw new AuthError('forbidden');
    if (next.intro_offer && !p.intro_offer) {
      if (next.plan !== INTRO.plan) throw new AuthError('introPlan');
      if (introUsed() >= INTRO.slots) throw new AuthError('introFull');
    }
    Object.assign(p, pickPlan(patch));
    p.updated_at = now();
    save();
  },

  /** Public: how many 10 ₾ intro months are still available. */
  async maxSeatsLeft(role) {
    return seatsLeft(role, currentUser()?.id);
  },

  /** Admin: everyone who said yes to newsletters (email, name, plan, joined). */
  async newsletterList() {
    if (!currentUser()?.is_admin) throw new AuthError('forbidden');
    return db.users.filter(u => db.profiles[u.id]?.newsletter).map(u => {
      const p = db.profiles[u.id];
      return { email: u.email, name: p.name_ka || p.name_en || '', plan: p.plan, created_at: u.created_at };
    });
  },

  async introLeft() {
    await ready;
    return Math.max(0, INTRO.slots - introUsed());
  },

  async reviewWork(workId, ok) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    Object.assign(db.works[workId], { review: false, hidden: !ok });
    save();
  },

  async setWorkHidden(workId, hidden) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    db.works[workId].hidden = hidden;
    save();
  },

  /** Admin: a photographer's album list (add, rename, remove), saved as given. */
  async setAlbums(profileId, albums) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    db.profiles[profileId].albums = cleanAlbums(albums);
    save();
  },

  /** Admin: put one of a photographer's photos into one of their albums (null: no album). */
  async setWorkAlbum(workId, albumId) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    db.works[workId].album_id = albumId || null;
    save();
  },

  /** Admin: a photo's genres. */
  async setWorkCategories(workId, categories) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    db.works[workId].categories = categories;
    save();
  },

  /** Admin: front-page picks — a photographer for Spotlight, a photo for Up close. */
  async setFeatured(kind, id, featured) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    const row = kind === 'work' ? db.works[id] : db.profiles[id];
    if (!row) throw new AuthError('forbidden');
    row.featured = !!featured;
    save();
  },

  /** Admin: the ✓ next to a photographer's name. */
  async setVerified(id, verified) {
    const u = requireUser();
    if (!isAdmin(u.id)) throw new AuthError('forbidden');
    if (!db.profiles[id]) throw new AuthError('forbidden');
    db.profiles[id].verified = !!verified;
    save();
  },
};
