import { useCallback, useEffect, useState } from 'react';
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

const ease = [0.16, 1, 0.3, 1];
const TABS = ['overview', 'profile', 'portfolio', 'packages'];

/** #studio — where a creator builds their page and sends it for review. */
export default function Studio() {
  const { t } = useI18n();
  const { backend, user, profile, setProfile, refresh, profileReady, profileError, loading } = useAuth();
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

      <PlanBanner profile={profile} />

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
  const stats = [
    [profile.views, 'studio.stat.views'],
    [profile.phone_reveals, 'studio.stat.phone'],
    [works.filter(w => !w.hidden).length, 'studio.stat.works'],
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ProfileCard backend={backend} profile={profile} works={works} todo={todo} onSaved={onSaved} go={go} />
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
    </div>
  );
}

/** Profile: one number, one bar, what's left, and the send button. */
function ProfileCard({ backend, profile, works, todo, onSaved, go }) {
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
    <Card className="grid content-start gap-6 lg:row-span-2">
      <div>
        <p className="meta">{t('studio.tab.profile')}</p>
        <p className="mt-4 font-mono text-[clamp(3rem,2.2rem+3vw,4.5rem)] font-medium leading-none tracking-[-0.05em]">
          {shown}<span className="text-[0.4em] text-muted">%</span>
        </p>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <motion.div className={cn('h-full rounded-full', percent >= 100 ? 'bg-available' : 'bg-ink')} initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 1.2, ease }} />
        </div>
      </div>

      {list.length > 0 && (
        <div>
          <p className="meta">{t(required.length ? 'studio.pct.next' : 'studio.pct.extra')}</p>
          <ul className="mt-2 divide-y divide-line">
            {list.map(i => (
              <li key={i.key}>
                <button type="button" onClick={() => go(i.tab)} className="group flex w-full items-center justify-between gap-3 py-2.5 text-left text-[14px] transition-colors hover:text-accent">
                  <span>
                    {t(`studio.pct.${i.key}`, { n: MIN_WORKS })}
                    {i.key === 'works' && <span className="ml-2 font-mono text-[11px] text-muted">{works.filter(w => !w.hidden).length}/{MIN_WORKS}</span>}
                  </span>
                  <span aria-hidden className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent">→</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(s === 'pending' || s === 'rejected') && <p className="text-[13.5px] leading-relaxed text-muted">{t(`studio.st.${s}.body`)}</p>}
      {s === 'rejected' && profile.review_note && (
        <Notice><span className="meta mb-1 block">{t('studio.note')}</span>{profile.review_note}</Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {(s === 'draft' || s === 'rejected') && (
        <SpecularButton className="justify-self-start" dot disabled={!canSubmit || busy} onClick={submit} aria-disabled={!canSubmit}>
          {busy ? <Spinner /> : t(s === 'rejected' ? 'studio.resubmit' : 'studio.submit')}
        </SpecularButton>
      )}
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
        <a href="#pricing" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] text-canvas shadow-btn transition-transform active:scale-[0.97]">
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[13px] text-muted">{t('studio.plan.freeBody', { works: limits.works, packages: limits.packages })}</p>
          <a href="#pricing" className="text-[13px] underline decoration-line underline-offset-4 transition-colors hover:text-accent">{t('studio.plan.see')} →</a>
        </div>
      )}
    </Card>
  );
}
