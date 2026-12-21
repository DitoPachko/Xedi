import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useRouter, profileHref } from '../lib/router';
import { useCatalog } from '../data/store';
import { MIN_WORKS, completeness, missing } from '../lib/backend/shape';
import { cn, initials } from '../lib/util';
import SpecularButton from '../components/motion/SpecularButton';
import { Card, Notice, Spinner, useErrorText } from '../components/studio/ui';
import ProfileForm from '../components/studio/ProfileForm';
import Portfolio from '../components/studio/Portfolio';
import PackagesForm from '../components/studio/PackagesForm';

const ease = [0.16, 1, 0.3, 1];
const TABS = ['overview', 'profile', 'portfolio', 'packages'];

/** #studio — where a creator builds their page and sends it for review. */
export default function Studio() {
  const { t } = useI18n();
  const { backend, user, profile, setProfile, loading } = useAuth();
  const { navigate } = useRouter();
  const { reload } = useCatalog();
  const [tab, setTab] = useState('overview');
  const [works, setWorks] = useState(null);

  const loadWorks = useCallback(async () => {
    if (!backend || !user) return;
    try { setWorks(await backend.listMyWorks()); } catch { setWorks([]); }
  }, [backend, user]);
  useEffect(() => { loadWorks(); }, [loadWorks]);

  useEffect(() => { if (profile?.is_admin) navigate('#admin'); }, [profile, navigate]);

  if (loading || (user && (!profile || !works))) {
    return <div className="grid min-h-[100svh] place-items-center"><Spinner className="size-6 text-muted" /></div>;
  }
  if (!user) {
    return (
      <div className="container-x grid min-h-[80svh] content-center justify-items-start gap-6 pt-32">
        <p className="text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-medium tracking-[-0.03em]">{t('studio.needLogin')}</p>
        <SpecularButton onClick={() => navigate('#login')}>{t('nav.login')}</SpecularButton>
      </div>
    );
  }

  const onSaved = p => { if (p) setProfile(p); reload(); };
  const name = profile.name_ka || profile.name_en || user.email;
  const todo = missing(profile, works);

  return (
    <div className="pb-16 pt-28 md:pt-32">
      <header className="container-x flex flex-wrap items-end justify-between gap-6">
        <div className="flex min-w-0 items-center gap-5">
          <motion.span
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface text-[20px] font-medium shadow-lift md:size-20"
          >
            {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="size-full object-cover" /> : initials(name)}
          </motion.span>
          <div className="min-w-0">
            <p className="meta mb-2 flex items-center gap-2"><StatusDot status={profile.status} />{t('nav.studio')} · {t(`st.${profile.status}`)}</p>
            <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="truncate pb-[0.14em] text-[clamp(1.9rem,1.3rem+2.2vw,3.4rem)] font-medium leading-[1.02] tracking-[-0.04em]">
              {t('studio.hello', { name: name.split(' ')[0] })}
            </motion.h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {profile.slug && (
            <SpecularButton as="a" href={profileHref(profile.slug)} variant="ghost" size="sm">
              {t(profile.status === 'approved' ? 'studio.viewPage' : 'studio.preview')} →
            </SpecularButton>
          )}
          <button type="button" onClick={() => backend.signOut().then(() => navigate(''))} className="h-9 rounded-full px-4 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">
            {t('studio.logout')}
          </button>
        </div>
      </header>

      <nav className="sticky top-[76px] z-30 mt-10 border-b border-line bg-canvas/85 backdrop-blur-md" aria-label={t('nav.studio')}>
        <div role="tablist" className="container-x no-scrollbar flex gap-1 overflow-x-auto">
          {TABS.map(k => (
            <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn('relative shrink-0 px-3 py-4 text-[14px] transition-colors md:px-4', tab === k ? 'text-ink' : 'text-muted hover:text-ink')}>
              {t(`studio.tab.${k}`)}
              {k === 'portfolio' && <span className="ml-1.5 font-mono text-[11px] text-muted">{works.length}</span>}
              {tab === k && <motion.span layoutId="studio-tab" transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-accent" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="container-x mt-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease }}>
            {tab === 'overview' && <Overview backend={backend} profile={profile} works={works} todo={todo} onSaved={onSaved} go={setTab} />}
            {tab === 'profile' && <ProfileForm backend={backend} profile={profile} onSaved={onSaved} />}
            {tab === 'portfolio' && <Portfolio backend={backend} profile={profile} works={works} setWorks={setWorks} onChanged={() => { reload(); backend.getProfile().then(setProfile); }} />}
            {tab === 'packages' && <PackagesForm backend={backend} profile={profile} onSaved={onSaved} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function StatusDot({ status }) {
  const color = { draft: 'bg-muted/60', pending: 'bg-[#d9a441]', approved: 'bg-available', rejected: 'bg-accent' }[status];
  return <span className={cn('inline-block size-2 rounded-full', color)} aria-hidden />;
}

function Overview({ backend, profile, works, todo, onSaved, go }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const s = profile.status;
  const canSubmit = (s === 'draft' || s === 'rejected') && !todo.length;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try { onSaved(await backend.submitForReview()); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  const stats = [
    [profile.views, 'studio.stat.views'],
    [profile.phone_reveals, 'studio.stat.phone'],
    [works.filter(w => !w.hidden).length, 'studio.stat.works'],
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card className="relative overflow-hidden">
        <div aria-hidden className={cn('absolute -right-24 -top-24 size-72 rounded-full opacity-60 blur-3xl', { draft: 'bg-surface-2', pending: 'bg-[#d9a441]/25', approved: 'bg-available/20', rejected: 'bg-accent/15' }[s])} />
        <div className="relative">
          <p className="meta flex items-center gap-2"><StatusDot status={s} />{t(`st.${s}`)}</p>
          <h2 className="mt-4 text-[clamp(1.5rem,1.2rem+1.2vw,2.2rem)] font-medium leading-[1.08] tracking-[-0.03em]">{t(`studio.st.${s}.title`)}</h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted">{t(`studio.st.${s}.body`)}</p>
          {s === 'rejected' && profile.review_note && (
            <Notice className="mt-5 max-w-lg"><span className="meta mb-1 block">{t('studio.note')}</span>{profile.review_note}</Notice>
          )}
          {error && <Notice tone="error" className="mt-5 max-w-lg">{error}</Notice>}
          {(s === 'draft' || s === 'rejected') && (
            <SpecularButton className="mt-7" size="lg" dot disabled={!canSubmit || busy} onClick={submit} aria-disabled={!canSubmit}>
              {busy ? <Spinner /> : t(s === 'rejected' ? 'studio.resubmit' : 'studio.submit')}
            </SpecularButton>
          )}
        </div>
      </Card>

      <Completeness profile={profile} works={works} go={go} />

      <Card className="lg:col-span-2">
        <dl className="grid grid-cols-3 gap-4">
          {stats.map(([n, key]) => (
            <div key={key}>
              <dt className="meta">{t(key)}</dt>
              <dd className="mt-2 text-[clamp(1.8rem,1.3rem+2vw,3rem)] font-medium leading-none tracking-[-0.04em]">{n}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 border-t border-line pt-4 text-[12.5px] text-muted">{t('studio.stat.note')}</p>
      </Card>
    </div>
  );
}

/** Profile strength: an animated ring with the percentage and what's left. */
function Completeness({ profile, works, go }) {
  const { t } = useI18n();
  const { percent, items } = completeness(profile, works);
  const left = items.filter(i => !i.done).sort((a, b) => Number(b.required) - Number(a.required) || b.weight - a.weight);
  const value = useMotionValue(0);
  const shown = useTransform(value, v => Math.round(v));
  const dash = useTransform(value, v => `${(v / 100) * 289} 289`);
  const [label, setLabel] = useState(0);
  useEffect(() => shown.on('change', setLabel), [shown]);
  useEffect(() => { const c = animate(value, percent, { duration: 1.4, ease }); return () => c.stop(); }, [percent, value]);
  const tone = percent >= 100 ? 'text-available' : percent >= 60 ? 'text-ink' : 'text-accent';

  return (
    <Card className="relative overflow-hidden">
      <div className="flex items-center gap-5">
        <div className="relative size-[112px] shrink-0">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="6" className="text-surface-2" />
            <motion.circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" className={cn('transition-colors duration-700', tone)} style={{ strokeDasharray: dash }} />
          </svg>
          <span className="absolute inset-0 grid place-items-center">
            <span className="font-mono text-[26px] font-medium leading-none tracking-[-0.04em]">{label}<span className="text-[13px] text-muted">%</span></span>
          </span>
        </div>
        <div className="min-w-0">
          <h2 className="meta">{t('studio.pct.title')}</h2>
          <p className="mt-2 text-[17px] font-medium leading-snug tracking-[-0.01em]">
            {percent >= 100 ? t('studio.pct.done') : percent >= 60 ? t('studio.pct.good') : t('studio.pct.start')}
          </p>
        </div>
      </div>

      <div className="mt-6 flex h-1.5 gap-1" aria-hidden>
        {items.map((i, k) => (
          <span key={i.key} className="relative flex-1 overflow-hidden rounded-full bg-surface-2" style={{ flexGrow: i.weight }}>
            <motion.span className="absolute inset-y-0 left-0 rounded-full bg-ink" initial={{ width: 0 }} animate={{ width: `${i.progress * 100}%` }} transition={{ duration: 0.9, delay: 0.25 + k * 0.05, ease }} />
          </span>
        ))}
      </div>

      {left.length > 0 && (
        <>
          <p className="meta mt-6">{t('studio.pct.next')}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {left.map((i, k) => (
              <motion.li key={i.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + 0.04 * k, duration: 0.4, ease }}>
                <button type="button" onClick={() => go(i.tab)}
                  className="group inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] transition-colors hover:border-ink">
                  {i.required && <span className="size-1.5 rounded-full bg-accent" aria-label={t('studio.pct.required')} />}
                  {t(`studio.pct.${i.key}`, { n: MIN_WORKS })}
                  {i.key === 'works' && <span className="font-mono text-[11px] text-muted">{works.filter(w => !w.hidden).length}/{MIN_WORKS}</span>}
                  <span className="font-mono text-[11px] text-muted transition-colors group-hover:text-accent">+{Math.round(i.weight * (1 - i.progress))}%</span>
                </button>
              </motion.li>
            ))}
          </ul>
          {left.some(i => i.required) && (
            <p className="mt-4 flex items-center gap-2 text-[12.5px] text-muted"><span className="size-1.5 rounded-full bg-accent" aria-hidden />{t('studio.pct.required')}</p>
          )}
        </>
      )}
    </Card>
  );
}
