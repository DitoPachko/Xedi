import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useScrollTo } from '../lib/smooth';
import { shareUrl } from '../lib/shareCard';
import LinkCopy from '../components/LinkCopy';
import { CopyIcon, RING } from '../components/profile/ProfileHero';
import PlanBadge, { VerifiedMark } from '../components/PlanBadge';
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
import { JoinInvite, StudioTeam } from '../components/studio/Team';
import { PausedBanner } from '../components/studio/PauseCard';
import ScrollTabs from '../components/ScrollTabs';
import Onboarding, { resetOnboarded, shouldOnboard } from '../components/studio/Onboarding';

const ease = [0.16, 1, 0.3, 1];
// packages (with gear and stats side by side), the calendar, then the plan and payments, then requests
const TABS = ['portfolio', 'packages', 'gear', 'calendar', 'stats', 'overview', 'requests'];
// room taken at the top: the menu bar, plus the sticky section row on computers
// (on phones the section bar sits at the bottom of the screen)
const offsetTop = () => (typeof innerWidth !== 'undefined' && innerWidth >= 768 ? 150 : 96);

/** #studio — where a creator builds their page and sends it for review. */
export default function Studio() {
  const { t } = useI18n();
  const { backend, user, profile, setProfile, refresh, profileReady, profileError, checkAlerts, loading } = useAuth();
  const { navigate } = useRouter();
  const { reload } = useCatalog();
  const [tab, setTab] = useState('portfolio');
  // while an album is open, only the portfolio shows (the other sections only got in the way)
  const [albumOpen, setAlbumOpen] = useState(false);
  const [closeAlbum, setCloseAlbum] = useState(0);
  // the profile editor (photo, name, description, contacts) opens under the buttons at the top
  const [editing, setEditing] = useState(false);
  const [works, setWorks] = useState(null);
  const [setup, setSetup] = useState(null);
  const tabsRef = useRef(null);
  const dockRef = useRef(null);
  const scrollTo = useScrollTo();
  // One long page, a section per part. A tab button glides to its section; while scrolling,
  // the tab of the section under the bars lights up.
  const lock = useRef(0);
  // Phones: each section folds and unfolds with a tap on its title (all but the portfolio start folded; remembered)
  const [folded, setFolded] = useState(() => {
    try { const v = JSON.parse(localStorage.getItem('photohub:folded') ?? 'null'); if (Array.isArray(v)) return v; } catch { /* default */ }
    return TABS.filter(k => k !== 'portfolio');
  });
  const setFold = (k, fold) => setFolded(f => {
    const next = fold ? [...new Set([...f, k])] : f.filter(x => x !== k);
    try { localStorage.setItem('photohub:folded', JSON.stringify(next)); } catch { /* not kept */ }
    return next;
  });

  const pickTab = k => {
    if (k === 'profile') { setEditing(true); return; }
    setFold(k, false);                                     // a tab opens its section
    if (albumOpen && k !== 'portfolio') {
      setCloseAlbum(n => n + 1);
      setTab(k);
      lock.current = Date.now() + 1400;
      setTimeout(() => scrollTo(`#studio-${k}`, -(offsetTop() - 8)), 60);
      return;
    }
    setTab(k);
    lock.current = Date.now() + 1400;          // don't let the passing sections take over mid-glide
    scrollTo(`#studio-${k}`, -(offsetTop() - 8));
  };

  useEffect(() => {
    if (!works || setup) return undefined;
    let raf = 0;
    const spy = () => {
      raf = 0;
      if (Date.now() < lock.current) return;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = TABS[0];
      for (const k of TABS) {
        const el = document.getElementById(`studio-${k}`);
        if (el && el.getBoundingClientRect().top <= offsetTop() + 40) current = k;
      }
      setTab(atEnd ? TABS[TABS.length - 1] : current);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(spy); };
    addEventListener('scroll', onScroll, { passive: true });
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [works, setup]);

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
  // one dashboard section, a white line above each (computers: the tab bar's line above the first, a line beside requests)
  const section = (k, i) => (
    <section key={k} id={`studio-${k}`} aria-labelledby={`studio-h-${k}`}
      style={{ '--sec': SECTION_COLOR[k], backgroundImage: `linear-gradient(to bottom, color-mix(in srgb, ${SECTION_COLOR[k]} 9%, transparent), transparent 140px)` }}
      className={cn('-mx-3 rounded-t-[14px] border-t-2 border-[color-mix(in_srgb,var(--sec)_70%,transparent)] px-3 pt-6 md:-mx-4 md:px-4 md:pt-8', k === 'portfolio' && 'md:border-t-0 md:!bg-none md:pt-0', k === 'overview' && '!border-t-0 !bg-none !pt-0', k === 'requests' && 'lg:rounded-none lg:border-l-2 lg:border-t-0 lg:!bg-none lg:pl-5 lg:pt-0')}>
      <h2 id={`studio-h-${k}`} className={cn('flex text-[clamp(1.35rem,1.1rem+1vw,1.9rem)] font-medium tracking-[-0.03em] md:mb-3', folded.includes(k) ? 'max-md:mb-5' : 'mb-3')}>
        <button type="button" onClick={() => setFold(k, !folded.includes(k))} aria-expanded={!folded.includes(k)} aria-controls={`studio-b-${k}`}
          className="flex w-full min-w-0 items-center gap-3 text-left md:pointer-events-none">
        {/* each section has its own colour, so they are easy to tell apart */}
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--sec)_18%,transparent)] text-[var(--sec)] md:size-10">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{TAB_ICONS[k]}</svg>
        </span>
        {t(`studio.tab.${k}`)}
        {k === 'portfolio' && <span className="font-mono text-[13px] text-muted">{works.length}</span>}
        {k === 'requests' && unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 font-mono text-[11px] text-on-accent">{unread}</span>}
        {/* phones: the fold arrow */}
        <svg viewBox="0 0 20 20" aria-hidden className={cn('ml-auto size-5 shrink-0 text-muted transition-transform duration-300 md:hidden', !folded.includes(k) && 'rotate-180')} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8l5 5 5-5" /></svg>
        </button>
      </h2>
      <div id={`studio-b-${k}`} className={cn('grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.16,1,.3,1)] md:!grid-rows-[1fr]', folded.includes(k) ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]')}>
      <div className={cn('min-w-0', folded.includes(k) && 'max-md:min-h-0 max-md:overflow-hidden')}>
      {k === 'overview' && <Overview backend={backend} profile={profile} works={works} go={pickTab} />}
      {k === 'portfolio' && <Portfolio backend={backend} profile={profile} works={works} setWorks={setWorks} onChanged={() => { reload(); backend.getProfile().then(setProfile); }} onFocus={setAlbumOpen} closeKey={closeAlbum} />}
      {k === 'packages' && <PackagesForm backend={backend} profile={profile} onSaved={onSaved} />}
      {k === 'gear' && <PackagesForm part="gear" backend={backend} profile={profile} onSaved={onSaved} />}
      {k === 'stats' && <div className="pb-2"><Stats backend={backend} profile={profile} works={works.filter(w => !w.hidden).length} /></div>}
      {k === 'calendar' && <BusyDates backend={backend} profile={profile} onSaved={onSaved} />}
      {k === 'requests' && <Requests backend={backend} profile={profile} items={requests} setItems={setRequests} onSaved={onSaved} />}
      </div>
      </div>
    </section>
  );

  // A fresh account sees the first-steps guide once: decided on the first full load and
  // kept, so filling it in (which makes the account no longer "fresh") doesn't close it.
  if (setup === null) {
    const first = shouldOnboard(user, profile, works);
    queueMicrotask(() => setSetup(s => s ?? first));
    if (first) return <Onboarding backend={backend} user={user} profile={profile} works={works} setWorks={setWorks} onSaved={onSaved} onClose={() => { setSetup(false); setTab('portfolio'); window.scrollTo(0, 0); }} />;
  }
  if (setup) {
    return <Onboarding backend={backend} user={user} profile={profile} works={works} setWorks={setWorks} onSaved={onSaved} onClose={() => { setSetup(false); setTab('portfolio'); window.scrollTo(0, 0); }} />;
  }
  const name = profile.name_ka || profile.name_en || user.email;
  const todo = missing(profile, works);

  const plan = planOf(profile).id;
  // Pro and Studio: the next step is Max, so the button wears Max's colours
  const toMax = plan === 'pro' || plan === 'studio';

  return (
    <div className="pb-28 pt-28 md:pb-16 md:pt-32">
      <header className="container-x">
        {/* the page's name first, on top; copy link and log out on the right */}
        <div className="flex items-center justify-between gap-4">
          <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="truncate whitespace-nowrap pb-[0.1em] text-[clamp(1.85rem,1.2rem+2.6vw,3.4rem)] font-medium leading-[1.05] tracking-[-0.04em]">
            {t('studio.title')}
          </motion.h1>
          <div className="flex shrink-0 items-center gap-2">
            {/* phones: the profile's link as a round button up here (computers have the address bubble below) */}
            {profile.slug && <span className="flex items-center gap-2 md:hidden"><LiveDot profile={profile} /><CopyIcon url={shareUrl(profile)} /></span>}
            {/* computers only: on phones log out sits at the end of the page and in the menu */}
            <button type="button" onClick={() => backend.signOut().then(() => navigate(''))} className="hidden h-10 rounded-full px-4 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-ink md:block">
              {t('studio.logout')}
            </button>
          </div>
        </div>

        {/* then the photo with the same ring as on the public page (orange for Pro, red for Max), the name and the badges */}
        {/* the photo on the left with the name and the plan button centred beside it; the profile buttons under both, as wide as the tabs */}
        <div className="mt-4 grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] items-center gap-x-1.5 gap-y-4 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-6">
          {/* phones: the same two columns as the buttons row below, so the plan buttons line up with "edit profile" and the photo fills the left */}
          <div className="justify-self-center md:justify-self-auto">
            <AvatarZoom backend={backend} profile={profile} name={name} plan={plan} onSaved={onSaved} />
          </div>
          <div className="grid min-w-0 gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <p className="max-w-full truncate text-[19px] font-medium leading-tight md:text-[24px]">{name}</p>
            <p className="meta flex flex-wrap items-center gap-x-2 gap-y-1">
              {profile.verified && <VerifiedMark on className="size-4" />}
              <PlanBadge plan={plan} />
              {/* Economy has no badge of its own: its name as a tag, like the free plan's */}
              {plan === 'standard' && (
                <a href="/pricing" className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-3.5 text-[12px] normal-case tracking-normal text-ink/80 shadow-card transition-colors hover:border-ink/40">
                  <span className="size-1.5 rounded-full bg-accent" aria-hidden />{t('plan.standard')}
                </a>
              )}
              {/* free plan: the tag (the button to move up is in the row of buttons below) */}
              {!profile.is_admin && !planOf(profile).active && (
                <span className="inline-flex text-[12px] normal-case tracking-normal">
                  <a href="/pricing" title={`${t('pricing.f.works', { n: PLANS.free.works })} · ${t('pricing.f.albums', { n: PLANS.free.albums })} · ${t('pricing.f.packages', { n: PLANS.free.packages })}`}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface h-7 px-3.5 text-ink/80 shadow-card transition-colors hover:border-ink/40">
                    <span className="size-1.5 rounded-full bg-muted/70" aria-hidden />{t(planOf(profile).ended ? 'studio.plan.endedTag' : 'studio.plan.freeTag')}
                  </a>
                </span>
              )}
            </p>
              {/* phones: the plan button, and under it the profile ring at the same size */}
              <span className="basis-full md:hidden"><span className="grid gap-1.5 [&>a]:h-9 [&>a]:text-[12.5px]">
            {!profile.is_admin && !planOf(profile).active && (
                  <a href="/pricing"
                    className="group relative inline-flex items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full border border-[rgba(120,150,255,0.35)] bg-[linear-gradient(165deg,#2A55C0_0%,#14224F_100%)] h-8 px-3.5 text-[12px] font-medium text-white shadow-card transition-transform active:scale-[0.97]">
                    <span aria-hidden className="buy-plan-shine pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-white/25 blur-[6px]" />
                    <svg viewBox="0 0 20 20" className="size-3.5" fill="currentColor" aria-hidden><path d="M10 1.5l1.9 5.1 5.1 1.9-5.1 1.9L10 15.5l-1.9-5.1L3 8.5l5.1-1.9L10 1.5Zm6 11l.8 2.2 2.2.8-2.2.8L16 19.5l-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></svg>
                    {t(planOf(profile).ended ? 'studio.plan.renewBtn' : 'studio.plan.buyPack')}
                  </a>
            )}
              {/* a bought plan: the same button, to move up (Economy, Pro) or to see the plan (Max) */}
              {!profile.is_admin && planOf(profile).active && ['standard', 'pro', 'studio', 'max'].includes(planOf(profile).id) && (
                <a href={toMax ? '/pricing?to=max' : '/pricing'}
                  className={cn('group relative inline-flex items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full border h-8 px-3.5 text-[12px] font-medium shadow-card transition-transform active:scale-[0.97]', toMax ? 'border-ink bg-ink text-canvas' : 'border-[rgba(120,150,255,0.35)] bg-[linear-gradient(165deg,#2A55C0_0%,#14224F_100%)] text-white')}>
                  <span aria-hidden className={cn('buy-plan-shine pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 blur-[6px]', toMax ? 'bg-canvas/20' : 'bg-white/25')} />
                  <svg viewBox="0 0 20 20" className={cn('size-3.5', toMax && 'text-accent')} fill="currentColor" aria-hidden><path d="M10 1.5l1.9 5.1 5.1 1.9-5.1 1.9L10 15.5l-1.9-5.1L3 8.5l5.1-1.9L10 1.5Zm6 11l.8 2.2 2.2.8-2.2.8L16 19.5l-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></svg>
                  {t(planOf(profile).id === 'max' ? 'studio.plan.managePack' : toMax ? 'studio.plan.toMax' : 'studio.plan.upgradePack')}
                </a>
              )}
              <ProfileRing small profile={profile} works={works} go={pickTab} onSetup={() => { resetOnboarded(user); setSetup(true); window.scrollTo(0, 0); }} />
              </span></span>
          </div>
              {/* under the name: live or not ("filling in" / "sending" say nothing useful, pages go live by themselves) */}
          </div>
          <div className="col-span-2 grid gap-3">
        <ProfileCard
          backend={backend} profile={profile} works={works} todo={todo} onSaved={onSaved} go={pickTab}
          onSetup={() => { resetOnboarded(user); setSetup(true); window.scrollTo(0, 0); }}
          aside={<>
            {/* computers: the plan button leads the row (phones have it beside the name) */}
            <span className="hidden md:contents">
            {/* free plan: buy a plan (same colours and shine as before, at this row's size) */}
            {!profile.is_admin && !planOf(profile).active && (
                  <a href="/pricing"
                    className="group relative inline-flex items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full border border-[rgba(120,150,255,0.35)] bg-[linear-gradient(165deg,#2A55C0_0%,#14224F_100%)] h-9 px-3 text-[12.5px] font-medium md:h-10 md:px-4 md:text-[14px] text-white shadow-card transition-transform active:scale-[0.97]">
                    <span aria-hidden className="buy-plan-shine pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-white/25 blur-[6px]" />
                    <svg viewBox="0 0 20 20" className="size-3.5" fill="currentColor" aria-hidden><path d="M10 1.5l1.9 5.1 5.1 1.9-5.1 1.9L10 15.5l-1.9-5.1L3 8.5l5.1-1.9L10 1.5Zm6 11l.8 2.2 2.2.8-2.2.8L16 19.5l-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></svg>
                    {t(planOf(profile).ended ? 'studio.plan.renewBtn' : 'studio.plan.buyPack')}
                  </a>
            )}
              {/* a bought plan: the same button, to move up (Economy, Pro) or to see the plan (Max) */}
              {!profile.is_admin && planOf(profile).active && ['standard', 'pro', 'studio', 'max'].includes(planOf(profile).id) && (
                <a href={toMax ? '/pricing?to=max' : '/pricing'}
                  className={cn('group relative inline-flex items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full border h-9 px-3 text-[12.5px] font-medium md:h-10 md:px-4 md:text-[14px] shadow-card transition-transform active:scale-[0.97]', toMax ? 'border-ink bg-ink text-canvas' : 'border-[rgba(120,150,255,0.35)] bg-[linear-gradient(165deg,#2A55C0_0%,#14224F_100%)] text-white')}>
                  <span aria-hidden className={cn('buy-plan-shine pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 blur-[6px]', toMax ? 'bg-canvas/20' : 'bg-white/25')} />
                  <svg viewBox="0 0 20 20" className={cn('size-3.5', toMax && 'text-accent')} fill="currentColor" aria-hidden><path d="M10 1.5l1.9 5.1 5.1 1.9-5.1 1.9L10 15.5l-1.9-5.1L3 8.5l5.1-1.9L10 1.5Zm6 11l.8 2.2 2.2.8-2.2.8L16 19.5l-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></svg>
                  {t(planOf(profile).id === 'max' ? 'studio.plan.managePack' : toMax ? 'studio.plan.toMax' : 'studio.plan.upgradePack')}
                </a>
              )}
            </span>
            {profile.slug && (
              <a href={profileHref(profile.slug)} className="inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 text-[11px] max-md:flex-auto max-md:tracking-[-0.01em] md:h-10 md:justify-start md:gap-2 md:px-4 md:text-[14px] md:gap-2 md:px-4 md:text-[14px] border-[color-mix(in_srgb,var(--section)_40%,transparent)] bg-[color-mix(in_srgb,var(--section)_12%,transparent)] shadow-card transition-colors hover:border-[color-mix(in_srgb,var(--section)_75%,transparent)] hover:bg-[color-mix(in_srgb,var(--section)_18%,transparent)]">
                <EyeIcon />{t('studio.asGuestShort2')}
              </a>
            )}
            {/* edit the profile itself (photo, name, description, contacts): opens below */}
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setEditing(true)}
              className={cn('inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 text-[11px] shadow-card transition-colors max-md:flex-auto max-md:tracking-[-0.01em] md:h-10 md:justify-start md:gap-2 md:px-4 md:text-[14px]', editing ? 'border-ink bg-ink text-canvas' : 'border-[color-mix(in_srgb,var(--section)_40%,transparent)] bg-[color-mix(in_srgb,var(--section)_12%,transparent)] shadow-card transition-colors hover:border-[color-mix(in_srgb,var(--section)_75%,transparent)] hover:bg-[color-mix(in_srgb,var(--section)_18%,transparent)]')}
            >
              <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M13.5 3.5l3 3L7 16H4v-3l9.5-9.5Z" /></svg>
              {t('studio.editProfile')}
            </button>
            {/* computers: the profile's address in one bubble, copied with a click, at the end of this row */}
            {profile.slug && <span className="hidden min-w-0 md:flex md:min-w-[11rem] md:flex-1 md:items-center md:justify-end md:gap-2"><LiveDot profile={profile} /><LinkCopy url={shareUrl(profile)} text={prettyUrl(shareUrl(profile))} trailing={<LinkGlyph />} className="!h-9 max-w-[26rem] md:!h-10 !border-[color-mix(in_srgb,var(--section)_40%,transparent)] !bg-[color-mix(in_srgb,var(--section)_12%,transparent)] !px-3 !text-[12.5px] md:!px-4 md:!text-[14px] shadow-card hover:!border-[color-mix(in_srgb,var(--section)_75%,transparent)]" /></span>}
          </>}
        />
        {/* the profile editor, opened by the button beside "as a guest", as a window over the page */}
        <EditProfileModal open={editing} onClose={() => setEditing(false)}>
          <ProfileForm backend={backend} profile={profile} onSaved={onSaved} />
        </EditProfileModal>
          </div>
        </div>
      </header>

      {/* phones: the sections in a bar at the bottom of the screen, always in reach */}
      <TabDock tab={tab} onChange={pickTab} unread={unread} dockRef={dockRef} />

      <PaymentReturn backend={backend} onDone={() => { backend.getProfile().then(setProfile).catch(() => {}); reload(); }} />
      <JoinInvite backend={backend} onJoined={() => { backend.getProfile().then(setProfile).catch(() => {}); reload(); }} />
      <PausedBanner backend={backend} profile={profile} onSaved={p => { setProfile(p); reload(); }} />
      <PlanBanner profile={profile} />

      {/* a thin line between the profile buttons and the section tabs */}
      <div className="container-x mt-5 hidden md:block" aria-hidden><div className="h-px bg-line" /></div>
      <nav ref={tabsRef} className="sticky top-[76px] z-30 mt-1 hidden border-b-2 border-ink/40 bg-canvas/90 backdrop-blur-md md:block" aria-label={t('nav.studio')}>
        <ScrollTabs
          className="container-x"
          label={t('nav.studio')}
          layoutId="studio-tab"
          value={tab}
          onChange={pickTab}
          items={TABS.map(k => ({ id: k, label: t(`studio.tab.${k}`), count: k === 'portfolio' ? works.length : undefined, badge: k === 'requests' ? unread : 0 }))}
        />
      </nav>

      <div className="container-x mt-5 grid gap-4 md:mt-6 md:gap-16">
        {/* plan and payments with requests beside it: one row on wide screens */}
        {TABS.filter(k => k !== 'requests').map((k, i) => k === 'overview' ? (
          <div key={k} style={{ '--sec': SECTION_COLOR.overview, backgroundImage: `linear-gradient(to bottom, color-mix(in srgb, ${SECTION_COLOR.overview} 9%, transparent), transparent 140px)` }}
            className="-mx-3 grid content-start gap-4 md:min-h-[calc(100svh-190px)] rounded-t-[14px] border-t-2 border-[color-mix(in_srgb,var(--sec)_70%,transparent)] px-3 pt-6 md:-mx-4 md:gap-10 md:px-4 md:pt-8 lg:grid-cols-2 lg:gap-5">
            {['overview', 'requests'].map((k, j) => section(k, j))}
          </div>
        ) : section(k, i))}

        {/* phones: log out at the end of the page */}
        <button type="button" onClick={() => backend.signOut().then(() => navigate(''))} className="mx-auto mt-12 flex h-11 items-center gap-2 rounded-full border border-line px-6 text-[14px] text-muted transition-colors active:bg-surface-2 md:hidden">
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M12 14l4-4-4-4M16 10H8" /></svg>
          {t('studio.logout')}
        </button>
      </div>

    </div>
  );
}

/** The profile editor in a window: a sheet from the bottom on phones, centred on computers. */
function EditProfileModal({ open, onClose, children }) {
  const { t } = useI18n();
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.style.overflow = prev; };
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        // (no blur or transform on anything around the form: either would pin the save bar to the window's content instead of the screen)
        <motion.div
          className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
          onClick={onClose}
          data-lenis-prevent
        >
          <div aria-hidden className="fixed inset-0 bg-black/55 backdrop-blur-sm" />
          <div className="relative flex min-h-full items-end justify-center pt-12 md:items-center md:p-8">
            <motion.div
              role="dialog" aria-modal="true" aria-label={t('studio.editProfile')}
              initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1, transitionEnd: { transform: 'none' } }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.4, ease }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-[880px] rounded-t-[24px] bg-canvas shadow-lift md:rounded-[24px]"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 rounded-t-[24px] border-b border-line bg-canvas/95 px-5 py-4 backdrop-blur-md md:px-7">
                <h2 className="text-[19px] font-medium tracking-[-0.02em] md:text-[22px]">{t('studio.editProfile')}</h2>
                <button ref={closeRef} type="button" onClick={onClose} aria-label={t('share.close')}
                  className="-mr-2 grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink">
                  <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.5" /></svg>
                </button>
              </div>
              <div className="px-3 pb-28 pt-4 md:px-6 md:pb-24">{children}</div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * The profile photo next to the name. A tap opens it large, with the way to change it.
 * Same ring as on the public page (orange for Pro, red for Max).
 */
function AvatarZoom({ backend, profile, name, plan, onSaved }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const input = useRef(null);
  const ring = cn('grid w-fit shrink-0 place-items-center rounded-full shadow-lift', RING[plan] ? `p-[2px] ${RING[plan]}` : 'bg-line p-px');
  const face = profile.avatar_url ? <img src={profile.avatar_url} alt="" className="size-full object-cover" /> : initials(name);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.style.overflow = prev; };
  }, [open]);

  const onFile = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true); setError(null);
    try { await onSaved(await backend.uploadAvatar(file)); } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  };

  return (
    <>
      <motion.button
        type="button"
        layoutId="studio-avatar"
        onClick={() => { setError(null); setOpen(true); }}
        aria-label={t('studio.avatar.open')}
        title={RING[plan] ? t(plan === 'max' ? 'badge.max' : 'badge.pro') : undefined}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className={cn(ring, 'cursor-zoom-in')}
      >
        <span className="grid size-[100px] place-items-center overflow-hidden rounded-full border-[3px] border-canvas bg-surface text-[28px] font-medium md:size-[96px] md:text-[28px]">{face}</span>
      </motion.button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              className="fixed inset-0 z-[90] grid place-items-center bg-black/70 p-6 backdrop-blur-md"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
              onClick={() => setOpen(false)}
              role="dialog" aria-modal="true" aria-label={t('studio.avatar.open')}
              data-lenis-prevent
            >
              <div className="grid justify-items-center gap-6" onClick={e => e.stopPropagation()}>
                <motion.div layoutId="studio-avatar" transition={{ type: 'spring', stiffness: 260, damping: 28 }} className={ring}>
                  <span className="relative grid size-[min(72vw,320px)] place-items-center overflow-hidden rounded-full border-[4px] border-canvas bg-surface text-[clamp(3rem,16vw,6rem)] font-medium">
                    {face}
                    {busy && <span className="absolute inset-0 grid place-items-center bg-black/40 text-white"><Spinner className="size-6" /></span>}
                  </span>
                </motion.div>
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} transition={{ delay: 0.15, duration: 0.3 }} className="grid justify-items-center gap-3">
                  <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
                  <button type="button" onClick={() => input.current?.click()} disabled={busy}
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[14.5px] font-medium text-[#141413] shadow-lift transition-transform active:scale-[0.97] disabled:opacity-60">
                    <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h2l1.2-2h4.6l1.2 2h2A1.5 1.5 0 0 1 17 7.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5v-7Z" /><circle cx="10" cy="10.5" r="3" /></svg>
                    {t(profile.avatar_url ? 'studio.avatar.change' : 'studio.avatar.add')}
                  </button>
                  {error && <p className="max-w-[300px] text-center text-[13px] text-white/90" role="alert">{error}</p>}
                  <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-full px-4 text-[13.5px] text-white/70 transition-colors hover:text-white">{t('share.close')}</button>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

/** Green: the page is on the site; red: it isn't. A tap says which, in words. */
function LiveDot({ profile, className }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const id = setTimeout(() => setOpen(false), 2600);
    return () => clearTimeout(id);
  }, [open]);
  const live = profile.status === 'approved' && !profile.paused;
  const text = profile.status === 'approved' ? t(live ? 'studio.liveTag' : 'studio.hiddenTag')
    : ['draft', 'pending'].includes(profile.status) ? t('studio.hiddenTag') : t(`st.${profile.status}`);
  return (
    <span className={cn('relative', className)}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-label={text} title={text} className={cn('grid size-10 shrink-0 place-items-center rounded-full border shadow-card backdrop-blur transition-colors', live ? 'border-available/40 bg-available/10' : 'border-danger/40 bg-danger/10')}>
        <span className={cn('size-3 rounded-full', live ? 'bg-available shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-available)_25%,transparent)]' : 'bg-danger shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-danger)_25%,transparent)]')} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.span role="status" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }}
            className="absolute right-0 top-full z-40 mt-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-medium shadow-lift">
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

function EyeIcon() {
  return <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>;
}

/** One colour for every section: its line, its icon and a soft glow at its top. */
// a very pale blue on the dark theme, a soft blue on the light one (index.css --section)
const SECTION_INK = 'var(--section)';
const SECTION_COLOR = Object.fromEntries(TABS.map(k => [k, SECTION_INK]));

const TAB_ICONS = {
  stats: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  gear: <><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h2l1.5-2h6l1.5 2h2A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-9Z" /><circle cx="12" cy="13" r="3.5" /></>,
  overview: <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18M7 15h4" /></>,
  profile: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21c1.2-4 4-6 7.5-6s6.3 2 7.5 6" /></>,
  portfolio: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m3.5 18 5-5 4 4 3-3 5 5" /></>,
  packages: <><path d="M3 8.5 12 4l9 4.5-9 4.5-9-4.5Z" /><path d="M3 8.5V16l9 4.5 9-4.5V8.5M12 13v7.5" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  requests: <><path d="M3 13.5 5.5 5h13l2.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19v-5.5Z" /><path d="M3 13.5h5l1.5 2.5h5l1.5-2.5h5" /></>,
};

/** Phones: the sections as a bar at the bottom of the screen; a tap glides to the section. */
function TabDock({ tab, onChange, unread, dockRef }) {
  const { t } = useI18n();
  return (
    <nav ref={dockRef} aria-label={t('nav.studio')} className="fixed inset-x-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-30 md:hidden">
      <div role="tablist" className="flex gap-1 rounded-full border border-line bg-surface/92 p-1.5 shadow-lift backdrop-blur-md">
        {TABS.map(k => {
          const on = k === tab;
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={t(`studio.dock.${k}`)}
              onClick={() => onChange(k)}
              className={cn('relative flex h-12 min-w-0 basis-0 items-center justify-center gap-2 rounded-full transition-[flex-grow,color] duration-300', on ? 'grow-[3.4] px-3 text-canvas' : 'grow text-muted active:text-ink')}
            >
              {on && <motion.span layoutId="studio-dock" transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="absolute inset-0 -z-10 rounded-full bg-ink" />}
              <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{TAB_ICONS[k]}</svg>
              {on && <span className="truncate text-[12.5px] font-medium">{t(`studio.dock.${k}`)}</span>}
              {k === 'requests' && unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 font-mono text-[9.5px] text-on-accent">{unread}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** The address as shown (the copied link stays as it is): no "https://" or "www.", words capitalised: Photohub.ge/Dito. */
const prettyUrl = url => url.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('/');

function StatusDot({ status }) {
  const color = { draft: 'bg-muted/60', pending: 'bg-[#d9a441]', approved: 'bg-available', rejected: 'bg-danger' }[status];
  return <span className={cn('inline-block size-2 rounded-full', color)} aria-hidden />;
}

function Overview({ backend, profile, works, go }) {
  return (
    <div className="grid gap-5">
      <PaymentsCard backend={backend} profile={profile} works={works} go={go} />
    </div>
  );
}

/** Profile: one number, one bar, what's left, and the send button. */
/** How complete the profile is: a ring and the percentage; a tap opens the step-by-step filling. */
function ProfileRing({ profile, works, go, onSetup, small }) {
  const { t } = useI18n();
  const { percent } = completeness(profile, works);
  const value = useMotionValue(0);
  const [shown, setShown] = useState(0);
  useEffect(() => value.on('change', v => setShown(Math.round(v))), [value]);
  useEffect(() => { const c = animate(value, percent, { duration: 1.2, ease }); return () => c.stop(); }, [percent, value]);
  return (
    <button type="button" onClick={percent >= 100 ? () => go('profile') : onSetup} className={cn('inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--section)_40%,transparent)] bg-[color-mix(in_srgb,var(--section)_12%,transparent)] shadow-card transition-colors hover:border-[color-mix(in_srgb,var(--section)_75%,transparent)] hover:bg-[color-mix(in_srgb,var(--section)_18%,transparent)]', small ? 'h-9 w-full justify-center px-3 text-[12.5px]' : 'h-9 pl-1 pr-3 md:h-10 md:gap-2 md:pl-1.5 md:pr-4')}>
      <svg viewBox="0 0 36 36" className={cn('-rotate-90', small ? 'size-5' : 'size-7')} aria-hidden>
        <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="stroke-surface-2" />
        <motion.circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" strokeLinecap="round" pathLength="100" strokeDasharray="100"
          className={percent >= 100 ? 'stroke-available' : percent >= 40 ? 'stroke-[#E5A823]' : 'stroke-danger'}
          initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - percent }} transition={{ duration: 1.2, ease }} />
      </svg>
      <span className="text-muted">{t('studio.tab.profile')}</span>
      <span className={cn('font-mono font-medium tabular-nums', percent >= 100 ? 'text-available' : percent >= 40 ? 'text-[#E5A823]' : 'text-danger')}>{shown}%</span>
    </button>
  );
}

function ProfileCard({ backend, profile, works, todo, onSaved, go, onSetup, className, aside }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const s = profile.status;
  const canSubmit = (s === 'draft' || s === 'rejected') && !todo.length;
  const { items } = completeness(profile, works);
  const left = items.filter(i => !i.done);
  const required = left.filter(i => i.required);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try { onSaved(await backend.submitForReview()); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  // A new page goes live by itself once the required parts are there: no "publish" button to find.
  const autoSent = useRef(false);
  useEffect(() => {
    if (s === 'draft' && canSubmit && !autoSent.current) { autoSent.current = true; submit(); }
  }, [s, canSubmit]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={className}>
      {/* a small ring with the percentage (opens the filling), then the buttons */}
      <div className="grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] items-center gap-1.5 text-[12.5px] md:flex md:flex-wrap md:text-[14px]">
        <span className="hidden md:contents"><ProfileRing profile={profile} works={works} go={go} onSetup={onSetup} /></span>
        {aside}
        {s === 'rejected' && (
          <SpecularButton size="sm" dot disabled={!canSubmit || busy} onClick={submit} aria-disabled={!canSubmit}>
            {busy ? <Spinner /> : t('studio.resubmit')}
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
    </div>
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

/** Payments: the plan in use, what it allows, and past payments that went through. */
function PaymentsCard({ backend, profile, works, go }) {
  const { t, lang } = useI18n();
  const { setProfile } = useAuth();
  const p = planOf(profile);
  const limits = PLANS[p.id];
  const pkgs = Array.isArray(profile.packages) ? profile.packages.length : 0;
  return (
    <Card className="grid content-start gap-6 lg:col-span-2">
      <p className="meta">{t('pay.history')}</p>

      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-10">
        <div>
          <p className="text-[13px] text-muted">{t('studio.plan.label')}</p>
          <p className="mt-1.5 text-[clamp(1.5rem,1.2rem+0.9vw,2rem)] font-medium leading-none tracking-[-0.03em]">{t(`plan.${p.id}`)}</p>
          {p.active && <p className="mt-2 text-[13px] text-muted">{t('studio.plan.until', { date: fmtDay(p.until, lang) })}</p>}
        </div>
        <div className="grid grid-cols-2 gap-5">
          <button type="button" onClick={() => go('portfolio')} className="grid content-start gap-2 text-left">
            <span className="text-[13px] text-muted">{t('studio.tab.portfolio')}</span>
            <Usage n={works.length} max={limits.works} />
          </button>
          <button type="button" onClick={() => go('packages')} className="grid content-start gap-2 text-left">
            <span className="text-[13px] text-muted">{t('studio.tab.packages')}</span>
            <Usage n={pkgs} max={limits.packages} />
          </button>
        </div>
      </div>

      {!p.active && (
        <div className="grid gap-4 border-t border-line pt-5">
          {/* What the free page is missing, plainly: the reasons to move up. */}
          <ul className="grid gap-2.5 text-[13.5px] text-muted">
            {['studio.free.miss1', 'studio.free.miss2', 'studio.free.miss3'].map(k => (
              <li key={k} className="flex items-start gap-2.5">
                <span className="mt-[4px] grid size-3.5 shrink-0 place-items-center rounded-full bg-accent/15 text-accent" aria-hidden>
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

      <StudioTeam backend={backend} profile={profile} onChanged={() => backend.getProfile().then(setProfile).catch(() => {})} />
      <PaymentHistory backend={backend} version={`${profile.plan}-${profile.plan_until}`} />
      {p.active && <CancelSubscription backend={backend} profile={profile} until={p.until} />}
    </Card>
  );
}

/**
 * Cancel the subscription: a quiet link at the very bottom of the payments card.
 * The plan stays on until its last paid day; it only stops the next renewal.
 */
function CancelSubscription({ backend, profile, until }) {
  const { t, lang } = useI18n();
  const { setProfile } = useAuth();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const errorText = useErrorText();
  const off = profile.auto_renew === false;
  // Only a plan whose card the bank keeps renews by itself (not the 10 ₾ first month).
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let live = true;
    backend?.renewal?.().then(r => live && setSrc(r)).catch(() => {});
    return () => { live = false; };
  }, [backend, profile.plan, profile.plan_until]);
  const set = async on => {
    setBusy(true); setError(null);
    try { const next = await backend.updateProfile({ auto_renew: on }); if (next) setProfile(next); setAsk(false); }
    catch (e) { setError(e); }
    finally { setBusy(false); }
  };
  const date = fmtDay(until, lang);
  if (!src || !src.card_saved || src.intro || src.plan !== profile.plan) return null;
  return (
    <div className="-mt-2 text-[12px] text-muted/80">
      {!off && <p className="mb-1">{t('sub.renews', { date, amount: Number(src.amount) })}</p>}
      {off ? (
        <p>
          {t('sub.cancelled', { date })}{' '}
          <button type="button" disabled={busy} onClick={() => set(true)} className="underline underline-offset-2 hover:text-ink">{t('sub.resume')}</button>
        </p>
      ) : ask ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{t('sub.confirm', { date })}</span>
          <button type="button" disabled={busy} onClick={() => set(false)} className="font-medium text-danger underline underline-offset-2">{busy ? <Spinner /> : t('sub.yes')}</button>
          <button type="button" disabled={busy} onClick={() => setAsk(false)} className="underline underline-offset-2 hover:text-ink">{t('sub.no')}</button>
        </p>
      ) : (
        <button type="button" onClick={() => setAsk(true)} className="underline decoration-muted/40 underline-offset-2 hover:text-ink">{t('sub.cancel')}</button>
      )}
      {error && <p className="mt-1 text-danger">{errorText(error)}</p>}
    </div>
  );
}

/** The chain-link mark, inside the profile-address bubble. */
function LinkGlyph() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <path d="M8.5 11.5a3.2 3.2 0 0 0 4.5 0l2.6-2.6a3.2 3.2 0 0 0-4.5-4.5l-1 1" />
      <path d="M11.5 8.5a3.2 3.2 0 0 0-4.5 0l-2.6 2.6a3.2 3.2 0 0 0 4.5 4.5l1-1" />
    </svg>
  );
}
