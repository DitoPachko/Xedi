import { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '../../lib/util';
import { useI18n } from '../../lib/i18n';

/** Small form kit for the account pages: same tokens as the public site. */

const control =
  'w-full rounded-xl border border-line bg-surface px-4 text-base text-ink placeholder:text-muted/70 shadow-[inset_0_1px_0_rgba(0,0,0,.02)] outline-none transition-[border-color,box-shadow] duration-200 hover:border-line-2 focus:border-ink focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--ink)_8%,transparent)] disabled:opacity-60 md:text-[15px]';

export function Field({ label, hint, error, children, className, htmlFor }) {
  return (
    <div className={cn('grid gap-2', className)}>
      {label && <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink/90">{label}</label>}
      {children}
      <AnimatePresence initial={false} mode="wait">
        {error ? (
          <motion.p key="e" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-[12.5px] text-danger" role="alert">{error}</motion.p>
        ) : hint ? (
          <motion.p key="h" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[12.5px] text-muted">{hint}</motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function Input({ label, hint, error, className, inputClassName, compact, prefix, suffix, ...rest }) {
  const id = useId();
  const input = <input id={id} aria-invalid={!!error || undefined} className={cn(control, compact ? 'h-11' : 'h-12', error && 'border-danger', prefix && 'font-mono', suffix && 'pr-10', inputClassName)}
    style={prefix ? { paddingLeft: `calc(1rem + ${prefix.length}ch)` } : undefined} {...rest} />;
  return (
    <Field label={label} hint={hint} error={error} className={className} htmlFor={id}>
      {prefix || suffix ? (
        <span className="relative block">
          {prefix && <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-base text-muted md:text-[15px]" aria-hidden>{prefix}</span>}
          {input}
          {suffix && <span className="absolute right-4 top-1/2 grid -translate-y-1/2 place-items-center">{suffix}</span>}
        </span>
      ) : input}
    </Field>
  );
}

export function TextArea({ label, hint, error, className, rows = 4, ...rest }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} className={className} htmlFor={id}>
      <textarea id={id} rows={rows} className={cn(control, 'resize-y py-3 leading-relaxed', error && 'border-danger')} {...rest} />
    </Field>
  );
}

export function Select({ label, hint, options, className, compact, ...rest }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} className={className} htmlFor={id}>
      <span className="relative block">
        <select id={id} className={cn(control, compact ? 'h-11' : 'h-12', 'appearance-none pr-10')} {...rest}>
          {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
        <svg viewBox="0 0 12 12" className="pointer-events-none absolute right-4 top-1/2 size-3 -translate-y-1/2 text-muted" aria-hidden>
          <path d="M2 4.5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </span>
    </Field>
  );
}

/** Pill-shaped segmented choice with a sliding indicator. */
export function Segmented({ value, onChange, options, layoutId, className, size = 'md' }) {
  return (
    <div role="radiogroup" className={cn('inline-flex rounded-full bg-surface-2 p-1', className)}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn('relative rounded-full transition-colors', size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-10 px-4 text-[14px]', value === v ? 'text-ink' : 'text-muted hover:text-ink')}
        >
          {value === v && <motion.span layoutId={layoutId} transition={{ type: 'spring', stiffness: 500, damping: 38 }} className="absolute inset-0 rounded-full bg-surface shadow-card" />}
          <span className="relative">{text}</span>
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="group flex items-center gap-3 text-left text-[14px]">
      <span className={cn('relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-300', checked ? 'border-transparent bg-available' : 'border-line bg-surface-2')}>
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 600, damping: 34 }}
          className={cn('absolute top-[3px] size-5 rounded-full bg-surface shadow-card', checked ? 'right-[3px]' : 'left-[3px]')}
        />
      </span>
      {label}
    </button>
  );
}

export function Chip({ active, onClick, children, disabled }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'rounded-full border disabled:opacity-40 disabled:pointer-events-none px-3.5 py-1.5 text-[13px] transition-[background-color,border-color,color] duration-200',
        active ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface text-ink/80 hover:border-line-2 hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}

export function Card({ className, children, ...rest }) {
  return <section className={cn('rounded-[18px] border border-line bg-surface p-5 shadow-card md:p-7', className)} {...rest}>{children}</section>;
}

export function CardTitle({ children, sub }) {
  return (
    <div className="mb-6">
      <h2 className="text-[20px] font-medium tracking-[-0.02em]">{children}</h2>
      {sub && <p className="mt-1 text-[13.5px] text-muted">{sub}</p>}
    </div>
  );
}

export function Spinner({ className = 'size-4' }) {
  return (
    <svg viewBox="0 0 16 16" className={cn('animate-spin', className)} aria-hidden>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="1.6" />
      <path d="M14.5 8A6.5 6.5 0 0 0 8 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Notice({ tone = 'neutral', children, className }) {
  return (
    <div className={cn('rounded-xl border px-4 py-3 text-[13.5px] leading-relaxed', tone === 'error' ? 'border-danger/40 bg-danger/5 text-ink' : 'border-line bg-surface-2/60 text-ink/90', className)} role={tone === 'error' ? 'alert' : undefined}>
      {children}
    </div>
  );
}

/** Maps a backend error to a translated sentence. */
export function useErrorText() {
  const { t } = useI18n();
  return e => {
    const code = e?.code ?? 'network';
    const key = `err.${code}`;
    const s = t(key);
    return s === key ? t('err.network') : s;
  };
}

/** Floating "unsaved changes · Save" pill; shows "Saved" for a moment after. */
export function SaveBar({ dirty, saving, saved, onSave, onReset, error }) {
  const { t } = useI18n();
  const show = dirty || saving || saved || error;
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3"
        >
          <div className="flex items-center gap-3 rounded-full border border-line bg-surface/95 py-2 pl-5 pr-2 shadow-lift backdrop-blur-md">
            <span className={cn('text-[13.5px]', error ? 'text-danger' : 'text-ink/90')}>
              {error ?? (saved && !dirty ? t('studio.saved') : t('studio.unsaved'))}
            </span>
            {dirty && onReset && !saving && (
              <button type="button" onClick={onReset} className="rounded-full px-3 py-1.5 text-[13px] text-muted hover:bg-surface-2 hover:text-ink">{t('admin.cancel')}</button>
            )}
            {(dirty || saving) && (
              <SaveButton onClick={onSave} saving={saving} />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SaveButton({ onClick, saving }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onClick} disabled={saving} className="inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-canvas shadow-btn transition-transform active:scale-[0.97] disabled:opacity-70">
      {saving && <Spinner className="size-3.5" />}
      {t(saving ? 'studio.saving' : 'studio.save')}
    </button>
  );
}

/** Track a draft copy of server data, with dirty detection and save. */
export function useDraft(source, save) {
  const [draft, setDraft] = useStateSafe(source);
  const [state, setState] = useStateSafe({ saving: false, saved: false, error: null });
  const dirty = JSON.stringify(pick(draft, source)) !== JSON.stringify(source);
  const reset = () => setDraft(source);
  const run = async () => {
    setState({ saving: true, saved: false, error: null });
    try {
      await save(draft);
      setState({ saving: false, saved: true, error: null });
      setTimeout(() => setState(s => ({ ...s, saved: false })), 1800);
    } catch (e) {
      setState({ saving: false, saved: false, error: e });
    }
  };
  return { draft, setDraft, set: (k, v) => setDraft(d => ({ ...d, [k]: v })), dirty, reset, save: run, ...state };
}

const pick = (obj, keysFrom) => Object.fromEntries(Object.keys(keysFrom).map(k => [k, obj[k]]));

function useStateSafe(initial) {
  const [v, setV] = useState(initial);
  // re-sync when the server copy changes identity (after a save or reload)
  const key = JSON.stringify(initial);
  useEffect(() => { setV(initial); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [v, setV];
}
