import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useRouter, profileHref } from '../lib/router';
import { useCatalog } from '../data/store';
import { MIN_WORKS, missing } from '../lib/backend/shape';
import { cn, initials } from '../lib/util';
import SpecularButton from '../components/motion/SpecularButton';
import { CheckIcon } from '../components/Icons';
import { Card, Notice, Spinner, useErrorText } from '../components/studio/ui';
import ProfileForm from '../components/studio/ProfileForm';
import Portfolio from '../components/studio/Portfolio';
import PackagesForm from '../components/studio/PackagesForm';
import StoriesEditor from '../components/studio/StoriesEditor';

const ease = [0.16, 1, 0.3, 1];
const TABS = ['overview', 'profile', 'portfolio', 'stories', 'packages'];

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
            {tab === 'stories' && <StoriesEditor backend={backend} works={works} onChanged={reload} />}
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

const CHECKS = [
  ['name', 'studio.check.name', 'profile'],
  ['bio', 'studio.check.bio', 'profile'],
  ['avatar', 'studio.check.avatar', 'profile'],
  ['contact', 'studio.check.contact', 'profile'],
  ['works', 'studio.check.works', 'portfolio'],
];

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

      <Card>
        <h2 className="meta">{t('studio.check.title')}</h2>
        <ul className="mt-4 divide-y divide-line">
          {CHECKS.map(([key, label, tab], i) => {
            const done = !todo.includes(key);
            return (
              <motion.li key={key} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i, duration: 0.4, ease }} className="flex items-center gap-3 py-3">
                <span className={cn('grid size-6 shrink-0 place-items-center rounded-full border transition-colors', done ? 'border-transparent bg-ink text-canvas' : 'border-line-2 text-transparent')}>
                  <CheckIcon className="size-3" />
                </span>
                <span className={cn('flex-1 text-[14px]', done && 'text-muted line-through decoration-line-2')}>
                  {t(label, { n: MIN_WORKS })}
                  {key === 'works' && <span className="ml-2 font-mono text-[11px] text-muted">{works.filter(w => !w.hidden).length}/{MIN_WORKS}</span>}
                </span>
                {!done && <button type="button" onClick={() => go(tab)} className="rounded-full px-3 py-1 text-[12.5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">{t('studio.check.go')} →</button>}
              </motion.li>
            );
          })}
        </ul>
      </Card>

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
