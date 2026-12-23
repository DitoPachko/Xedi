import { useCallback, useEffect, useRef, useState } from 'react';
import LinkCopy from '../components/LinkCopy';
import { displayUrl, shareUrl } from '../lib/shareCard';
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useRouter, profileHref } from '../lib/router';
import { useCatalog } from '../data/store';
import { MIN_WORKS, completeness, missing } from '../lib/backend/shape';
import { cn, fmtDay, initials } from '../lib/util';
import { PLANS, planOf } from '../lib/plans';
import { Usage } from '../components/studio/Portfolio';
import SpecularButton from '../components/motion/SpecularButton';
import { Card, Notice, Spinner, useErrorText } from '../components/studio/ui';
import ProfileForm from '../components/studio/ProfileForm';
import Portfolio from '../components/studio/Portfolio';
import PackagesForm from '../components/studio/PackagesForm';
import Stats from '../components/studio/Stats';
import BusyDates from '../components/studio/BusyDates';
import Requests from '../components/studio/Requests';
import { PaymentHistory, PaymentReturn } from '../components/studio/Payments';
import ScrollTabs from '../components/ScrollTabs';
import Onboarding, { resetOnboarded, shouldOnboard } from '../components/studio/Onboarding';

const ease = [0.16, 1, 0.3, 1];
const TABS = ['overview', 'profile', 'portfolio', 'packages', 'calendar', 'requests'];

/** #studio — where a creator builds their page and sends it for review. */
export default function Studio() {
  const { t } = useI18n();
  const { backend, user, profile, setProfile, refresh, profileReady, profileError, checkAlerts, loading } = useAuth();
  const { navigate } = useRouter();
  const { reload } = useCatalog();
  const [tab, setTab] = useState('overview');
  const [works, setWorks] = useState(null);
  const [setup, setSetup] = useState(null);
  const tabsRef = useRef(null);
  // Switching tabs further down the page brings the new tab's top into view.
  const pickTab = k => {
    setTab(k);
    const nav = tabsRef.current;
    if (!nav) return;
    const top = nav.getBoundingClientRect().top + window.scrollY - 72;
    if (window.scrollY > top + 4) window.scrollTo({ top, behavior: 'smooth' });
  };           // null = not decided yet; true = the first-steps guide is open

  const loadWorks = useCallback(async () => {
    if (!backend || !user) return;
    try { setWorks(await backend.listMyWorks()); } catch { setWorks([]); }
  }, [backend, user]);
  useEffect(() => { loadWorks(); }, [loadWorks]);

  // Client requests: loaded once for the unread count; opening the tab marks new ones read
  // in the database, and the dots clear on the way out so they can still be seen.
  const [requests, setRequests] = useState([]);
  useEffect(() => {
    if (!backend?.listRequests || !user) return;
    backend.listRequests().then(setRequests).catch(() => setRequests([]));
  }, [backend, user]);
  useEffect(() => {
    if (tab !== 'requests') return undefined;
    const fresh = requests.filter(r => r.status === 'new').map(r => r.id);
    Promise.all(fresh.map(id => backend.setRequestStatus(id, 'read').catch(() => {}))).then(() => checkAlerts?.());
    return () => { if (fresh.length) setRequests(xs => xs.map(x => (fresh.includes(x.id) && x.status === 'new' ? { ...x, status: 'read' } : x))); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  const unread = requests.filter(r => r.status === 'new').length;

  useEffect(() => { if (profile?.is_admin) navigate('/admin'); }, [profile, navigate]);

  // Signed in but no profile row (e.g. the database was set up after this account was made).
  if (user && profileReady && !profile) {
    return (
      <div className="container-x grid min-h-[80svh] content-center justify-items-start gap-5 pt-32">
        <p className="max-w-[24ch] text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-medium leading-[1.1] tracking-[-0.03em]">{t('studio.noProfile')}</p>
        <p className="max-w-[56ch] text-[15px] leading-relaxed text-muted">{t('studio.noProfileSub')}</p>
        {profileError && <p className="max-w-[70ch] break-words rounded-xl bg-[color-mix(in_oklab,currentColor_6%,transparent)] px-3 py-2 font-mono text-[12px] text-muted">{profileError}</p>}
        <div className="flex flex-wrap gap-2">
          <SpecularButton onClick={() => refresh()}>{t('studio.retry')}</SpecularButton>
          <SpecularButton variant="ghost" onClick={() => backend.signOut()}>{t('studio.logout')}</SpecularButton>
        </div>
      </div>
    );
  }
  if (loading || (user && (!profile || !works))) {
    return <div className="grid min-h-[100svh] place-items-center"><Spinner className="size-6 text-muted" /></div>;
  }
  if (!user) {
    return (
      <div className="container-x grid min-h-[80svh] content-center justify-items-start gap-6 pt-32">
        <p className="text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-medium tracking-[-0.03em]">{t('studio.needLogin')}</p>
        <SpecularButton onClick={() => navigate('/login')}>{t('nav.login')}</SpecularButton>
      </div>
    );
  }

  const onSaved = p => { if (p) setProfile(p); reload(); };
  // A fresh account sees the first-steps guide once: decided on the first full load and
  // kept, so filling it in (which makes the account no longer "fresh") doesn't close it.
  if (setup === null) {
    const first = shouldOnboard(user, profile, works);
    queueMicrotask(() => setSetup(s => s ?? first));
    if (first) return <Onboarding backend={backend} user={user} profile={profile} works={works} setWorks={setWorks} onSaved={onSaved} onClose={() => { setSetup(false); setTab('overview'); window.scrollTo(0, 0); }} />;
  }
  if (setup) {
    return <Onboarding backend={backend} user={user} profile={profile} works={works} setWorks={setWorks} onSaved={onSaved} onClose={() => { setSetup(false); setTab('overview'); window.scrollTo(0, 0); }} />;
  }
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
          {/* computers: the page's own address, one click to copy */}
          {profile.slug && <span className="hidden md:block"><LinkCopy url={shareUrl(profile)} text={displayUrl(shareUrl(profile))} /></span>}
          <button type="button" onClick={() => backend.signOut().then(() => navigate(''))} className="h-9 rounded-full px-4 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">
            {t('studio.logout')}
          </button>
        </div>
      </header>

      <PaymentReturn backend={backend} onDone={() => { backend.getProfile().then(setProfile).catch(() => {}); reload(); }} />
      <PlanBanner profile={profile} />

      <nav ref={tabsRef} className="sticky top-[72px] z-30 mt-8 border-b border-line bg-canvas/90 backdrop-blur-md md:top-[76px]" aria-label={t('nav.studio')}>
        <ScrollTabs
          className="container-x"
          label={t('nav.studio')}
          layoutId="studio-tab"
          value={tab}
          onChange={pickTab}
          items={TABS.map(k => ({ id: k, label: t(`studio.tab.${k}`), count: k === 'portfolio' ? works.length : undefined, badge: k === 'requests' ? unread : 0 }))}
          after={profile.slug && (
            <a href={profileHref(profile.slug)} className="ml-1 flex h-10 shrink-0 items-center gap-2 rounded-full border border-line px-4 text-[14px] text-ink transition-colors hover:bg-surface-2 sm:ml-auto">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
              <span className="whitespace-nowrap"><span className="hidden sm:inline">{t('studio.asGuest')}</span><span className="sm:hidden">{t('studio.asGuestShort')}</span></span>
            </a>
          )}
        />
      </nav>

      <div className="container-x mt-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease }}>
            {tab === 'overview' && <Overview backend={backend} profile={profile} works={works} todo={todo} onSaved={onSaved} go={pickTab} onSetup={() => { resetOnboarded(user); setSetup(true); window.scrollTo(0, 0); }} />}
            {tab === 'profile' && <ProfileForm backend={backend} profile={profile} onSaved={onSaved} />}
            {tab === 'portfolio' && <Portfolio backend={backend} profile={profile} works={works} setWorks={setWorks} onChanged={() => { reload(); backend.getProfile().then(setProfile); }} />}
            {tab === 'packages' && <PackagesForm backend={backend} profile={profile} onSaved={onSaved} />}
            {tab === 'calendar' && <BusyDates backend={backend} profile={profile} onSaved={onSaved} />}
            {tab === 'requests' && <Requests backend={backend} profile={profile} items={requests} setItems={setRequests} onSaved={onSaved} />}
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

function Overview({ backend, profile, works, todo, onSaved, go, onSetup }) {
  const { t } = useI18n();
  const stats = [
    [profile.views, 'studio.stat.views'],
    [profile.phone_reveals, 'studio.stat.phone'],
    [works.filter(w => !w.hidden).length, 'studio.stat.works'],
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ProfileCard backend={backend} profile={profile} works={works} todo={todo} onSaved={onSaved} go={go} onSetup={onSetup} />
      <PlanCard profile={profile} works={works} go={go} />
      <Card>
        <dl className="grid grid-cols-3 gap-4">
          {stats.map(([n, key]) => (
            <div key={key} className="flex flex-col justify-between gap-2">
              <dt className="meta">{t(key)}</dt>
              <dd className="text-[clamp(1.8rem,1.3rem+2vw,2.6rem)] font-medium leading-none tracking-[-0.04em]">{n}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 border-t border-line pt-4 text-[12.5px] text-muted">{t('studio.stat.note')}</p>
      </Card>
      <Stats backend={backend} profile={profile} />
      <PaymentHistory backend={backend} version={`${profile.plan}-${profile.plan_until}`} />
    </div>
  );
}

/** Profile: one number, one bar, what's left, and the send button. */
function ProfileCard({ backend, profile, works, todo, onSaved, go, onSetup }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const s = profile.status;
  const canSubmit = (s === 'draft' || s === 'rejected') && !todo.length;
  const { percent, items } = completeness(profile, works);
  const left = items.filter(i => !i.done);
  const required = left.filter(i => i.required);
  const list = required.length ? required : left;

  const value = useMotionValue(0);
  const [shown, setShown] = useState(0);
  useEffect(() => value.on('change', v => setShown(Math.round(v))), [value]);
  useEffect(() => { const c = animate(value, percent, { duration: 1.2, ease }); return () => c.stop(); }, [percent, value]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try { onSaved(await backend.submitForReview()); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  return (
    <Card className="!py-4 md:!py-5 lg:col-span-2">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="flex items-baseline gap-3">
          <span className="meta">{t('studio.tab.profile')}</span>
          <span className="font-mono text-[26px] font-medium leading-none tracking-[-0.04em]">{shown}<span className="text-[13px] text-muted">%</span></span>
        </p>
        <div className="h-1.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-surface-2 lg:max-w-[220px]" aria-hidden>
          <motion.div className={cn('h-full rounded-full', percent >= 100 ? 'bg-available' : 'bg-ink')} initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 1.2, ease }} />
        </div>
        {list.length > 0 && (
          <p className="flex min-w-0 flex-wrap items-center gap-x-1 text-[13px] text-muted">
            <span>{t(required.length ? 'studio.pct.next' : 'studio.pct.extra')}:</span>
            {list.map((i, k) => (
              <span key={i.key}>
                <button type="button" onClick={() => go(i.tab)} className="text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent">
                  {t(`studio.pct.${i.key}`, { n: MIN_WORKS })}
                </button>
                {k < list.length - 1 && <span aria-hidden>,</span>}
              </span>
            ))}
          </p>
        )}
        {(s === 'draft' || s === 'rejected') && (
          <SpecularButton className="lg:ml-auto" size="sm" dot disabled={!canSubmit || busy} onClick={submit} aria-disabled={!canSubmit}>
            {busy ? <Spinner /> : t(s === 'rejected' ? 'studio.resubmit' : 'studio.submit')}
          </SpecularButton>
        )}
      </div>
      {s === 'draft' && required.length > 1 && (
        <button type="button" onClick={onSetup} className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink">
          {t('onb.reopen')} →
        </button>
      )}
      {(s === 'pending' || s === 'rejected') && <p className="mt-3 text-[13px] text-muted">{t(`studio.st.${s}.body`)}</p>}
      {s === 'rejected' && profile.review_note && (
        <Notice className="mt-3"><span className="meta mb-1 block">{t('studio.note')}</span>{profile.review_note}</Notice>
      )}
      {error && <Notice tone="error" className="mt-3">{error}</Notice>}
    </Card>
  );
}

/** Reminder a week before a paid plan ends, and a calm note once it has. */
function PlanBanner({ profile }) {
  const { t, lang } = useI18n();
  const p = planOf(profile);
  if (!p.endingSoon && !p.ended) return null;
  const free = PLANS.free;
  const text = p.ended
    ? t('studio.plan.ended', { plan: t(`plan.${p.paid}`), date: fmtDay(p.until, lang), works: free.works, packages: free.packages })
    : t('studio.plan.soon', { plan: t(`plan.${p.paid}`), date: fmtDay(p.until, lang) });
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} className="container-x mt-8">
      <div className={cn('flex flex-wrap items-center justify-between gap-4 rounded-[18px] border px-5 py-4', p.ended ? 'border-line bg-surface' : 'border-accent/30 bg-accent/6')}>
        <p className="flex max-w-3xl items-start gap-3 text-[14px] leading-relaxed">
          <span className={cn('mt-[7px] size-2 shrink-0 rounded-full', p.ended ? 'bg-muted' : 'bg-accent')} aria-hidden />
          {text}
        </p>
        <a href="/pricing" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] text-canvas shadow-btn transition-transform active:scale-[0.97]">
          {t('studio.plan.renew')} <span aria-hidden>→</span>
        </a>
      </div>
    </motion.div>
  );
}

function PlanCard({ profile, works, go }) {
  const { t, lang } = useI18n();
  const p = planOf(profile);
  const limits = PLANS[p.id];
  const pkgs = Array.isArray(profile.packages) ? profile.packages.length : 0;
  return (
    <Card className="grid content-start gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="meta">{t('studio.plan.label')}</p>
          <p className="mt-2 flex items-center gap-2 text-[clamp(1.4rem,1.2rem+0.8vw,1.9rem)] font-medium leading-none">
            {t(`plan.${p.id}`)}
            {p.intro && <span className="rounded-full bg-accent/12 px-2.5 py-1 text-[11px] font-normal text-accent">{t('studio.plan.badge')}</span>}
          </p>
        </div>
        {p.active && (
          <p className="text-right text-[12.5px] text-muted">
            {t('studio.plan.until', { date: fmtDay(p.until, lang) })}
            <span className="mt-1 block font-mono text-[11px]">{t('studio.plan.daysLeft', { n: p.daysLeft })}</span>
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <button type="button" onClick={() => go('portfolio')} className="grid gap-2 text-left">
          <span className="meta">{t('studio.tab.portfolio')}</span>
          <Usage n={works.length} max={limits.works} />
        </button>
        <button type="button" onClick={() => go('packages')} className="grid gap-2 text-left">
          <span className="meta">{t('studio.tab.packages')}</span>
          <Usage n={pkgs} max={limits.packages} />
        </button>
      </div>
      {!p.active && (
        <div className="grid gap-4 border-t border-line pt-4">
          {/* What the free page is missing, plainly: the reasons to move up. */}
          <ul className="grid gap-2 text-[13px] text-muted">
            {['studio.free.miss1', 'studio.free.miss2', 'studio.free.miss3'].map(k => (
              <li key={k} className="flex items-start gap-2.5">
                <span className="mt-[5px] grid size-3.5 shrink-0 place-items-center rounded-full bg-accent/15 text-accent" aria-hidden>
                  <svg viewBox="0 0 10 10" className="size-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" /></svg>
                </span>
                {t(k)}
              </li>
            ))}
          </ul>
          <a href="/pricing" className="inline-flex h-10 w-fit items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] text-canvas shadow-btn transition-transform active:scale-[0.97]">
            {t('studio.free.cta', { n: PLANS.standard.price.month })} <span aria-hidden>→</span>
          </a>
        </div>
      )}
    </Card>
  );
}
