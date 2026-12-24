import { createClient } from '@supabase/supabase-js';
import { cleanAlbums, missing, ratingSummary as summary } from './shape';
import { cleanUsername, randomUsername, usernameProblem } from '../username';
import { CLEAN_URLS } from '../router';
import { limitsOf } from '../plans';

const PENDING_ROLE = 'khedi:pending-role';
import { processAvatar, processFile } from './media';
import { IS_APP, SITE_ORIGIN } from '../native';

/**
 * Production backend: Supabase Auth, Postgres and Storage.
 * Security lives in the database (supabase/schema.sql): row-level security
 * decides who reads and writes which rows, a trigger stops creators from
 * approving themselves, storage policies keep each user inside their own
 * folder. This file only calls the API.
 */

const BUCKET = 'media';
/** Sample photographers' slugs (src/data/catalog.js) aren't in the database but are taken. */

class BackendError extends Error {
  constructor(code, cause) { super(code); this.code = code; this.cause = cause; }
}

function authCode(error) {
  const c = error?.code ?? '';
  const m = error?.message ?? '';
  if (c === 'invalid_credentials' || /invalid login/i.test(m)) return 'credentials';
  if (c === 'user_already_exists' || /already registered/i.test(m)) return 'exists';
  if (c === 'weak_password' || /password/i.test(m)) return 'password';
  if (c === 'email_address_invalid' || /email.*invalid/i.test(m)) return 'email';
  if (c === 'email_not_confirmed') return 'confirm';
  if (/rate limit/i.test(m) || c.startsWith('over_')) return 'rate';
  return 'network';
}
// Plan rules raised by the database (supabase/schema.sql) come back as their own codes.
const dbCode = error => {
  const m = error?.message ?? '';
  if (/plan_limit/.test(m)) return 'planLimit';
  if (/custom_link/.test(m)) return 'customLink';
  if (/intro_full/.test(m)) return 'introFull';
  if (/intro_plan/.test(m)) return 'introPlan';
  if (/downgrade/.test(m)) return 'downgrade';
  if (/max_full/.test(m)) return 'maxFull';
  if (/studio_full/.test(m)) return 'studioFull';
  if (/studio_has_plan/.test(m)) return 'studioHasPlan';
  if (/studio_link/.test(m)) return 'studioLink';
  if (/request_closed/.test(m)) return 'requestClosed';
  if (/review_closed/.test(m)) return 'reviewClosed';
  if (/payments_off|bank|pay_state/.test(m)) return 'payment';
  if (/\brate\b/.test(m)) return 'rate';
  return undefined;
};
/** Where Supabase sends people back to: the site root on the real site (the router tidies #studio into /studio). */
// the phone app sends email links (sign-up, new password) to the website
const home = () => (IS_APP ? SITE_ORIGIN : location.origin + (CLEAN_URLS ? '/' : location.pathname));
const fail = (error, code) => { throw new BackendError(code ?? dbCode(error) ?? 'network', error); };

export function createSupabaseBackend(url, key) {
  const sb = createClient(url, key, {
    // PKCE: after Google or an email link, Supabase sends people back with ?code=… and keeps
    // our #studio route intact (the default flow would put the token in the hash).
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  });
  const listeners = new Set();
  const emit = () => listeners.forEach(fn => fn());
  const publicUrl = path => (path ? sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null);

  const withUrls = p => ({ ...p, avatar_url: publicUrl(p.avatar_path) });
  const workWithUrls = w => ({ ...w, thumb_url: publicUrl(w.thumb_path), full_url: publicUrl(w.full_path) });
  const bundle = row => {
    const { works = [], reviews, ...profile } = row;
    if (reviews) profile.rating = summary(reviews.filter(r => r.status === 'approved'));
    return {
      profile: withUrls(profile),
      works: [...works].sort((a, b) => a.position - b.position).map(workWithUrls),
    };
  };

  async function user() {
    const { data } = await sb.auth.getSession();
    const u = data.session?.user;
    return u ? { id: u.id, email: u.email } : null;
  }
  async function requireUser() {
    const u = await user();
    if (!u) throw new BackendError('session');
    return u;
  }

  async function upload(path, blob) {
    const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
    if (error) fail(error, /exceed|too large|size/i.test(error.message) ? 'imageSize' : 'upload');
  }

  /** Slugs are unique; on a clash try name-2, name-3… */
  // A genre picked before "Continue with Google" on the sign-up tab. Applied once, only to a profile
  // made in the last hour, so an old account signing in with Google keeps its genre.
  async function applyPendingRole(p) {
    let pending = null;
    try { pending = JSON.parse(localStorage.getItem(PENDING_ROLE) || 'null'); localStorage.removeItem(PENDING_ROLE); } catch { /* ignore */ }
    if (!pending || Date.now() - pending.at > 3600e3 || Date.now() - new Date(p.created_at).getTime() > 3600e3) return;
    const patch = { role: pending.role, role_custom: (pending.role_custom || '').slice(0, 40) };
    const { error } = await sb.from('profiles').update(patch).eq('id', p.id);
    if (!error) Object.assign(p, patch);
  }

  /** The name-k4x7 address for an account that still has a temporary u-… one (e.g. after Google). */
  async function saveSlug(id, base) {
    for (let i = 1; i < 10; i++) {
      const slug = randomUsername(base);
      const { data, error } = await sb.from('profiles').update({ slug }).eq('id', id).select().single();
      if (!error) return data;
      if (error.code !== '23505') fail(error);
    }
    fail(null, 'slug');
  }

  const ext = blob => (blob.type === 'image/jpeg' ? 'jpg' : blob.type.split('/')[1] || 'bin');

  return {
    mode: 'supabase',

    getSession: user,
    onAuthChange(fn) {
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        // A reset link can land anywhere if the site address changed; always finish on #new-password.
        if (event === 'PASSWORD_RECOVERY' && location.hash !== '#new-password' && location.pathname !== '/new-password') location.hash = '#new-password';
        fn(session?.user ? { id: session.user.id, email: session.user.email } : null);
      });
      return () => data.subscription.unsubscribe();
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    async usernameAvailable(u) {
      u = cleanUsername(u);
      if (usernameProblem(u)) return false;
      const { data, error } = await sb.rpc('username_available', { u });
      if (error) fail(error);
      return data === true;
    },

    async signUp({ email, password, name, role, roleCustom = '', newsletter = false }) {
      // Everyone starts at name-k4x7; Pro and Max can pick their own address later.
      let username = randomUsername(name);
      for (let i = 0; i < 5 && !(await this.usernameAvailable(username)); i++) username = randomUsername(name);
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { name: name.trim(), username, role, role_custom: role === 'other' ? roleCustom.trim().slice(0, 40) : '', newsletter: !!newsletter }, emailRedirectTo: home() + '/studio' },
      });
      if (error) fail(error, authCode(error));
      // With email confirmation on, there is no session until the link is clicked.
      if (data.session) emit();
      return { user: data.user && { id: data.user.id, email: data.user.email }, needsConfirm: !data.session };
    },

    async signIn({ email, password }) {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) fail(error, authCode(error));
      return { id: data.user.id, email: data.user.email };
    },

    /** Google or Facebook sign-in. On sign-up the chosen genre waits in localStorage until the profile exists. */
    async signInWithGoogle(opts) { return this.signInWithProvider('google', opts); },
    async signInWithProvider(provider, { role, roleCustom } = {}) {
      try {
        if (role) localStorage.setItem(PENDING_ROLE, JSON.stringify({ role, role_custom: role === 'other' ? roleCustom : '', at: Date.now() }));
        else localStorage.removeItem(PENDING_ROLE);
      } catch { /* private mode */ }
      const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: home() + '/studio', ...(provider === 'facebook' ? { scopes: 'email' } : {}) } });
      if (error) fail(error, authCode(error));
    },

    async signOut() { await sb.auth.signOut(); },

    /** Deletes the signed-in account for good: its photos and files, its page, then the login itself. */
    async deleteAccount() {
      const u = await requireUser();
      const { data: rows } = await sb.from('works').select('full_path, thumb_path').eq('creator_id', u.id);
      const { data: prof } = await sb.from('profiles').select('avatar_path').eq('id', u.id).single();
      const paths = [...(rows ?? []).flatMap(w => [w.full_path, w.thumb_path]), prof?.avatar_path].filter(Boolean);
      for (let i = 0; i < paths.length; i += 100) await sb.storage.from(BUCKET).remove(paths.slice(i, i + 100));
      const { error } = await sb.rpc('delete_my_account');
      if (error) fail(error);
      await sb.auth.signOut();
      emit();
    },

    async updatePassword(password) {
      if (password.length < 8) fail(null, 'password');
      const { error } = await sb.auth.updateUser({ password });
      if (error) fail(error, /different from the old/i.test(error.message) ? 'samePassword' : /weak|short/i.test(error.message) ? 'password' : undefined);
    },

    async resetPassword(email) {
      // The link opens a reset session on #new-password, where the new password is set.
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: home() + '/new-password' });
      if (error) fail(error, authCode(error));
    },

    async getProfile() {
      const u = await user();
      if (!u) return null;
      const { data, error } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
      if (error) fail(error);
      if (data) await applyPendingRole(data);
      if (data && data.slug?.startsWith('u-') && (data.name_en || data.name_ka)) return withUrls(await saveSlug(u.id, data.name_en || data.name_ka));
      return data && withUrls(data);
    },

    async updateProfile(patch) {
      const u = await requireUser();
      const { slug, ...rest } = patch;
      const { error } = await sb.from('profiles').update(rest).eq('id', u.id);
      if (error) fail(error);
      if (slug != null) {
        const s = cleanUsername(slug);
        if (usernameProblem(s)) fail(null, 'username');
        const { error: e2 } = await sb.from('profiles').update({ slug: s }).eq('id', u.id);
        if (e2) fail(e2, e2.code === '23505' ? 'usernameTaken' : undefined);
      }
      emit();
      return this.getProfile();
    },

    async uploadAvatar(file) {
      const u = await requireUser();
      const blob = await processAvatar(file);
      const { data: old } = await sb.from('profiles').select('avatar_path').eq('id', u.id).single();
      const path = `${u.id}/avatar-${Date.now()}.${ext(blob)}`;
      await upload(path, blob);
      const { error } = await sb.from('profiles').update({ avatar_path: path }).eq('id', u.id);
      if (error) fail(error);
      if (old?.avatar_path) await sb.storage.from(BUCKET).remove([old.avatar_path]);
      emit();
      return this.getProfile();
    },

    async submitForReview() {
      const u = await requireUser();
      const [p, works] = await Promise.all([this.getProfile(), this.listMyWorks()]);
      if (missing(p, works).length) throw new BackendError('incomplete');
      const { error } = await sb.from('profiles').update({ status: 'pending' }).eq('id', u.id);
      if (error) fail(error);
      emit();
      return this.getProfile();
    },

    async listMyWorks() {
      const u = await requireUser();
      const { data, error } = await sb.from('works').select('*').eq('creator_id', u.id).order('position');
      if (error) fail(error);
      return data.map(workWithUrls);
    },

    async addWork(file, meta = {}, onStage = () => {}) {
      const u = await requireUser();
      // Check the plan before processing and uploading; the database checks again on insert.
      const [{ data: me }, { count: have }] = await Promise.all([
        sb.from('profiles').select('plan, plan_until, albums').eq('id', u.id).single(),
        sb.from('works').select('id', { count: 'exact', head: true }).eq('creator_id', u.id),
      ]);
      if (me && (have ?? 0) >= limitsOf(me).works) fail(null, 'planLimit');
      if (me && !(me.albums ?? []).some(a => a?.id === meta.album_id)) fail(null, 'album');
      onStage('processing');
      const m = await processFile(file);
      onStage('uploading');
      const id = crypto.randomUUID();
      const dir = `${u.id}/${id}`;
      const paths = {
        full_path: `${dir}/full.${ext(m.full)}`,
        thumb_path: `${dir}/thumb.${ext(m.thumb)}`,
      };
      try {
        await upload(paths.full_path, m.full);
        await upload(paths.thumb_path, m.thumb);
        const { count } = await sb.from('works').select('id', { count: 'exact', head: true }).eq('creator_id', u.id);
        const { data, error } = await sb.from('works').insert({
          id,
          creator_id: u.id,
          kind: m.kind,
          title_ka: meta.title_ka ?? '',
          title_en: meta.title_en ?? '',
          categories: meta.categories ?? [],
          city: meta.city ?? null,
          album_id: meta.album_id ?? null,
          width: m.width,
          height: m.height,
          tone: m.tone,
          exif: m.exif ?? null,
          review: !!(await meta.review),
          position: count ?? 0,
          ...paths,
        }).select().single();
        if (error) fail(error);
        onStage('done');
        emit();
        return workWithUrls(data);
      } catch (e) {
        await sb.storage.from(BUCKET).remove(Object.values(paths).filter(Boolean));
        throw e;
      }
    },

    async updateWork(id, patch) {
      const { title_ka, title_en, categories, city, album_id } = patch;
      const clean = Object.fromEntries(Object.entries({ title_ka, title_en, categories, city, album_id }).filter(([, v]) => v !== undefined));
      const { data, error } = await sb.from('works').update(clean).eq('id', id).select().single();
      if (error) fail(error);
      emit();
      return workWithUrls(data);
    },

    async deleteWork(id) {
      const { data: w, error } = await sb.from('works').delete().eq('id', id).select().single();
      if (error) fail(error);
      await sb.storage.from(BUCKET).remove([w.full_path, w.thumb_path]);
      emit();
    },

    async reorderWorks(ids) {
      const { error } = await sb.rpc('reorder_works', { ids });
      if (error) fail(error);
      emit();
    },

    async listPublished() {
      const { data, error } = await sb.from('profiles')
        .select('*, works(*), reviews(rating, status)')
        .eq('status', 'approved')
        .order('reviewed_at', { ascending: false });
      if (error) fail(error);
      // a page its owner hid stays off the site (the database hides it from everyone else too)
      return data.filter(p => p.paused !== true).map(bundle);
    },

    async getOwnBundle() {
      const u = await user();
      if (!u) return null;
      const { data, error } = await sb.from('profiles').select('*, works(*)').eq('id', u.id).maybeSingle();
      if (error) fail(error);
      return data && bundle(data);
    },

    async track(profileId, kind) {
      await sb.rpc('track_profile', { p_id: profileId, p_kind: kind });
    },

    /** [{ day, kind, n }] for the signed-in photographer, from `from` (YYYY-MM-DD). */
    async getStats(from) {
      const u = await requireUser();
      const { data, error } = await sb.from('profile_daily').select('day, kind, n').eq('profile_id', u.id).gte('day', from);
      if (error) fail(error);
      return data;
    },

    async sendRequest(creatorId, f) {
      const { error } = await sb.rpc('send_request', {
        p_creator: creatorId, p_name: f.name, p_contact: f.contact, p_date: f.date || null, p_package: f.package || '', p_message: f.message || '',
      });
      if (error) fail(error);
    },

    async listRequests() {
      const u = await requireUser();
      const { data, error } = await sb.from('requests').select('*').eq('creator_id', u.id).order('created_at', { ascending: false });
      if (error) fail(error);
      return data;
    },

    async setRequestStatus(id, status) {
      const { error } = await sb.from('requests').update({ status }).eq('id', id);
      if (error) fail(error);
    },

    async deleteRequest(id) {
      const { error } = await sb.from('requests').delete().eq('id', id);
      if (error) fail(error);
    },

    /** Admin: profiles and reviews waiting for a look. Photographer: unread client requests. */
    async alertCount(admin) {
      if (!admin) {
        const { count, error } = await sb.from('requests').select('id', { count: 'exact', head: true }).eq('status', 'new');
        if (error) fail(error);
        return count ?? 0;
      }
      const [p, r] = await Promise.all([
        sb.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'pending').eq('is_admin', false),
        sb.from('reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      ]);
      if (p.error) fail(p.error);
      return (p.count ?? 0) + (r.count ?? 0);
    },

    /* ---------------------------------------------------------- payments */

    /** Start paying for a plan: the database sets the price, BOG shows its page. */
    async startPayment(plan, period, { save = true } = {}) {
      await requireUser();
      const { data, error } = await sb.rpc('pay_create', { p_plan: plan, p_period: period });
      if (error) fail(error);
      const r = await fetch('/api/pay/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: data.id, save }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) {
        console.error('payment', r.status, j);
        throw Object.assign(new BackendError('payment'), { detail: [r.status, j.error, j.step].filter(Boolean).join(' · ') });
      }
      return j.url;
    },

    // Studio: the owner's team and invite link; colleagues join with the link.
    async studioTeam() {
      const { data, error } = await sb.rpc('studio_team');
      if (error) fail(error);
      return data;
    },
    async studioNewCode() {
      const { data, error } = await sb.rpc('studio_new_code');
      if (error) fail(error);
      return data;
    },
    async studioInvite(code) {
      const { data, error } = await sb.rpc('studio_invite', { p_code: code });
      if (error) fail(error);
      return data ?? null;
    },
    async studioJoin(code) {
      await requireUser();
      const { error } = await sb.rpc('studio_join', { p_code: code });
      if (error) fail(error);
      emit();
    },
    /** No id: leave the team yourself. With an id: the owner takes that member off. */
    async studioRemove(memberId = null) {
      const { error } = await sb.rpc('studio_remove', { p_member: memberId });
      if (error) fail(error);
      emit();
    },

    /** Back from the bank: make sure the outcome is recorded, then read it. */
    async paymentStatus(id) {
      const bank = await fetch('/api/pay/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
        .then(r => r.json()).catch(() => ({}));
      const { data, error } = await sb.from('payments').select('id, plan, period, amount, status, plan_until').eq('id', id).maybeSingle();
      if (error) fail(error);
      if (data?.status === 'completed') emit();
      return data && { ...data, reason: bank.reason ?? null, card_saved: !!bank.card_saved };
    },

    /** The payment the plan renews from (latest one paid by hand), or null. */
    async renewal() {
      const u = await requireUser();
      const { data, error } = await sb.from('payments').select('plan, period, amount, intro, card_saved')
        .eq('profile_id', u.id).eq('status', 'completed').eq('auto', false)
        .order('paid_at', { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
      return error ? null : data;   // (an error: the renewal SQL hasn't been run yet)
    },

    async listPayments() {
      const { data, error } = await sb.from('payments').select('id, plan, period, amount, intro, status, plan_until, created_at, paid_at')
        .neq('status', 'created').order('created_at', { ascending: false }).limit(50);
      if (error) fail(error);
      return data;
    },

    /* ---------------------------------------------------------- reviews */

    async listReviews(creatorId) {
      const { data, error } = await sb.from('reviews').select('id, name, rating, body, created_at')
        .eq('creator_id', creatorId).eq('status', 'approved').order('created_at', { ascending: false }).limit(200);
      if (error) fail(error);
      return data;
    },

    async sendReview(creatorId, f) {
      const { error } = await sb.rpc('send_review', { p_creator: creatorId, p_name: f.name.trim(), p_rating: f.rating, p_body: f.body.trim() });
      if (error) fail(error);
    },

    /** Admin: reviews waiting for approval, with whom they are about. */
    async listPendingReviews() {
      const { data, error } = await sb.from('reviews').select('*, profiles(slug, name_ka, name_en)').eq('status', 'pending').order('created_at');
      if (error) fail(error);
      return data.map(({ profiles: p, ...r }) => ({ ...r, creator: p ? { slug: p.slug, name: p.name_ka || p.name_en } : null }));
    },

    async approveReview(id) {
      const { error } = await sb.from('reviews').update({ status: 'approved' }).eq('id', id);
      if (error) fail(error);
      emit();
    },

    async deleteReview(id) {
      const { error } = await sb.from('reviews').delete().eq('id', id);
      if (error) fail(error);
      emit();
    },

    async listForReview() {
      const { data, error } = await sb.from('profiles')
        .select('*, works(*)')
        .eq('is_admin', false)
        .order('submitted_at', { ascending: false, nullsFirst: false });
      if (error) fail(error);
      return data.map(bundle);
    },

    async setStatus(profileId, status, note = null) {
      const { error } = await sb.from('profiles')
        .update({ status, review_note: status === 'rejected' ? note : null })
        .eq('id', profileId);
      if (error) fail(error);
      emit();
    },

    async setPlan(profileId, patch) {
      const allowed = ['plan', 'plan_until', 'intro_offer', 'studio_lead'];
      const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k)));
      const { error } = await sb.from('profiles').update(clean).eq('id', profileId);
      if (error) fail(error);
      emit();
    },

    async maxSeatsLeft(role) {
      const { data, error } = await sb.rpc('max_seats_left', { p_role: role });
      return error ? null : data;
    },

    /** Admin: everyone who said yes to newsletters (email, name, plan, joined). */
    async newsletterList() {
      const { data, error } = await sb.rpc('admin_newsletter');
      if (error) fail(error);
      return data ?? [];
    },

    async introLeft() {
      const { data, error } = await sb.rpc('intro_offers_left');
      if (error) return null;
      return data;
    },

    /** Admin: a photo waiting for review is shown (ok) or hidden. */
    async reviewWork(workId, ok) {
      const { error } = await sb.from('works').update({ review: false, hidden: !ok }).eq('id', workId);
      if (error) fail(error);
      emit();
    },

    async setWorkHidden(workId, hidden) {
      const { error } = await sb.from('works').update({ hidden }).eq('id', workId);
      if (error) fail(error);
      emit();
    },

    /** Admin: a photographer's album list (add, rename, remove), saved as given. */
    async setAlbums(profileId, albums) {
      const { error } = await sb.from('profiles').update({ albums: cleanAlbums(albums) }).eq('id', profileId);
      if (error) fail(error);
      emit();
    },

    /** Admin: put one of a photographer's photos into one of their albums (null: no album). */
    async setWorkAlbum(workId, albumId) {
      const { error } = await sb.from('works').update({ album_id: albumId || null }).eq('id', workId);
      if (error) fail(error);
      emit();
    },

    /** Admin: a photo's genres. */
    async setWorkCategories(workId, categories) {
      const { error } = await sb.from('works').update({ categories }).eq('id', workId);
      if (error) fail(error);
      emit();
    },

    /** Admin: front-page picks — a photographer for Spotlight, a photo for Up close. */
    async setFeatured(kind, id, featured) {
      const { error } = await sb.from(kind === 'work' ? 'works' : 'profiles').update({ featured: !!featured }).eq('id', id);
      if (error) fail(error);
      emit();
    },

    async setVerified(id, verified) {
      const { error } = await sb.from('profiles').update({ verified: !!verified }).eq('id', id);
      if (error) fail(error);
      emit();
    },
  };
}
