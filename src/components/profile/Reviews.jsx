import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { useAuth } from '../../lib/auth';
import { cn, fmtDay } from '../../lib/util';
import { CheckIcon } from '../Icons';
import { Input, Notice, Spinner, TextArea, useErrorText } from '../studio/ui';

const ease = [0.16, 1, 0.3, 1];
const SHOWN = 4;
const empty = { name: '', rating: 0, body: '', website: '' };

/** Five stars; the filled share follows the value (4.6 fills four and most of the fifth). */
export function Stars({ value, className = 'size-3.5', tone = 'text-ink' }) {
  return (
    <span className={cn('inline-flex gap-0.5', tone)} aria-hidden>
      {[0, 1, 2, 3, 4].map(i => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className={cn('relative', className)}>
            <StarShape className="absolute inset-0 size-full text-line-2" />
            <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <StarShape className={cn('h-full', className)} />
            </span>
          </span>
        );
      })}
    </span>
  );
}
const StarShape = ({ className }) => (
  <svg viewBox="0 0 16 16" className={className}><path d="M8 1.2l2 4.3 4.6.5-3.4 3.2 1 4.6L8 11.4l-4.2 2.4 1-4.6L1.4 6l4.6-.5z" fill="currentColor" /></svg>
);

/**
 * Client reviews on a live profile: the average, the latest few, and a form.
 * A new review waits for the admin before it appears.
 */
export default function Reviews({ creator }) {
  const { t, lang } = useI18n();
  const { backend } = useAuth();
  const [items, setItems] = useState(null);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!backend?.listReviews) return undefined;
    let live = true;
    backend.listReviews(creator.id).then(r => live && setItems(r)).catch(() => live && setItems([]));
    return () => { live = false; };
  }, [backend, creator.id]);

  if (!items) return null;
  const avg = items.length ? items.reduce((a, r) => a + r.rating, 0) / items.length : 0;
  const shown = all ? items : items.slice(0, SHOWN);

  return (
    <section id="reviews" className="mt-16 border-t border-line pt-10" aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h2 id="reviews-title" className="text-[clamp(1.5rem,1.2rem+1vw,2rem)] font-medium tracking-[-0.03em]">{t('rev.title')}</h2>
          {items.length > 0 ? (
            <p className="mt-2 flex items-center gap-2.5 text-[14px]">
              <span className="text-[22px] font-medium leading-none tracking-[-0.03em]">{avg.toFixed(1)}</span>
              <Stars value={avg} className="size-4" />
              <span className="text-muted">{t('rev.count', { n: items.length })}</span>
            </p>
          ) : (
            <p className="mt-2 text-[14px] text-muted">{t('rev.none')}</p>
          )}
        </div>
        <button type="button" onClick={() => setOpen(true)} className="h-10 rounded-full border border-line px-5 text-[13.5px] transition-colors hover:border-ink">
          {t('rev.write')}
        </button>
      </div>

      {items.length > 0 && (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {shown.map(r => (
            <motion.li key={r.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}
              className="rounded-[16px] border border-line bg-surface p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-medium">{r.name}</span>
                <Stars value={r.rating} />
              </div>
              <p className="mt-3 whitespace-pre-line text-[14.5px] leading-relaxed">{r.body}</p>
              <p className="meta mt-4">{fmtDay(r.created_at, lang)}</p>
              <span className="sr-only">{t('rev.of5', { n: r.rating })}</span>
            </motion.li>
          ))}
        </ul>
      )}
      {items.length > SHOWN && (
        <button type="button" onClick={() => setAll(v => !v)} className="mt-5 text-[13.5px] text-muted underline-offset-4 hover:text-ink hover:underline">
          {all ? t('rev.less') : t('rev.more', { n: items.length - SHOWN })}
        </button>
      )}

      <ReviewForm open={open} onClose={() => setOpen(false)} creator={creator} />
    </section>
  );
}

function ReviewForm({ open, onClose, creator }) {
  const { t, L } = useI18n();
  const { backend } = useAuth();
  const errorText = useErrorText();
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle');         // idle | busy | sent
  const [error, setError] = useState(null);
  const [hover, setHover] = useState(0);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    setState(s => (s === 'sent' ? 'idle' : s));
    const onKey = e => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.style.overflow = prev; };
  }, [open]);

  const set = k => e => { setF(x => ({ ...x, [k]: e.target.value })); setErrors(x => ({ ...x, [k]: null })); setError(null); };

  const submit = async e => {
    e.preventDefault();
    const errs = {};
    if (!f.rating) errs.rating = t('rev.errRating');
    if (!f.name.trim()) errs.name = t('req.errName');
    if (f.body.trim().length < 10) errs.body = t('rev.errBody');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (f.website) { setState('sent'); return; }              // a bot filled the hidden field
    setState('busy');
    try {
      await backend.sendReview(creator.id, f);
      setState('sent');
      setF(empty);
    } catch (err) { setError(errorText(err)); setState('idle'); }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 backdrop-blur-sm md:items-center md:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={onClose} data-lenis-prevent>
          <motion.div role="dialog" aria-modal="true" aria-label={t('rev.write')}
            initial={{ y: 40, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.45, ease }} onClick={e => e.stopPropagation()}
            className="relative max-h-[92svh] w-full max-w-[520px] overflow-y-auto rounded-t-[22px] bg-surface p-5 shadow-lift md:rounded-[22px] md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[24px] font-medium tracking-[-0.02em]">{t('rev.write')}</h2>
                <p className="mt-1 text-[13.5px] text-muted">{t('rev.formSub', { name: L(creator.name) })}</p>
              </div>
              <button type="button" onClick={onClose} aria-label={t('share.close')} className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink">
                <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.5" /></svg>
              </button>
            </div>

            {state === 'sent' ? (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-8 grid justify-items-start gap-4">
                <span className="grid size-12 place-items-center rounded-full bg-available text-white"><CheckIcon className="size-5" /></span>
                <p className="text-[18px] font-medium">{t('rev.sent')}</p>
                <p className="text-[14px] text-muted">{t('rev.sentSub')}</p>
                <button type="button" onClick={onClose} className="mt-2 h-11 rounded-full bg-ink px-6 text-[14px] text-canvas">{t('req.close')}</button>
              </motion.div>
            ) : (
              <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
                <fieldset>
                  <legend className="mb-2 text-[13px] font-medium">{t('rev.rating')}</legend>
                  <div className="flex gap-1" role="radiogroup" aria-label={t('rev.rating')} onPointerLeave={() => setHover(0)}>
                    {[1, 2, 3, 4, 5].map(n => (
                      <button key={n} type="button" role="radio" aria-checked={f.rating === n} aria-label={t('rev.of5', { n })}
                        onPointerEnter={() => setHover(n)} onClick={() => { setF(x => ({ ...x, rating: n })); setErrors(x => ({ ...x, rating: null })); }}
                        className={cn('grid size-10 place-items-center rounded-full transition-[color,transform] hover:scale-110', n <= (hover || f.rating) ? 'text-ink' : 'text-line-2')}>
                        <StarShape className="size-6" />
                      </button>
                    ))}
                  </div>
                  {errors.rating && <p className="mt-1 text-[12.5px] text-danger">{errors.rating}</p>}
                </fieldset>
                <Input compact label={t('req.name')} autoComplete="name" maxLength={60} value={f.name} onChange={set('name')} error={errors.name} />
                <TextArea label={t('rev.body')} placeholder={t('rev.bodyPh')} rows={4} maxLength={1000} value={f.body} onChange={set('body')} error={errors.body} />
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="absolute -left-[9999px] h-0 w-0 opacity-0" aria-hidden />
                <AnimatePresence>{error && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Notice tone="error">{error}</Notice></motion.div>}</AnimatePresence>
                <button type="submit" disabled={state === 'busy'} className="flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[14.5px] font-medium text-canvas transition-opacity hover:opacity-90 disabled:opacity-60">
                  {state === 'busy' ? <Spinner /> : t('rev.send')}
                </button>
                <p className="text-center text-[12px] text-muted">{t('rev.note')}</p>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
