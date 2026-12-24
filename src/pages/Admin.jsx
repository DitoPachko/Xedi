import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useRouter, profileHref } from '../lib/router';
import { useCatalog } from '../data/store';
import { cn, fmtDay, initials, money } from '../lib/util';
import { INTRO, PLANS, addTime, planOf, today } from '../lib/plans';
import SpecularButton from '../components/motion/SpecularButton';
import { Notice, Segmented, Spinner, TextArea, useErrorText } from '../components/studio/ui';
import { roleLabel } from '../lib/role';
import { Stars } from '../components/profile/Reviews';
import { VerifiedMark } from '../components/PlanBadge';
import { ALBUMS_MAX, ALBUM_TITLE_MAX, albumCatPatches, cleanAlbums, newAlbumId } from '../lib/backend/shape';
import { AlbumCatSelect } from '../components/studio/Portfolio';

const ease = [0.16, 1, 0.3, 1];
// 'active': photographers visitors can see right now (live, not hidden, with at least one shown photo)
const FILTERS = ['active', 'photos', 'pending', 'approved', 'rejected', 'draft', 'paid', 'reviews'];
// Paying photographers come first in the review queue.
const paidFirst = (a, b) => Number(planOf(b.profile).active) - Number(planOf(a.profile).active);
const KA_MONTHS = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];
// Browsers often lack Georgian month names, so spell them out ourselves.
const fmtDate = (iso, lang) => {
  const d = iso ? new Date(iso) : new Date();
  return lang === 'ka' ? `${d.getDate()} ${KA_MONTHS[d.getMonth()]}` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
};

/**
 * #admin — the curation desk. Every new creator lands here as "pending";
 * approving makes their page public, returning it sends a note they see in
 * their Studio. Individual works can be hidden without touching the rest.
 */
export default function Admin() {
  const { t, lang } = useI18n();
  const { backend, user, profile, loading, checkAlerts } = useAuth();
  const { navigate } = useRouter();
  const { reload } = useCatalog();
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [open, setOpen] = useState(null);
  const [introLeft, setIntroLeft] = useState(null);
  const [reviews, setReviews] = useState([]);

  const load = useCallback(async () => {
    if (!backend || !profile?.is_admin) return;
    try { setRows(await backend.listForReview()); } catch { setRows([]); }
    backend.introLeft?.().then(setIntroLeft).catch(() => {});
    backend.listPendingReviews?.().then(setReviews).catch(() => setReviews([]));
    checkAlerts?.();
  }, [backend, profile, checkAlerts]);
  useEffect(() => { load(); }, [load]);

  const inFilter = (r, f) => (f === 'paid' ? !!planOf(r.profile).paid
    : f === 'active' ? r.profile.status === 'approved' && !r.profile.paused && (r.works ?? []).some(w => !w.hidden && !w.review)
    : r.profile.status === f);
  // Photos the upload check flagged: off the site until published here.
  const flagged = useMemo(() => (rows ?? []).flatMap(r => (r.works ?? []).filter(w => w.review && !w.hidden).map(w => ({ ...w, owner: r.profile }))), [rows]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map(f => [f, f === 'reviews' ? reviews.length : f === 'photos' ? flagged.length : rows?.filter(r => inFilter(r, f)).length ?? 0])), [rows, reviews, flagged]);
  const visible = (rows?.filter(r => inFilter(r, filter)) ?? []).sort(
    filter === 'paid' ? (a, b) => (a.profile.plan_until ?? '').localeCompare(b.profile.plan_until ?? '') : paidFirst,
  );

  if (loading || (user && !profile)) return <div className="grid min-h-[100svh] place-items-center"><Spinner className="size-6 text-muted" /></div>;
  if (!user || !profile.is_admin) {
    return (
      <div className="container-x grid min-h-[80svh] content-center justify-items-start gap-6 pt-32">
        <p className="text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-medium tracking-[-0.03em]">{t('admin.notAdmin')}</p>
        <SpecularButton onClick={() => navigate(user ? '/studio' : '/login')}>{t(user ? 'nav.studio' : 'nav.login')}</SpecularButton>
      </div>
    );
  }

  const act = async fn => { await fn(); await load(); reload(); };

  return (
    <div className="container-x pb-24 pt-28 md:pt-32">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="meta mb-3">{t('nav.admin')}</p>
          <h1 className="text-[clamp(2.2rem,1.4rem+3vw,4.2rem)] font-medium leading-[0.98] tracking-[-0.045em]">{t('admin.sub')}</h1>
        </div>
        <button type="button" onClick={() => backend.signOut().then(() => navigate(''))} className="h-9 rounded-full px-4 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">{t('studio.logout')}</button>
      </header>

      <LayoutGroup>
        <div role="tablist" className="no-scrollbar mt-10 flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map(f => (
            <button key={f} role="tab" type="button" aria-selected={filter === f} onClick={() => { setFilter(f); setOpen(null); }}
              className={cn('relative inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] transition-colors', filter === f ? 'text-canvas' : 'border border-line bg-surface text-ink/80 hover:text-ink')}>
              {filter === f && <motion.span layoutId="admin-filter" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-ink" />}
              <span className="relative">{f === 'active' ? t('admin.active') : f === 'paid' ? t('admin.plan') : f === 'reviews' ? t('rev.title') : f === 'photos' ? t('admin.photos') : t(`st.${f}`)}</span>
              <span className={cn('relative font-mono text-[11px]', filter === f ? 'text-canvas/70' : 'text-muted')}>{counts[f]}</span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      <p className="meta mt-4 flex flex-wrap gap-x-4 gap-y-1">
        <span>{t('admin.paidFirst')}</span>
        {introLeft > 0 && <span className="text-accent">{t('admin.intro')}: {t('admin.introLeft', { n: introLeft })}</span>}
        {backend.newsletterList && <NewsletterExport backend={backend} />}
      </p>

      <div className="mt-6 grid gap-3">
        {filter === 'photos' ? (
          <PhotoQueue items={flagged} onDecide={(id, ok) => act(() => backend.reviewWork(id, ok))} />
        ) : filter === 'reviews' ? (
          <ReviewQueue items={reviews} lang={lang}
            onApprove={id => act(() => backend.approveReview(id))}
            onDelete={id => act(() => backend.deleteReview(id))} />
        ) : rows === null ? (
          <div className="grid place-items-center py-20"><Spinner className="size-6 text-muted" /></div>
        ) : visible.length === 0 ? (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-[18px] border border-dashed border-line-2 py-16 text-center text-muted">{t('admin.empty')}</motion.p>
        ) : (
          <AnimatePresence initial={false}>
            {visible.map(r => (
              <Applicant key={r.profile.id} row={r} rows={rows} introLeft={introLeft} backend={backend} onPlanSaved={() => act(async () => {})} lang={lang} open={open === r.profile.id}
                onToggle={() => setOpen(o => (o === r.profile.id ? null : r.profile.id))}
                onStatus={(status, note) => act(() => backend.setStatus(r.profile.id, status, note))}
                onHide={(workId, hidden) => act(() => backend.setWorkHidden(workId, hidden))}
                onFeature={(kind, id, on) => act(() => backend.setFeatured(kind, id, on))}
                onVerify={(id, on) => act(() => backend.setVerified(id, on))}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

/** Newsletter subscribers as a CSV file, ready to import into Resend (or any mailing tool). */
function NewsletterExport({ backend }) {
  const { t } = useI18n();
  const [n, setN] = useState(null);
  useEffect(() => { backend.newsletterList().then(r => setN(r.length)).catch(() => {}); }, [backend]);
  const download = async () => {
    const rows = await backend.newsletterList();
    const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = ['email,name,plan,joined', ...rows.map(r => [r.email, r.name, r.plan, String(r.created_at ?? '').slice(0, 10)].map(cell).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `photohub-newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <span className="inline-flex items-center gap-2">
      {n != null && <span>{t('admin.newsletterN', { n })}</span>}
      <button type="button" onClick={download} className="text-ink underline underline-offset-4 hover:no-underline">{t('admin.newsletter')}</button>
    </span>
  );
}

function Applicant({ row, rows, introLeft, backend, onPlanSaved, open, onToggle, onStatus, onHide, onFeature, onVerify, lang }) {
  const { t, L } = useI18n();
  const errorText = useErrorText();
  const { profile: p, works } = row;
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const name = L({ ka: p.name_ka || p.name_en, en: p.name_en || p.name_ka }) || '—';
  const date = fmtDate(p.submitted_at ?? p.created_at, lang);

  const run = async (key, fn) => {
    setBusy(key); setError(null);
    try { await fn(); setRejecting(false); setNote(''); } catch (e) { setError(errorText(e)); } finally { setBusy(null); }
  };

  return (
    <motion.article layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.4, ease }}
      className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-card">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-4 p-4 text-left md:p-5">
        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface-2 text-[15px] font-medium">
          {p.avatar_url ? <img src={p.avatar_url} alt="" className="size-full object-cover" /> : initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 truncate text-[16px] font-medium">{name}<PlanChip profile={p} lang={lang} /></span>
          <span className="block truncate text-[12.5px] text-muted">{roleLabel(t, p)} · {t(`city.${p.city}`)} · {t(p.submitted_at ? 'admin.submitted' : 'admin.created', { date })}</span>
        </span>
        <span className="hidden gap-1 sm:flex">
          {works.slice(0, 4).map(w => <img key={w.id} src={w.thumb_url} alt="" className="size-10 rounded-md object-cover" />)}
        </span>
        <span className="meta shrink-0">{t('album.count', { n: works.length })}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-muted" aria-hidden>
          <svg viewBox="0 0 12 12" className="size-3"><path d="M2 4.5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease }} className="overflow-hidden">
            <div className="grid gap-6 border-t border-line p-4 md:grid-cols-[minmax(0,1fr)_320px] md:p-5">
              <div className="min-w-0">
                <p className="max-w-2xl text-[15px] leading-relaxed">{L({ ka: p.bio_ka || p.bio_en, en: p.bio_en || p.bio_ka }) || '—'}</p>
                <AdminAlbums profile={p} works={works} backend={backend} onChanged={onPlanSaved} onHide={onHide} onFeature={onFeature} />
              </div>

              <aside className="grid min-w-0 content-start gap-3 text-[13.5px]">
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-xl bg-surface-2/60 p-4">
                  <dt className="text-muted">{t('contact.phone')}</dt><dd className="truncate font-mono text-[12.5px]">{p.phone || '—'}</dd>
                  <dt className="text-muted">Instagram</dt><dd className="truncate font-mono text-[12.5px]">{p.instagram ? `@${p.instagram}` : '—'}</dd>
                  <dt className="text-muted">{t('contact.email')}</dt><dd className="truncate font-mono text-[12.5px]">{p.contact_email || '—'}</dd>
                  <dt className="text-muted">{t('profile.from')}</dt><dd>{money(p.rate, lang)} ₾</dd>
                </dl>
                <button type="button" onClick={() => onFeature('profile', p.id, !p.featured)} aria-pressed={!!p.featured}
                  className={cn('flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors', p.featured ? 'border-accent/60 bg-accent/10' : 'border-line hover:border-line-2')}>
                  <span className="min-w-0"><span className="block font-medium">{t('admin.featureProfile')}</span><span className="block text-[12px] text-muted">{t('admin.featureProfileSub')}</span></span>
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', p.featured ? 'bg-accent text-on-accent' : 'bg-surface-2 text-muted')}><Star filled={!!p.featured} /></span>
                </button>
                <button type="button" onClick={() => onVerify(p.id, !p.verified)} aria-pressed={!!p.verified}
                  className={cn('flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors', p.verified ? 'border-[#2f6fdb]/50 bg-[#2f6fdb]/10' : 'border-line hover:border-line-2')}>
                  <span className="min-w-0"><span className="block font-medium">{t('admin.verify')}</span><span className="block text-[12px] text-muted">{t('admin.verifySub')}</span></span>
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', p.verified ? 'bg-surface' : 'bg-surface-2 opacity-40 grayscale')}><VerifiedMark on className="size-5" /></span>
                </button>
                <PlanControls profile={p} rows={rows} introLeft={introLeft} backend={backend} onSaved={onPlanSaved} />
                {p.review_note && <Notice><span className="meta mb-1 block">{t('studio.note')}</span>{p.review_note}</Notice>}
                {error && <Notice tone="error">{error}</Notice>}

                <AnimatePresence mode="wait" initial={false}>
                  {rejecting ? (
                    <motion.div key="r" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-3">
                      <TextArea label={t('admin.reason')} placeholder={t('admin.reasonPh')} rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} />
                      <div className="flex gap-2">
                        <SpecularButton size="sm" disabled={!note.trim() || busy} onClick={() => run('reject', () => onStatus('rejected', note.trim()))}>{busy === 'reject' ? <Spinner /> : t('admin.send')}</SpecularButton>
                        <SpecularButton size="sm" variant="ghost" onClick={() => setRejecting(false)}>{t('admin.cancel')}</SpecularButton>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div key="a" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-wrap gap-2">
                      {p.status !== 'approved' && (
                        <SpecularButton size="sm" dot disabled={!!busy || !works.length} onClick={() => run('approve', () => onStatus('approved'))}>
                          {busy === 'approve' ? <Spinner /> : t('admin.approve')}
                        </SpecularButton>
                      )}
                      <SpecularButton size="sm" variant="ghost" onClick={() => setRejecting(true)}>{t(p.status === 'approved' ? 'admin.unpublish' : 'admin.reject')}</SpecularButton>
                      {p.slug && <SpecularButton as="a" size="sm" variant="quiet" href={profileHref(p.slug)}>{t('admin.open')} →</SpecularButton>}
                    </motion.div>
                  )}
                </AnimatePresence>
              </aside>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

/** Reviews from clients, waiting to be shown or thrown away. */
/** Flagged photos: look, then publish or hide. Big enough to judge, one tap each. */
function PhotoQueue({ items, onDecide }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(null);
  if (!items.length) {
    return <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-[18px] border border-dashed border-line-2 py-16 text-center text-muted">{t('admin.photosEmpty')}</motion.p>;
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      <AnimatePresence initial={false}>
        {items.map(w => (
          <motion.li key={w.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.3, ease }}
            className="overflow-hidden rounded-[16px] border border-line bg-surface shadow-card">
            <a href={w.full_url || w.thumb_url} target="_blank" rel="noreferrer" className="block aspect-square bg-surface-2">
              <img src={w.thumb_url} alt="" className="size-full object-cover" />
            </a>
            <div className="grid gap-2 p-2.5">
              <a href={profileHref(w.owner.slug)} className="truncate text-[13px] underline-offset-4 hover:underline">{w.owner.name_ka || w.owner.name_en || w.owner.slug}</a>
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" disabled={!!busy} onClick={async () => { setBusy(w.id); try { await onDecide(w.id, true); } finally { setBusy(null); } }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-ink text-[12.5px] font-medium text-canvas">{busy === w.id ? <Spinner className="size-3.5" /> : t('admin.photoOk')}</button>
                <button type="button" disabled={!!busy} onClick={async () => { setBusy(w.id); try { await onDecide(w.id, false); } finally { setBusy(null); } }}
                  className="h-9 rounded-full border border-danger/40 text-[12.5px] text-danger hover:bg-danger/10">{t('admin.photoNo')}</button>
              </div>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function ReviewQueue({ items, lang, onApprove, onDelete }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(null);
  const run = async (id, fn) => { setBusy(id); try { await fn(id); } finally { setBusy(null); } };
  if (!items.length) {
    return <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-[18px] border border-dashed border-line-2 py-16 text-center text-muted">{t('rev.queueEmpty')}</motion.p>;
  }
  return (
    <AnimatePresence initial={false}>
      {items.map(r => (
        <motion.article key={r.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.4, ease }}
          className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex flex-wrap items-center gap-3 text-[15px]">
              <span className="font-medium">{r.name}</span><Stars value={r.rating} />
              {r.creator && <span className="text-[13px] text-muted">→ <a href={profileHref(r.creator.slug)} className="underline-offset-4 hover:underline">{r.creator.name}</a></span>}
            </p>
            <span className="meta">{fmtDay(r.created_at, lang)}</span>
          </div>
          <p className="mt-3 max-w-3xl whitespace-pre-line text-[14.5px] leading-relaxed">{r.body}</p>
          <div className="mt-4 flex gap-2">
            <SpecularButton size="sm" dot disabled={!!busy} onClick={() => run(r.id, onApprove)}>{busy === r.id ? <Spinner /> : t('rev.approve')}</SpecularButton>
            <SpecularButton size="sm" variant="ghost" disabled={!!busy} onClick={() => run(r.id, onDelete)}>{t('studio.w.delete')}</SpecularButton>
          </div>
        </motion.article>
      ))}
    </AnimatePresence>
  );
}

const Star = ({ filled }) => (
  <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
    <path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

function PlanChip({ profile, lang }) {
  const { t } = useI18n();
  const p = planOf(profile);
  if (!p.paid) return null;
  return (
    <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-normal', p.active ? (p.endingSoon ? 'bg-accent/12 text-accent' : 'bg-ink text-canvas') : 'bg-surface-2 text-muted')}>
      {t(`plan.${p.paid}`)} · {t(p.active ? 'admin.ends' : 'admin.endedOn', { date: fmtDay(p.until, lang) })}
    </span>
  );
}

/**
 * Plan desk for one photographer: plan, last day, the 10 ₾ intro month and,
 * for Studio, up to two more photographers who share the plan and its end date.
 */
function PlanControls({ profile, rows, introLeft, backend, onSaved }) {
  const { t, lang, L } = useI18n();
  const errorText = useErrorText();
  const nameOf = p => L({ ka: p.name_ka || p.name_en, en: p.name_en || p.name_ka }) || p.contact_email || '—';
  const leadRow = profile.studio_lead && profile.studio_lead !== profile.id ? rows.find(r => r.profile.id === profile.studio_lead) : null;
  const currentMembers = rows.filter(r => r.profile.studio_lead === profile.id && r.profile.id !== profile.id).map(r => r.profile.id);

  const [plan, setPlan] = useState(profile.plan ?? 'free');
  const [until, setUntil] = useState(profile.plan_until ?? '');
  const [intro, setIntro] = useState(!!profile.intro_offer);
  const [members, setMembers] = useState(currentMembers);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  const extend = months => {
    const base = until && until >= today() ? until : today();
    setUntil(addTime(base, { months, days: until && until >= today() ? 0 : -1 }));
    if (plan === 'free') setPlan('pro');
  };
  const candidates = rows.filter(r => r.profile.id !== profile.id && !members.includes(r.profile.id)
    && (!r.profile.studio_lead || r.profile.studio_lead === profile.id) && !currentMembers.includes(r.profile.id));
  const dirty = plan !== (profile.plan ?? 'free') || until !== (profile.plan_until ?? '') || intro !== !!profile.intro_offer
    || members.join() !== currentMembers.join();
  const introDisabled = plan !== INTRO.plan || (!profile.intro_offer && introLeft === 0);

  const save = async () => {
    setBusy(true); setError(null);
    try {
      const paid = plan !== 'free';
      const end = paid ? until || null : null;
      await backend.setPlan(profile.id, { plan, plan_until: end, intro_offer: plan === INTRO.plan ? intro : intro && !!profile.intro_offer, studio_lead: plan === 'studio' ? profile.id : null });
      const keep = plan === 'studio' ? members : [];
      for (const id of keep) await backend.setPlan(id, { plan: 'studio', plan_until: end, studio_lead: profile.id });
      for (const id of currentMembers.filter(id => !keep.includes(id))) await backend.setPlan(id, { plan: 'free', plan_until: null, studio_lead: null });
      setSaved(true); setTimeout(() => setSaved(false), 1800);
      onSaved();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  if (leadRow) {
    return (
      <div className="rounded-xl border border-line p-4 text-[13px] text-muted">
        <p className="meta mb-1">{t('admin.plan')}</p>
        {t('admin.memberOf', { name: nameOf(leadRow.profile) })} · {planOf(profile).until ? fmtDay(planOf(profile).until, lang) : '—'}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-4 rounded-xl border border-line p-4">
      <div className="grid min-w-0 gap-2">
        <p className="meta">{t('admin.plan')}</p>
        {/* five plans: the row scrolls sideways when the column is narrow */}
        <div className="no-scrollbar -mx-1 overflow-x-auto px-1">
          <Segmented value={plan} onChange={setPlan} layoutId={`plan-${profile.id}`} size="sm"
            options={Object.keys(PLANS).map(id => [id, t(`plan.${id}`)])} />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {plan !== 'free' && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease }} className="grid gap-4 overflow-hidden">
            <label className="grid gap-1.5">
              <span className="text-[12.5px] text-muted">{t('admin.planUntil')}</span>
              <input type="date" value={until} min={today()} onChange={e => setUntil(e.target.value)}
                className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface-2/60 px-3 font-mono text-[13px] outline-none focus:border-ink" />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => extend(1)} className="h-8 rounded-full border border-line px-3 text-[12.5px] transition-colors hover:border-ink">{t('admin.plus1m')}</button>
              <button type="button" onClick={() => extend(12)} className="h-8 rounded-full border border-line px-3 text-[12.5px] transition-colors hover:border-ink">{t('admin.plus1y')}</button>
            </div>

            {plan === INTRO.plan && (
              <label className={cn('flex items-center justify-between gap-3 text-[13px]', introDisabled && !intro && 'opacity-50')}>
                <span>{t('admin.intro')} <span className="font-mono text-[11px] text-muted">{introLeft != null && t('admin.introLeft', { n: introLeft })}</span></span>
                <input type="checkbox" checked={intro} disabled={introDisabled && !intro} onChange={e => setIntro(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
              </label>
            )}

            {plan === 'studio' && (
              <div className="grid gap-2">
                <p className="text-[12.5px] text-muted">{t('admin.membersHint')}</p>
                <ul className="grid gap-1.5">
                  <li className="rounded-lg bg-surface-2/60 px-3 py-2 text-[13px]">{nameOf(profile)}</li>
                  {members.map(id => {
                    const m = rows.find(r => r.profile.id === id)?.profile;
                    return (
                      <li key={id} className="flex items-center justify-between rounded-lg bg-surface-2/60 px-3 py-2 text-[13px]">
                        {m ? nameOf(m) : id}
                        <button type="button" onClick={() => setMembers(ms => ms.filter(x => x !== id))} aria-label="×" className="text-muted hover:text-accent">×</button>
                      </li>
                    );
                  })}
                </ul>
                {members.length < PLANS.studio.seats - 1 && candidates.length > 0 && (
                  <div className="flex gap-2">
                    <select value={pick} onChange={e => setPick(e.target.value)} className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface-2/60 px-2 text-[13px]">
                      <option value="">{t('admin.addMember')}…</option>
                      {candidates.map(r => <option key={r.profile.id} value={r.profile.id}>{nameOf(r.profile)}</option>)}
                    </select>
                    <button type="button" disabled={!pick} onClick={() => { setMembers(ms => [...ms, pick]); setPick(''); }} className="h-9 rounded-full border border-line px-3 text-[12.5px] disabled:opacity-40">+</button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {error && <Notice tone="error">{error}</Notice>}
      <SpecularButton size="sm" disabled={!dirty || busy || (plan !== 'free' && !until)} onClick={save}>
        {busy ? <Spinner /> : saved ? t('admin.planSaved') : t('admin.savePlan')}
      </SpecularButton>
    </div>
  );
}

/**
 * Admin: a photographer's albums as cover cards. Add an album; open one to rename it, set its
 * genre, delete it when empty, and see its photos on their own (hide, feature, move).
 */
function AdminAlbums({ profile: p, works, backend, onChanged, onHide, onFeature }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const albums = cleanAlbums(p.albums);
  const [name, setName] = useState('');
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async fn => {
    setBusy(true); setError(null);
    try { await fn(); await onChanged?.(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  const add = e => {
    e.preventDefault();
    const title = name.replace(/\s+/g, ' ').trim().slice(0, ALBUM_TITLE_MAX);
    if (!title) return;
    const id = newAlbumId();
    run(async () => { await backend.setAlbums(p.id, [...albums, { id, title }]); setName(''); setOpenId(id); });
  };
  const ids = new Set(albums.map(a => a.id));
  const groups = [...albums.map(a => ({ ...a, list: works.filter(w => w.album_id === a.id) })), { id: 'none', title: t('album.none'), list: works.filter(w => !ids.has(w.album_id)) }]
    .filter(g => g.id !== 'none' || g.list.length);
  const open = groups.find(g => g.id === openId);

  return (
    <div className="mt-5 grid min-w-0 gap-4">
      {error && <Notice tone="error">{error}</Notice>}
      {open ? (
        <AdminAlbum key={open.id} album={open} albums={albums} busy={busy} onBack={() => setOpenId(null)}
          onRename={title => run(() => backend.setAlbums(p.id, albums.map(a => (a.id === open.id ? { ...a, title } : a))))}
          onCat={cat => run(async () => {
            await backend.setAlbums(p.id, albums.map(a => (a.id === open.id ? { ...a, cat: cat || undefined } : a)));
            for (const x of albumCatPatches(works, open.id, cat)) await backend.setWorkCategories(x.id, x.categories);
          })}
          onDelete={() => run(async () => { await backend.setAlbums(p.id, albums.filter(a => a.id !== open.id)); setOpenId(null); })}
          onMove={(wid, aid) => run(() => backend.setWorkAlbum(wid, aid))}
          onHide={onHide} onFeature={onFeature} />
      ) : (
        <>
          <form onSubmit={add} className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line-2 p-2.5">
            <span className="meta px-1">{t('album.title')} · {albums.length}</span>
            <input value={name} onChange={e => setName(e.target.value)} maxLength={ALBUM_TITLE_MAX} placeholder={t('album.newPh')}
              className="h-9 min-w-0 flex-1 basis-40 rounded-lg border border-line bg-surface px-3 text-base outline-none focus:border-ink md:text-[13.5px]" />
            <button type="submit" disabled={busy || !name.trim() || albums.length >= ALBUMS_MAX}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] text-canvas disabled:opacity-40">
              {busy ? <Spinner className="size-3.5" /> : <span aria-hidden>+</span>}{t('admin.addAlbum')}
            </button>
          </form>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {groups.map(g => {
              const cover = g.list.find(w => w.thumb_url)?.thumb_url;
              return (
                <li key={g.id}>
                  <button type="button" onClick={() => setOpenId(g.id)} className="group grid w-full gap-1.5 text-left">
                    <span className="relative block aspect-[4/5] overflow-hidden rounded-xl border border-line bg-surface-2">
                      {cover && <img src={cover} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />}
                      <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/55 px-2 py-0.5 font-mono text-[11px] text-white">{g.list.length}</span>
                    </span>
                    <span className="truncate text-[13.5px] font-medium">{g.title}</span>
                    <span className="-mt-1 truncate text-[12px] text-muted">{g.cat ? t(`cat.${g.cat}`) : g.id === 'none' ? '' : t('album.catNone')}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/** Admin: one album open: back, name, genre, delete when empty; its photos below. */
function AdminAlbum({ album: g, albums, busy, onBack, onRename, onCat, onDelete, onMove, onHide, onFeature }) {
  const { t } = useI18n();
  const real = g.id !== 'none';
  const ids = new Set(albums.map(a => a.id));
  const rename = v => {
    const title = v.replace(/\s+/g, ' ').trim().slice(0, ALBUM_TITLE_MAX);
    if (title && title !== g.title) onRename(title);
  };
  return (
    <div className="grid min-w-0 gap-3">
      <button type="button" onClick={onBack} className="inline-flex h-9 w-fit items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[13px] shadow-card hover:border-ink/40">
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M10 3 5 8l5 5" /></svg>
        {t('album.allAlbums')}
      </button>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-2/40 p-2.5">
        {real ? (
          <input defaultValue={g.title} maxLength={ALBUM_TITLE_MAX} aria-label={t('album.rename')} onBlur={e => rename(e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
            className="h-10 min-w-0 flex-1 basis-40 rounded-xl border border-transparent bg-surface px-3 text-[15px] font-medium outline-none hover:border-line focus:border-ink" />
        ) : <span className="px-1 text-[15px] font-medium">{g.title}</span>}
        {real && <AlbumCatSelect value={g.cat} onChange={onCat} className="min-w-0 max-w-full" />}
        <span className="font-mono text-[12px] text-muted">{t('album.count', { n: g.list.length })}</span>
        {busy && <Spinner className="size-4 text-muted" />}
        {real && !g.list.length && (
          <button type="button" onClick={onDelete} className="ml-auto rounded-full px-3 py-1.5 text-[12px] text-muted hover:bg-danger/10 hover:text-danger">{t('album.delete')}</button>
        )}
      </div>
      {g.list.length ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {g.list.map(w => (
            <li key={w.id} className="group relative aspect-square overflow-hidden rounded-lg bg-surface-2">
              <img src={w.thumb_url} alt="" className={cn('size-full object-cover transition-[opacity,filter] duration-300', w.hidden && 'opacity-30 grayscale')} />
              <button type="button" onClick={() => onHide(w.id, !w.hidden)}
                className="absolute inset-x-1.5 bottom-1.5 rounded-full bg-surface/95 py-1 text-[11px] opacity-0 shadow-card transition-opacity focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                {t(w.hidden ? 'admin.show' : 'admin.hide')}
              </button>
              <button type="button" onClick={() => onFeature('work', w.id, !w.featured)} aria-pressed={!!w.featured} title={t('admin.featureWork')} aria-label={t('admin.featureWork')}
                className={cn('absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full shadow-card transition-opacity focus:opacity-100 group-hover:opacity-100',
                  w.featured ? 'bg-accent text-on-accent opacity-100' : 'bg-surface/95 text-ink opacity-0 [@media(hover:none)]:opacity-100')}>
                <Star filled={!!w.featured} />
              </button>
              {albums.length > 0 && (
                <select value={ids.has(w.album_id) ? w.album_id : ''} aria-label={t('album.label')} disabled={busy}
                  onChange={e => onMove(w.id, e.target.value || null)}
                  className="absolute left-1.5 top-1.5 h-7 max-w-[calc(100%-2.75rem)] rounded-full border-0 bg-surface/95 px-2 text-[11px] opacity-0 shadow-card outline-none transition-opacity focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                  {!ids.has(w.album_id) && <option value="">{t('album.none')}</option>}
                  {albums.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
                </select>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="text-[13px] text-muted">{t('admin.albumEmpty')}</p>}
    </div>
  );
}
