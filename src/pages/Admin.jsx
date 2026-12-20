import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useRouter, profileHref } from '../lib/router';
import { useCatalog } from '../data/store';
import { cn, initials, money } from '../lib/util';
import SpecularButton from '../components/motion/SpecularButton';
import { PlayIcon } from '../components/Icons';
import { Notice, Spinner, TextArea, useErrorText } from '../components/studio/ui';

const ease = [0.16, 1, 0.3, 1];
const FILTERS = ['pending', 'approved', 'rejected', 'draft'];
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
  const { backend, user, profile, loading } = useAuth();
  const { navigate } = useRouter();
  const { reload } = useCatalog();
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    if (!backend || !profile?.is_admin) return;
    try { setRows(await backend.listForReview()); } catch { setRows([]); }
  }, [backend, profile]);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map(f => [f, rows?.filter(r => r.profile.status === f).length ?? 0])), [rows]);
  const visible = rows?.filter(r => r.profile.status === filter) ?? [];

  if (loading || (user && !profile)) return <div className="grid min-h-[100svh] place-items-center"><Spinner className="size-6 text-muted" /></div>;
  if (!user || !profile.is_admin) {
    return (
      <div className="container-x grid min-h-[80svh] content-center justify-items-start gap-6 pt-32">
        <p className="text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-medium tracking-[-0.03em]">{t('admin.notAdmin')}</p>
        <SpecularButton onClick={() => navigate(user ? '#studio' : '#login')}>{t(user ? 'nav.studio' : 'nav.login')}</SpecularButton>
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
              <span className="relative">{t(`st.${f}`)}</span>
              <span className={cn('relative font-mono text-[11px]', filter === f ? 'text-canvas/70' : 'text-muted')}>{counts[f]}</span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      <div className="mt-6 grid gap-3">
        {rows === null ? (
          <div className="grid place-items-center py-20"><Spinner className="size-6 text-muted" /></div>
        ) : visible.length === 0 ? (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-[18px] border border-dashed border-line-2 py-16 text-center text-muted">{t('admin.empty')}</motion.p>
        ) : (
          <AnimatePresence initial={false}>
            {visible.map(r => (
              <Applicant key={r.profile.id} row={r} lang={lang} open={open === r.profile.id}
                onToggle={() => setOpen(o => (o === r.profile.id ? null : r.profile.id))}
                onStatus={(status, note) => act(() => backend.setStatus(r.profile.id, status, note))}
                onHide={(workId, hidden) => act(() => backend.setWorkHidden(workId, hidden))}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function Applicant({ row, open, onToggle, onStatus, onHide, lang }) {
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
          <span className="block truncate text-[16px] font-medium">{name}</span>
          <span className="block truncate text-[12.5px] text-muted">{t(`role.${p.role}`)} · {t(`city.${p.city}`)} · {t(p.submitted_at ? 'admin.submitted' : 'admin.created', { date })}</span>
        </span>
        <span className="hidden gap-1 sm:flex">
          {works.slice(0, 4).map(w => <img key={w.id} src={w.thumb_url} alt="" className="size-10 rounded-md object-cover" />)}
        </span>
        <span className="meta shrink-0">{t('creators.works', { n: works.length })}</span>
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
                <ul className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                  {works.map(w => (
                    <li key={w.id} className="group relative aspect-square overflow-hidden rounded-lg bg-surface-2">
                      <img src={w.thumb_url} alt="" className={cn('size-full object-cover transition-[opacity,filter] duration-300', w.hidden && 'opacity-30 grayscale')} />
                      {w.kind === 'video' && <PlayIcon className="absolute bottom-1.5 left-1.5 size-3 text-white drop-shadow" />}
                      <button type="button" onClick={() => onHide(w.id, !w.hidden)}
                        className="absolute inset-x-1.5 bottom-1.5 rounded-full bg-surface/95 py-1 text-[11px] opacity-0 shadow-card transition-opacity focus:opacity-100 group-hover:opacity-100">
                        {t(w.hidden ? 'admin.show' : 'admin.hide')}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <aside className="grid content-start gap-3 text-[13.5px]">
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-surface-2/60 p-4">
                  <dt className="text-muted">{t('contact.phone')}</dt><dd className="truncate font-mono text-[12.5px]">{p.phone || '—'}</dd>
                  <dt className="text-muted">Instagram</dt><dd className="truncate font-mono text-[12.5px]">{p.instagram ? `@${p.instagram}` : '—'}</dd>
                  <dt className="text-muted">{t('contact.email')}</dt><dd className="truncate font-mono text-[12.5px]">{p.contact_email || '—'}</dd>
                  <dt className="text-muted">{t('profile.from')}</dt><dd>{money(p.rate, lang)} ₾</dd>
                </dl>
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
