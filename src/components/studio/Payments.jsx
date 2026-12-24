import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PLANS } from '../../lib/plans';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { cn, fmtDay, money } from '../../lib/util';
import { CheckIcon } from '../Icons';
import { Card, Spinner } from './ui';

const ease = [0.16, 1, 0.3, 1];

/** Read ?pay=<id> (and &fail=1) once, then take it out of the address bar. */
function takeReturn() {
  const q = new URLSearchParams(window.location.search);
  const id = q.get('pay');
  if (!id) return null;
  const failed = q.get('fail') === '1';
  q.delete('pay'); q.delete('fail');
  const rest = q.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
  return { id, failed };
}

/**
 * Back from the bank's page: check the payment until the plan is on (the bank's
 * own confirmation usually arrives within seconds), then say so.
 */
export function PaymentReturn({ backend, onDone }) {
  const { t, lang } = useI18n();
  const [ret] = useState(takeReturn);
  const [state, setState] = useState(ret ? { kind: 'checking' } : null);
  const [welcome, setWelcome] = useState(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!ret || !backend?.paymentStatus) return undefined;
    let live = true;
    (async () => {
      for (let i = 0; i < 8 && live; i++) {
        const p = await backend.paymentStatus(ret.id).catch(() => null);
        if (!live) return;
        if (p?.status === 'completed') { setState({ kind: 'done', p }); setWelcome(WELCOME[p.plan] ? p.plan : null); done.current?.(); return; }
        if (p?.status === 'rejected' || (ret.failed && i >= 1)) { setState({ kind: 'failed', reason: p?.reason, saved: p?.card_saved }); return; }
        await new Promise(r => setTimeout(r, 2500));
      }
      if (live) setState({ kind: ret.failed ? 'failed' : 'pending' });
    })();
    return () => { live = false; };
  }, [ret, backend]);

  return (
    <>
    <Welcome plan={welcome} until={state?.p?.plan_until} onClose={() => setWelcome(null)} />
    <AnimatePresence>
      {state && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.5, ease }} className="container-x mt-6">
          <div role="status" className={cn('grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-3 rounded-[16px] border px-4 py-3.5 text-[14px] leading-snug md:flex md:items-center md:px-5 md:py-4 md:text-[14.5px]',
            state.kind === 'done' ? 'border-ink/25 bg-surface shadow-card' : state.kind === 'failed' ? 'border-accent/40 bg-accent/8' : 'border-line bg-surface')}>
            <span className="mt-0.5 md:mt-0">
              {state.kind === 'checking' && <Spinner className="size-4 text-muted" />}
              {state.kind === 'done' && <span className="grid size-6 place-items-center rounded-full bg-ink text-canvas"><CheckIcon className="size-3" /></span>}
              {state.kind === 'failed' && <span className="grid size-6 place-items-center rounded-full bg-accent text-[13px] font-semibold text-white">!</span>}
            </span>
            <span className="min-w-0 self-center md:flex-1">
              {state.kind === 'checking' && t('pay.checking')}
              {state.kind === 'done' && t('pay.done', { plan: t(`plan.${state.p.plan}`), date: fmtDay(state.p.plan_until, lang) })}
              {state.kind === 'failed' && t('pay.failed')}
              {state.kind === 'failed' && state.reason && <span className="mt-1.5 block font-mono text-[11.5px] opacity-70">{t('pay.bankSaid', { text: state.reason })}</span>}
              {state.kind === 'failed' && <span className="mt-1.5 block text-[13px] opacity-80">{t('pay.otherCard')}</span>}
              {state.kind === 'pending' && t('pay.pending')}
            </span>
            {state.kind !== 'checking' ? (
              <button type="button" onClick={() => setState(null)} aria-label={t('share.close')} className="-mr-1 -mt-1 grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink md:order-last md:m-0">
                <svg viewBox="0 0 14 14" className="size-3" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.5" /></svg>
              </button>
            ) : <span />}
            {state.kind === 'failed' && (
              <a href={state.saved === false ? '/pricing' : '/pricing?nosave=1'} className="col-span-3 grid h-10 place-items-center rounded-full bg-ink px-5 text-[13.5px] text-canvas md:col-auto md:inline-grid">{t('pay.retry')}</a>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}

/** Payments that went through, newest first (failed or abandoned attempts are left out); nothing until there is one. */
export function PaymentHistory({ backend, version }) {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    backend?.listPayments?.().then(r => live && setRows((r ?? []).filter(x => x.status === 'completed'))).catch(() => {});
    return () => { live = false; };
  }, [backend, version]);
  if (!rows.length) return null;
  return (
    <ul className="divide-y divide-line border-t border-line">
      {rows.map(r => (
        <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 py-3 text-[14px]">
          <span className="truncate font-medium">{t(`plan.${r.plan}`)} · {t(r.period === 'year' ? 'pricing.yearly' : 'pricing.monthly')}</span>
          <span className="font-mono tabular-nums">{money(Number(r.amount), lang)} ₾</span>
          <span className="text-[12.5px] text-muted">{fmtDay(r.paid_at ?? r.created_at, lang)}</span>
        </li>
      ))}
    </ul>
  );
}

/** What each plan brings, in the words of the pricing page: [key, count field]. */
const WELCOME = {
  pro: [['pricing.f.works', 'works'], ['pricing.f.albums', 'albums'], ['pricing.f.packages', 'packages'], ['pricing.f.requests'], ['pricing.f.stats'], ['pricing.f.customLink'], ['pricing.f.shareCard'], ['pricing.f.rank2'], ['pricing.f.badgePro']],
  max: [['pricing.f.works', 'works'], ['pricing.f.albumsAll'], ['pricing.f.packagesAll'], ['pricing.f.requests'], ['pricing.f.stats'], ['pricing.f.customLink'], ['pricing.f.shareCard'], ['pricing.f.first'], ['pricing.f.spotlight'], ['pricing.f.badgeMax']],
};

/** Paid for Pro or Max: a moment to celebrate, with everything that is now switched on. */
function Welcome({ plan, until, onClose }) {
  const { t, lang } = useI18n();
  useEffect(() => {
    if (!plan) return undefined;
    const onKey = e => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [plan, onClose]);
  const max = plan === 'max';
  return createPortal(
    <AnimatePresence>
      {plan && (
        <motion.div key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm" onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-labelledby="welcome-title"
            initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.55, ease }}
            onClick={e => e.stopPropagation()}
            className={cn('relative w-full max-w-[400px] overflow-hidden rounded-[26px] border p-6 shadow-lift md:p-7',
              max ? 'max-silver border-white/80 text-[#1B1A18]' : 'border-[rgba(120,150,255,0.35)] text-white')}
            style={max ? undefined : { background: 'linear-gradient(165deg, #1D3170 0%, #121C40 70%)' }}>
            {max && <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"><span className="max-sheen absolute inset-y-0 w-1/2 -skew-x-12" /></span>}
            <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.2 }}
              className={cn('grid size-12 place-items-center rounded-full text-[22px]', max ? 'bg-[#1B1A18] text-white' : 'bg-[#5B85F5] text-white')} aria-hidden>✦</motion.span>
            <h2 id="welcome-title" className="mt-4 text-[26px] font-medium leading-tight tracking-[-0.03em]">
              {t('welcome.title', { plan: t(`plan.${plan}`) })}
            </h2>
            {until && <p className={cn('mt-1.5 text-[13px]', max ? 'text-[#69655D]' : 'text-white/65')}>{t('welcome.until', { date: fmtDay(until, lang) })}</p>}
            <p className={cn('mt-5 text-[12px] font-medium uppercase tracking-[0.08em]', max ? 'text-[#69655D]' : 'text-white/60')}>{t('welcome.now')}</p>
            <ul className="mt-2.5 grid gap-2">
              {WELCOME[plan].map(([key, field], i) => (
                <motion.li key={key} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.05, duration: 0.4, ease }}
                  className="flex items-center gap-2.5 text-[14.5px]">
                  <span className={cn('grid size-5 shrink-0 place-items-center rounded-full', max ? 'bg-[#1B1A18] text-white' : 'bg-[#5B85F5] text-white')}><CheckIcon className="size-2.5" /></span>
                  {t(key, field ? { n: money(PLANS[plan][field], lang) } : undefined)}
                </motion.li>
              ))}
            </ul>
            <button type="button" onClick={onClose}
              className={cn('mt-6 h-12 w-full rounded-full text-[14.5px] font-medium transition-transform active:scale-[0.98]', max ? 'bg-[#1B1A18] text-white' : 'bg-[#5B85F5] text-white shadow-[0_12px_30px_-10px_#5B85F5]')}>
              {t('welcome.go')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
