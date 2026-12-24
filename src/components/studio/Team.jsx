import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import LinkCopy from '../LinkCopy';
import { useI18n } from '../../lib/i18n';
import { CLEAN_URLS, profileHref } from '../../lib/router';
import { PLANS } from '../../lib/plans';
import { cn, fmtDay } from '../../lib/util';
import { Card, Spinner, useErrorText } from './ui';
import { IS_APP, SITE_ORIGIN } from '../../lib/native';

const ease = [0.16, 1, 0.3, 1];
const KEY = 'photohub:join';

// The code from an invite link is kept by src/main.jsx until the person has signed in.
const pendingCode = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const dropCode = () => { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } };

/** The invite link for a code: the studio page with ?join=…, on this site. */
export function joinUrl(code) {
  if (IS_APP) return `${SITE_ORIGIN}/studio?join=${encodeURIComponent(code)}`;
  const base = CLEAN_URLS ? `${location.origin}/studio` : `${location.origin}${location.pathname}`;
  return `${base}?join=${encodeURIComponent(code)}${CLEAN_URLS ? '' : '#studio'}`;
}

/**
 * Someone opened a colleague's invite: say whose Studio it is and join in one tap.
 * Shown at the top of the dashboard, so it works the same right after signing up.
 */
export function JoinInvite({ backend, onJoined }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [code, setCode] = useState(pendingCode);
  const [info, setInfo] = useState(undefined);       // undefined: loading, null: the link no longer works
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!code || !backend?.studioInvite) return undefined;
    let live = true;
    backend.studioInvite(code).then(r => live && setInfo(r)).catch(() => live && setInfo(null));
    return () => { live = false; };
  }, [backend, code]);
  if (!code || info === undefined) return null;
  const close = () => { dropCode(); setCode(null); };
  const join = async () => {
    setBusy(true); setError(null);
    try { await backend.studioJoin(code); dropCode(); setDone(true); onJoined?.(); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  return (
    <AnimatePresence>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease }} className="container-x mt-6">
        <Card className="grid gap-4 border-accent/40 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <TeamDots />
          {done ? (
            <div className="grid gap-1">
              <p className="text-[17px] font-medium">{t('team.joined', { name: info?.name })}</p>
              <p className="text-[13.5px] text-muted">{t('team.joinedSub')}</p>
            </div>
          ) : !info ? (
            <div className="grid gap-1">
              <p className="text-[17px] font-medium">{t('team.linkDead')}</p>
              <p className="text-[13.5px] text-muted">{t('team.linkDeadSub')}</p>
            </div>
          ) : (
            <div className="grid gap-1">
              <p className="text-[17px] font-medium">{t('team.invite', { name: info.name })}</p>
              <p className="text-[13.5px] leading-relaxed text-muted">{info.free > 0 ? t('team.inviteSub') : t('err.studioFull')}</p>
              {error && <p className="text-[13px] text-danger">{error}</p>}
            </div>
          )}
          <div className="flex flex-wrap gap-2 md:justify-end">
            {!done && info && info.free > 0 && (
              <button type="button" disabled={busy} onClick={join} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-medium text-canvas shadow-btn">
                {busy && <Spinner className="size-4" />}{t('team.join')}
              </button>
            )}
            <button type="button" onClick={close} className="h-11 rounded-full border border-line px-5 text-[14px] hover:border-ink/40">{t(done || !info || !info.free ? 'team.close' : 'team.notNow')}</button>
          </div>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}

function TeamDots() {
  return (
    <span className="flex -space-x-2 md:hidden" aria-hidden>
      {[0, 1, 2].map(i => <span key={i} className={cn('size-7 rounded-full border-2 border-surface', ['bg-ink', 'bg-muted', 'bg-line'][i])} />)}
    </span>
  );
}

/**
 * The plan card's team part. Owner: the invite link, who is in, free places, take someone off.
 * Member: whose team this is, and leaving it.
 */
export function StudioTeam({ backend, profile, onChanged }) {
  const { t, lang } = useI18n();
  const errorText = useErrorText();
  const [team, setTeam] = useState(null);
  const [asking, setAsking] = useState(null);       // member id to take off, or 'leave'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const load = () => backend?.studioTeam?.().then(setTeam).catch(() => setTeam(null));
  useEffect(() => { load(); }, [backend, profile.plan, profile.plan_until, profile.studio_lead]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!team || team.role === 'none') return null;

  const run = async fn => {
    setBusy(true); setError(null);
    try { await fn(); setAsking(null); await load(); onChanged?.(); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };

  if (team.role === 'member') {
    return (
      <div className="grid gap-3 border-t border-line pt-5">
        <p className="meta">{t('team.title')}</p>
        <p className="text-[14.5px]">
          {t('team.memberOf')}{' '}
          {team.owner?.slug ? <a href={profileHref(team.owner.slug)} className="font-medium underline decoration-line underline-offset-4">{team.owner.name}</a> : <span className="font-medium">{team.owner?.name}</span>}
        </p>
        <p className="text-[13px] text-muted">{t('team.memberSub')}</p>
        {asking === 'leave' ? (
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span>{t('team.leaveQ')}</span>
            <button type="button" disabled={busy} onClick={() => run(() => backend.studioRemove())} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-danger px-4 font-medium text-white">{busy && <Spinner className="size-3.5" />}{t('team.leaveYes')}</button>
            <button type="button" onClick={() => setAsking(null)} className="h-9 rounded-full px-4 hover:bg-surface-2">{t('studio.w.no')}</button>
          </div>
        ) : (
          <button type="button" onClick={() => setAsking('leave')} className="w-fit text-[13px] text-muted underline underline-offset-4 hover:text-danger">{t('team.leave')}</button>
        )}
        {error && <p className="text-[13px] text-danger">{error}</p>}
      </div>
    );
  }

  const seats = team.seats ?? PLANS.studio.seats;
  const free = seats - 1 - team.members.length;
  return (
    <div className="grid gap-4 border-t border-line pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="meta">{t('team.title')}</p>
        <p className="font-mono text-[12px] text-muted">{t('team.seats', { n: team.members.length + 1, max: seats })}</p>
      </div>

      <ul className="grid gap-2">
        <li className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
          <Avatar name={profile.name_ka || profile.name_en} />
          <span className="min-w-0 flex-1 truncate text-[14px]">{profile.name_ka || profile.name_en}</span>
          <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] text-canvas">{t('team.owner')}</span>
        </li>
        {team.members.map(m => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3 py-2.5">
            <Avatar name={m.name} />
            <a href={m.slug ? profileHref(m.slug) : undefined} className="min-w-0 flex-1 truncate text-[14px] hover:underline">{m.name}</a>
            {asking === m.id ? (
              <span className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
                <span className="text-muted">{t('team.removeQ')}</span>
                <button type="button" disabled={busy} onClick={() => run(() => backend.studioRemove(m.id))} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-danger px-3 font-medium text-white">{busy && <Spinner className="size-3" />}{t('studio.w.yes')}</button>
                <button type="button" onClick={() => setAsking(null)} className="h-8 rounded-full px-3 hover:bg-surface-2">{t('studio.w.no')}</button>
              </span>
            ) : (
              <button type="button" onClick={() => setAsking(m.id)} className="rounded-full border border-danger/40 px-3 py-1 text-[12px] text-danger hover:bg-danger/10">{t('team.remove')}</button>
            )}
          </li>
        ))}
        {Array.from({ length: Math.max(0, free) }, (_, i) => (
          <li key={`free-${i}`} className="flex items-center gap-3 rounded-xl border border-dashed border-line-2 px-3 py-2.5 text-[13.5px] text-muted">
            <span className="grid size-8 place-items-center rounded-full border border-dashed border-line-2">+</span>
            {t('team.freeSeat')}
          </li>
        ))}
      </ul>

      {free > 0 ? (
        <div className="grid gap-2 rounded-xl bg-accent/8 p-3.5">
          <p className="text-[13.5px] leading-relaxed">{t('team.howTo', { n: free })}</p>
          <div className="flex flex-wrap items-center gap-2">
            <LinkCopy url={joinUrl(team.code)} text={t('team.copy')} share />
            <button type="button" disabled={busy} onClick={() => run(() => backend.studioNewCode())} className="text-[12.5px] text-muted underline underline-offset-4 hover:text-ink">{t('team.newLink')}</button>
          </div>
        </div>
      ) : (
        <p className="text-[13px] text-muted">{t('team.full')}</p>
      )}
      <p className="text-[12.5px] text-muted">{t('team.dates', { date: fmtDay(team.until, lang) })}</p>
      {error && <p className="text-[13px] text-danger">{error}</p>}
    </div>
  );
}

function Avatar({ name }) {
  const initials = String(name ?? '').trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || '·';
  return <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-[12px] font-medium">{initials}</span>;
}
