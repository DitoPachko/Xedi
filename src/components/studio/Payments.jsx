import { useEffect, useRef, useState } from 'react';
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
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!ret || !backend?.paymentStatus) return undefined;
    let live = true;
    (async () => {
      for (let i = 0; i < 8 && live; i++) {
        const p = await backend.paymentStatus(ret.id).catch(() => null);
        if (!live) return;
        if (p?.status === 'completed') { setState({ kind: 'done', p }); done.current?.(); return; }
        if (p?.status === 'rejected' || (ret.failed && i >= 1)) { setState({ kind: 'failed' }); return; }
        await new Promise(r => setTimeout(r, 2500));
      }
      if (live) setState({ kind: ret.failed ? 'failed' : 'pending' });
    })();
    return () => { live = false; };
  }, [ret, backend]);

  return (
    <AnimatePresence>
      {state && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.5, ease }} className="container-x mt-6">
          <div role="status" className={cn('flex flex-wrap items-center gap-3 rounded-[16px] border px-5 py-4 text-[14.5px]',
            state.kind === 'done' ? 'border-ink/25 bg-surface shadow-card' : state.kind === 'failed' ? 'border-accent/40 bg-accent/8' : 'border-line bg-surface')}>
            {state.kind === 'checking' && <Spinner className="size-4 text-muted" />}
            {state.kind === 'done' && <span className="grid size-6 place-items-center rounded-full bg-ink text-canvas"><CheckIcon className="size-3" /></span>}
            <span className="min-w-0 flex-1">
              {state.kind === 'checking' && t('pay.checking')}
              {state.kind === 'done' && t('pay.done', { plan: t(`plan.${state.p.plan}`), date: fmtDay(state.p.plan_until, lang) })}
              {state.kind === 'failed' && t('pay.failed')}
              {state.kind === 'pending' && t('pay.pending')}
            </span>
            {state.kind === 'failed' && <a href="/pricing" className="rounded-full bg-ink px-4 py-2 text-[13px] text-canvas">{t('pay.retry')}</a>}
            {state.kind !== 'checking' && (
              <button type="button" onClick={() => setState(null)} aria-label={t('share.close')} className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink">
                <svg viewBox="0 0 14 14" className="size-3" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.5" /></svg>
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Past payments, newest first; nothing at all until there is one. */
export function PaymentHistory({ backend, version }) {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    backend?.listPayments?.().then(r => live && setRows(r ?? [])).catch(() => {});
    return () => { live = false; };
  }, [backend, version]);
  if (!rows.length) return null;
  return (
    <Card className="lg:col-span-2">
      <p className="meta">{t('pay.history')}</p>
      <ul className="mt-4 divide-y divide-line">
        {rows.map(r => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 text-[14px]">
            <span className="font-medium">{t(`plan.${r.plan}`)} · {t(r.period === 'year' ? 'pricing.yearly' : 'pricing.monthly')}</span>
            <span className="text-muted">{fmtDay(r.paid_at ?? r.created_at, lang)}</span>
            <span className="font-mono tabular-nums">{money(Number(r.amount), lang)} ₾</span>
            <span className={cn('rounded-full px-2.5 py-0.5 text-[12px]', r.status === 'completed' ? 'bg-ink text-canvas' : 'bg-surface-2 text-muted')}>{t(`pay.st.${r.status}`)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
