import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { CITIES } from '../../data/catalog';
import { ROLES, ROLE_CUSTOM_MAX, cleanRoleCustom } from '../../lib/role';
import { MIN_WORKS, THIS_YEAR, cleanAlbums, cleanInstagram, newAlbumId, normalizePhone, validPhone } from '../../lib/backend/shape';
import { cleanUsername, usernameProblem } from '../../lib/username';
import { sortByTaken } from '../../lib/backend/exif';
import { hasCustomLink, limitsOf } from '../../lib/plans';
import { cn, initials } from '../../lib/util';
import { CheckIcon } from '../Icons';
import UsernameField, { useUsernameStatus } from './UsernameField';
import { Input, Select, Spinner, TextArea, useErrorText } from './ui';

const ease = [0.16, 1, 0.3, 1];
const STEPS = ['username', 'name', 'avatar', 'about', 'contacts', 'photos'];
// Picking the address is a Pro-and-up step; the rest start at name-k4x7.
const stepsFor = profile => (hasCustomLink(profile) ? STEPS : STEPS.filter(s => s !== 'username'));
const KEY = id => `photohub:onboarded:${id}`;

/**
 * First steps after signing up (email or Google). Shown once, for a fresh account,
 * until it's finished or skipped; every step can be skipped and done later in Studio.
 */
export function shouldOnboard(user, profile, works) {
  if (!user || !profile || profile.is_admin) return false;
  try { if (localStorage.getItem(KEY(user.id))) return false; } catch { /* private mode: still show */ }
  const fresh = profile.status === 'draft' && !profile.avatar_path && !works.length && !profile.bio_ka && !profile.bio_en;
  return fresh;
}
export const markOnboarded = user => { try { localStorage.setItem(KEY(user.id), '1'); } catch { /* ignore */ } };
export const resetOnboarded = user => { try { localStorage.removeItem(KEY(user.id)); } catch { /* ignore */ } };

export default function Onboarding({ backend, user, profile, works, setWorks, onSaved, onClose }) {
  const { t } = useI18n();
  const steps = stepsFor(profile);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const finished = step >= steps.length;

  const go = to => { setDir(to > step ? 1 : -1); setStep(to); };
  const next = () => go(step + 1);
  const close = () => { markOnboarded(user); onClose(); };

  return (
    <div className="container-x grid min-h-[calc(100svh-7rem)] grid-cols-[minmax(0,600px)] content-start justify-center pb-16 pt-28 md:pt-32">
      <div className="w-full max-w-[600px]">
        {/* progress + skip all */}
        <div className="mb-8 flex items-center gap-4">
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {steps.map((s, i) => (
              <span key={s} className="relative h-1 flex-1 overflow-hidden rounded-full bg-line">
                <motion.span className="absolute inset-y-0 left-0 rounded-full bg-ink" initial={false}
                  animate={{ width: i < step || finished ? '100%' : i === step ? '45%' : '0%' }} transition={{ duration: 0.5, ease }} />
              </span>
            ))}
          </div>
          {!finished && (
            <button type="button" onClick={close} className="shrink-0 rounded-full px-3 py-1.5 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">
              {t('onb.later')}
            </button>
          )}
        </div>
        {!finished && <p className="meta mb-3">{t('onb.step', { n: step + 1, total: steps.length })}</p>}

        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={finished ? 'done' : steps[step]}
            custom={dir}
            variants={{ enter: d => ({ opacity: 0, x: 40 * d }), show: { opacity: 1, x: 0 }, leave: d => ({ opacity: 0, x: -40 * d }) }}
            initial="enter" animate="show" exit="leave"
            transition={{ duration: 0.4, ease }}
          >
            {finished ? <Finish profile={profile} works={works} onClose={close} />
              : steps[step] === 'username' ? <UsernameStep backend={backend} profile={profile} onSaved={onSaved} onNext={next} />
              : steps[step] === 'name' ? <NameStep backend={backend} profile={profile} onSaved={onSaved} onNext={next} onBack={step > 0 ? () => go(step - 1) : undefined} />
              : steps[step] === 'avatar' ? <AvatarStep backend={backend} profile={profile} onSaved={onSaved} onNext={next} onBack={step > 0 ? () => go(step - 1) : undefined} />
              : steps[step] === 'about' ? <AboutStep backend={backend} profile={profile} onSaved={onSaved} onNext={next} onBack={step > 0 ? () => go(step - 1) : undefined} />
              : steps[step] === 'contacts' ? <ContactsStep backend={backend} profile={profile} onSaved={onSaved} onNext={next} onBack={step > 0 ? () => go(step - 1) : undefined} />
              : <PhotosStep backend={backend} profile={profile} works={works} setWorks={setWorks} onSaved={onSaved} onNext={next} onBack={step > 0 ? () => go(step - 1) : undefined} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Title, one line of help, the fields, then Back · Skip · Continue. */
function Step({ title, sub, children, onBack, onSkip, onNext, nextLabel, busy, canNext = true, error }) {
  const { t } = useI18n();
  return (
    <form onSubmit={e => { e.preventDefault(); if (canNext && !busy) onNext(); }} className="grid gap-7">
      <div>
        <h1 className="text-[clamp(1.7rem,1.3rem+1.6vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.035em] [text-wrap:balance]">{title}</h1>
        {sub && <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-muted">{sub}</p>}
      </div>
      <div className="grid gap-5">{children}</div>
      {error && <p className="text-[13.5px] text-danger" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-6">
        {onBack && (
          <button type="button" onClick={onBack} className="h-11 rounded-full px-4 text-[14px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">← {t('onb.back')}</button>
        )}
        <span className="flex-1" />
        <button type="button" onClick={onSkip} className="h-11 rounded-full px-4 text-[14px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">{t('onb.skip')}</button>
        <motion.button type="submit" whileTap={{ scale: 0.97 }} disabled={!canNext || busy}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-medium text-canvas shadow-btn transition-opacity disabled:opacity-40">
          {busy && <Spinner className="size-3.5" />}{nextLabel ?? t('onb.next')} <span aria-hidden>→</span>
        </motion.button>
      </div>
    </form>
  );
}

/** Saves a patch (only what changed), then moves on. */
function useSave(backend, onSaved, onNext) {
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async patch => {
    if (!patch || !Object.keys(patch).length) { onNext(false); return; }
    setBusy(true); setError(null);
    try { await onSaved(await backend.updateProfile(patch)); onNext(true); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  return { busy, error, setError, run };
}
const changed = (profile, d) => Object.fromEntries(Object.entries(d).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(profile[k] ?? '')));

function UsernameStep({ backend, profile, onSaved, onNext }) {
  const { t } = useI18n();
  const [slug, setSlug] = useState(profile.slug ?? '');
  const s = useSave(backend, onSaved, onNext);
  const status = useUsernameStatus(backend, slug, profile.slug);
  const u = cleanUsername(slug);
  const ok = !!u && !usernameProblem(u) && status !== 'taken' && status !== 'checking';
  return (
    <Step title={t('onb.username.title')} sub={t('onb.username.sub')} busy={s.busy} error={s.error} canNext={ok || u === profile.slug}
      onSkip={() => onNext(false)} onNext={() => s.run(u !== profile.slug ? { slug: u } : null)}>
      <UsernameField backend={backend} value={slug} current={profile.slug} onChange={setSlug} />
      <p className="-mt-2 text-[13px] text-muted">{t('onb.username.hint')}</p>
    </Step>
  );
}

function NameStep({ backend, profile, onSaved, onNext, onBack }) {
  const { t } = useI18n();
  const [d, setD] = useState({ name_ka: profile.name_ka ?? '', name_en: profile.name_en ?? '', role: profile.role || 'wedding', role_custom: profile.role_custom ?? '', city: profile.city || 'tbilisi' });
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const s = useSave(backend, onSaved, onNext);
  const badCustom = d.role === 'other' && !cleanRoleCustom(d.role_custom);
  return (
    <Step title={t('onb.name.title')} sub={t('onb.name.sub')} busy={s.busy} error={s.error} canNext={!badCustom} onBack={onBack}
      onSkip={() => onNext(false)}
      onNext={() => s.run(changed(profile, { ...d, name_ka: d.name_ka.trim(), name_en: d.name_en.trim(), role_custom: d.role === 'other' ? cleanRoleCustom(d.role_custom) : '' }))}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label={t('studio.f.nameKa')} value={d.name_ka} onChange={e => set('name_ka', e.target.value)} lang="ka" maxLength={80} autoFocus />
        <Input label={t('studio.f.nameEn')} value={d.name_en} onChange={e => set('name_en', e.target.value)} lang="en" maxLength={80} hint={t('onb.name.enHint')} />
        <div className="grid gap-3">
          <Select label={t('studio.f.role')} value={d.role} onChange={e => set('role', e.target.value)} options={ROLES.map(r => [r, t(r === 'other' ? 'auth.roleOther' : `role.${r}`)])} />
          {d.role === 'other' && (
            <Input aria-label={t('auth.roleCustom')} placeholder={t('auth.roleCustomPh')} maxLength={ROLE_CUSTOM_MAX} value={d.role_custom} onChange={e => set('role_custom', e.target.value)} error={badCustom ? t('err.roleCustom') : null} />
          )}
        </div>
        <Select label={t('studio.f.city')} value={d.city} onChange={e => set('city', e.target.value)} options={CITIES.map(c => [c, t(`city.${c}`)])} />
      </div>
    </Step>
  );
}

function AvatarStep({ backend, profile, onSaved, onNext, onBack }) {
  const { t, L } = useI18n();
  const errorText = useErrorText();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [uploaded, setUploaded] = useState(false);
  const name = L({ ka: profile.name_ka || profile.name_en, en: profile.name_en || profile.name_ka }) || '?';
  const onFile = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true); setError(null);
    try { await onSaved(await backend.uploadAvatar(file)); setUploaded(true); } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  };
  return (
    <Step title={t('onb.avatar.title')} sub={t('onb.avatar.sub')} error={error} onBack={onBack} canNext={!busy}
      onSkip={() => onNext(false)} onNext={() => onNext(uploaded)} nextLabel={profile.avatar_url ? t('onb.next') : t('onb.noAvatar')}>
      <div className="flex flex-wrap items-center gap-6">
        <motion.button type="button" onClick={() => input.current?.click()} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          className="group relative grid size-32 shrink-0 place-items-center overflow-hidden rounded-full border border-dashed border-line-2 bg-surface text-[34px] font-medium tracking-[-0.03em] shadow-card transition-colors hover:border-ink">
          <AnimatePresence mode="wait" initial={false}>
            {profile.avatar_url
              ? <motion.img key={profile.avatar_url} src={profile.avatar_url} alt="" initial={{ opacity: 0, scale: 1.15 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease }} className="size-full object-cover" />
              : <motion.span key="ini" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-muted">{initials(name)}</motion.span>}
          </AnimatePresence>
          <span className="absolute inset-x-0 bottom-0 bg-ink/70 py-1.5 text-[11.5px] text-canvas opacity-0 transition-opacity group-hover:opacity-100">{t(profile.avatar_url ? 'studio.f.change' : 'studio.f.upload')}</span>
          {busy && <span className="absolute inset-0 grid place-items-center bg-surface/70"><Spinner className="size-5" /></span>}
        </motion.button>
        <div className="grid min-w-0 flex-1 gap-3">
          <p className="text-[14px] leading-relaxed text-muted">{t('onb.avatar.hint')}</p>
          <button type="button" onClick={() => input.current?.click()} disabled={busy}
            className="h-11 justify-self-start rounded-full border border-line bg-surface px-5 text-[14px] font-medium shadow-card transition-colors hover:border-ink">
            {t(profile.avatar_url ? 'studio.f.change' : 'onb.avatar.choose')}
          </button>
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
      </div>
    </Step>
  );
}

function AboutStep({ backend, profile, onSaved, onNext, onBack }) {
  const { t } = useI18n();
  const [d, setD] = useState({ bio_ka: profile.bio_ka ?? '', since: profile.since ? String(profile.since) : '' });
  const s = useSave(backend, onSaved, onNext);
  const years = d.since ? Math.max(0, THIS_YEAR - Number(d.since)) : null;
  return (
    <Step title={t('onb.about.title')} sub={t('onb.about.sub')} busy={s.busy} error={s.error} onBack={onBack}
      onSkip={() => onNext(false)}
      onNext={() => {
        const patch = {};
        if (d.bio_ka.trim() !== (profile.bio_ka ?? '')) patch.bio_ka = d.bio_ka.trim();
        const since = d.since.length === 4 ? Number(d.since) : null;
        if (since && since !== profile.since) patch.since = since;
        s.run(patch);
      }}>
      <div className="relative">
        <TextArea label={t('studio.f.bioKa')} value={d.bio_ka} lang="ka" rows={5} maxLength={600} autoFocus placeholder={t('onb.about.ph')} onChange={e => setD(x => ({ ...x, bio_ka: e.target.value }))} />
        <span className="pointer-events-none absolute right-3 top-0 font-mono text-[11px] text-muted">{d.bio_ka.length}/600</span>
      </div>
      <Input label={t('studio.f.since')} inputMode="numeric" maxLength={4} className="max-w-[220px]" value={d.since}
        onChange={e => setD(x => ({ ...x, since: e.target.value.replace(/[^\d]/g, '') }))} hint={years != null && d.since.length === 4 ? t('profile.yearsN', { n: years }) : null} />
    </Step>
  );
}

function ContactsStep({ backend, profile, onSaved, onNext, onBack }) {
  const { t } = useI18n();
  const [d, setD] = useState({ phone: profile.phone ?? '', instagram: profile.instagram ?? '' });
  const s = useSave(backend, onSaved, onNext);
  const bad = d.phone && !validPhone(d.phone);
  return (
    <Step title={t('onb.contacts.title')} sub={t('onb.contacts.sub')} busy={s.busy} error={s.error} onBack={onBack} canNext={!bad}
      onSkip={() => onNext(false)}
      onNext={() => s.run(changed(profile, { phone: normalizePhone(d.phone), instagram: cleanInstagram(d.instagram) }))}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label={t('studio.f.phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="+995 5XX XX XX XX" value={d.phone} autoFocus
          onChange={e => setD(x => ({ ...x, phone: e.target.value }))} error={bad ? t('err.phone') : null} hint={t('studio.f.phoneHint')} />
        <Input label={t('studio.f.instagram')} placeholder="@username" value={d.instagram} autoCapitalize="none" onChange={e => setD(x => ({ ...x, instagram: e.target.value }))} />
      </div>
    </Step>
  );
}

/** First album and its first photos: the same uploader rules as Studio, in a few lines. */
function PhotosStep({ backend, profile, works, setWorks, onSaved, onNext, onBack }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const input = useRef(null);
  const albums = cleanAlbums(profile.albums);
  const [title, setTitle] = useState(albums[0]?.title ?? t('onb.photos.albumDefault'));
  const [items, setItems] = useState([]);               // { key, preview, state, error }
  const [error, setError] = useState(null);
  const busy = items.some(i => i.state === 'up');
  const room = Math.max(0, limitsOf(profile).works - works.length);

  const pick = async files => {
    const list = (await sortByTaken(files)).slice(0, room);
    if (!list.length) return;
    setError(null);
    let album = albums[0];
    try {
      if (!album) {
        album = { id: newAlbumId(), title: title.replace(/\s+/g, ' ').trim().slice(0, 60) || t('onb.photos.albumDefault') };
        await onSaved(await backend.updateProfile({ albums: [album] }));
      } else if (title.trim() && title.trim() !== album.title) {
        album = { ...album, title: title.trim().slice(0, 60) };
        await onSaved(await backend.updateProfile({ albums: [album, ...albums.slice(1)] }));
      }
    } catch (e) { setError(errorText(e)); return; }
    const batch = list.map(f => ({ key: `${f.name}-${Math.random().toString(36).slice(2, 7)}`, file: f, preview: URL.createObjectURL(f), state: 'up' }));
    setItems(x => [...x, ...batch.map(({ file, ...b }) => b)]);
    for (const b of batch) {
      try {
        const w = await backend.addWork(b.file, { album_id: album.id });
        setWorks(ws => [...ws, w]);
        setItems(x => x.map(i => (i.key === b.key ? { ...i, state: 'ok' } : i)));
      } catch (e) {
        setItems(x => x.map(i => (i.key === b.key ? { ...i, state: 'err', error: errorText(e) } : i)));
      }
    }
  };
  const okCount = items.filter(i => i.state === 'ok').length;

  return (
    <Step title={t('onb.photos.title')} sub={t('onb.photos.sub')} error={error} onBack={onBack} canNext={!busy}
      onSkip={() => onNext(false)} onNext={() => onNext(okCount > 0)} nextLabel={okCount ? t('onb.next') : t('onb.photos.noPhotos')}>
      <Input label={t('onb.photos.album')} value={title} maxLength={60} onChange={e => setTitle(e.target.value)} hint={t('onb.photos.albumHint')} />
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { pick([...e.target.files]); e.target.value = ''; }} />
      <button type="button" onClick={() => input.current?.click()} disabled={busy || !room}
        className="grid place-items-center gap-2 rounded-[18px] border border-dashed border-line-2 bg-surface px-6 py-10 text-center transition-colors hover:border-ink/50 disabled:opacity-50">
        <span className="grid size-12 place-items-center rounded-full border border-line bg-surface-2">
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden><path d="M12 16V4m0 0l-4.5 4.5M12 4l4.5 4.5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <span className="text-[15px] font-medium">{t('onb.photos.choose')}</span>
        <span className="text-[12.5px] text-muted">{t('onb.photos.chooseSub')}</span>
      </button>
      {items.length > 0 && (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          <AnimatePresence initial={false}>
            {items.map(i => (
              <motion.li key={i.key} layout initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease }}
                title={i.error} className="relative aspect-square overflow-hidden rounded-xl bg-surface-2">
                <img src={i.preview} alt="" className={cn('size-full object-cover transition-opacity', i.state === 'up' && 'opacity-50', i.state === 'err' && 'opacity-30 grayscale')} />
                <span className="absolute right-1.5 top-1.5">
                  {i.state === 'up' ? <span className="grid size-5 place-items-center rounded-full bg-surface/90"><Spinner className="size-3" /></span>
                    : i.state === 'ok' ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="grid size-5 place-items-center rounded-full bg-ink text-canvas"><CheckIcon className="size-2.5" /></motion.span>
                    : <span className="grid size-5 place-items-center rounded-full bg-accent font-mono text-[11px] text-on-accent">!</span>}
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {okCount > 0 && <p className="text-[13px] text-muted">{t('onb.photos.count', { n: okCount })}</p>}
    </Step>
  );
}

/** What got done, what's left, and the way into Studio. */
function Finish({ profile, works, onClose }) {
  const { t } = useI18n();
  const need = {
    username: !profile.slug,
    name: !profile.name_ka && !profile.name_en,
    avatar: !profile.avatar_path,
    about: !profile.bio_ka && !profile.bio_en,
    contacts: !profile.phone && !profile.instagram,
    photos: works.filter(w => !w.hidden).length < MIN_WORKS,
  };
  const left = stepsFor(profile).filter(s => need[s]);
  return (
    <div className="grid justify-items-start gap-7">
      <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}
        className="grid size-16 place-items-center rounded-full bg-ink text-canvas shadow-lift">
        <svg viewBox="0 0 24 24" className="size-7" aria-hidden>
          <motion.path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.25, ease: 'easeOut' }} />
        </svg>
      </motion.span>
      <div>
        <h1 className="text-[clamp(1.7rem,1.3rem+1.6vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.035em]">{t(left.length ? 'onb.done.title' : 'onb.done.titleAll')}</h1>
        <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-muted">{t(left.length ? 'onb.done.sub' : 'onb.done.subAll')}</p>
      </div>
      {left.length > 0 && (
        <ul className="grid w-full gap-2">
          {left.map(s => (
            <li key={s} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-[14px]">
              <span className="size-1.5 rounded-full bg-accent" />{t(`onb.left.${s}`)}
            </li>
          ))}
        </ul>
      )}
      <motion.button type="button" onClick={onClose} whileTap={{ scale: 0.97 }}
        className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-7 text-[15px] font-medium text-canvas shadow-btn">
        {t('onb.done.go')} <span aria-hidden>→</span>
      </motion.button>
    </div>
  );
}
