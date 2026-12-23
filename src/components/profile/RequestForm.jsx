import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { useAuth } from '../../lib/auth';
import { today } from '../../lib/plans';
import { CheckIcon } from '../Icons';
import { Input, Notice, Select, Spinner, TextArea, useErrorText } from '../studio/ui';

const ease = [0.16, 1, 0.3, 1];
const empty = { name: '', contact: '', date: '', package: '', message: '', website: '' };

/**
 * A client's request to a Pro or Max photographer: who, how to reach them,
 * when, which package, and a few words. It lands in the photographer's Studio.
 */
export default function RequestForm({ open, onClose, creator, pkg, date }) {
  const { t, L } = useI18n();
  const { backend } = useAuth();
  const errorText = useErrorText();
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle');   // idle | busy | sent
  const [error, setError] = useState(null);
  const closeRef = useRef(null);

  // Reset only when the sheet opens: parents re-create onClose on every render.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    setState(s => (s === 'sent' ? 'idle' : s));
    if (pkg) setF(x => ({ ...x, package: L(pkg.name) }));
    if (date) setF(x => ({ ...x, date }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pkg, date]);
  const dateBusy = !!f.date && (creator.busy ?? []).includes(f.date);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.style.overflow = prev; };
  }, [open]);

  const set = k => e => { setF(x => ({ ...x, [k]: e.target.value })); setErrors(x => ({ ...x, [k]: null })); setError(null); };

  const submit = async e => {
    e.preventDefault();
    if (f.website) { setState('sent'); return; }           // a bot filled the hidden field
    const errs = {};
    if (!f.name.trim()) errs.name = t('req.errName');
    if (f.contact.trim().length < 5) errs.contact = t('req.errContact');
    setErrors(errs);
    if (Object.keys(errs).length || !backend) return;
    setState('busy');
    setError(null);
    try {
      await backend.sendRequest(creator.id, f);
      setState('sent');
      setF(empty);
    } catch (err) {
      setError(errorText(err));
      setState('idle');
    }
  };

  const packages = creator.packages ?? [];

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 backdrop-blur-sm md:items-center md:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
          onClick={onClose}
          data-lenis-prevent
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('req.title')}
            initial={{ y: 40, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.45, ease }}
            onClick={e => e.stopPropagation()}
            className="relative max-h-[92svh] w-full max-w-[560px] overflow-y-auto rounded-t-[22px] bg-surface p-5 shadow-lift md:rounded-[22px] md:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[24px] font-medium tracking-[-0.02em]">{t('req.title')}</h2>
                <p className="mt-1 text-[13.5px] text-muted">{t('req.sub', { name: L(creator.name) })}</p>
              </div>
              <button ref={closeRef} type="button" onClick={onClose} aria-label={t('share.close')} className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink">
                <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.5" /></svg>
              </button>
            </div>

            {state === 'sent' ? (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-8 grid justify-items-start gap-4">
                <span className="grid size-12 place-items-center rounded-full bg-available text-white"><CheckIcon className="size-5" /></span>
                <p className="text-[18px] font-medium">{t('req.sent')}</p>
                <p className="text-[14px] text-muted">{t('req.sentSub', { name: L(creator.name) })}</p>
                <button type="button" onClick={onClose} className="mt-2 h-11 rounded-full bg-ink px-6 text-[14px] text-canvas">{t('req.close')}</button>
              </motion.div>
            ) : (
              <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input compact label={t('req.name')} autoComplete="name" maxLength={80} value={f.name} onChange={set('name')} error={errors.name} />
                  <Input compact label={t('req.contact')} placeholder="+995 5__ __ __ __" autoComplete="tel" maxLength={120} value={f.contact} onChange={set('contact')} error={errors.contact} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input compact label={t('req.date')} type="date" min={today()} value={f.date} onChange={set('date')} />
                  {packages.length > 0 && (
                    <Select compact label={t('req.package')} value={f.package} onChange={set('package')}
                      options={[['', t('req.packageAny')], ...packages.map(p => [L(p.name), L(p.name)])]} />
                  )}
                </div>
                {dateBusy && <Notice>{t('cal.reqBusy')}</Notice>}
                <TextArea label={t('req.message')} placeholder={t('req.messagePh')} rows={4} maxLength={1500} value={f.message} onChange={set('message')} />
                {/* Left empty by people; bots tend to fill every field. */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="absolute -left-[9999px] h-0 w-0 opacity-0" aria-hidden />
                <AnimatePresence>{error && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Notice tone="error">{error}</Notice></motion.div>}</AnimatePresence>
                <button type="submit" disabled={state === 'busy'} className="flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[14.5px] font-medium text-canvas transition-opacity hover:opacity-90 disabled:opacity-60">
                  {state === 'busy' ? <Spinner /> : t('req.send')}
                </button>
                <p className="text-center text-[12px] text-muted">{t('req.note')}</p>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
