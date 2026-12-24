import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { cn } from '../../lib/util';
import { Card, Spinner, useErrorText } from './ui';

const ease = [0.16, 1, 0.3, 1];

/**
 * Hide the page from the site (and show it again). Hiding takes two steps: the button opens
 * a box that says what happens, and the final button only works once the box is ticked.
 * Showing again is one tap.
 */
export function PauseCard({ backend, profile, onSaved, className }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const paused = profile.paused === true;
  const [asking, setAsking] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = async v => {
    setBusy(true); setError(null);
    try { await onSaved(await backend.updateProfile({ paused: v })); setAsking(false); setSure(false); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  return (
    <Card className={cn(paused && 'border-danger/40', className)}>
      <p className="meta">{t('pause.title')}</p>
      <p className="mt-2 flex items-center gap-2 text-[15px] font-medium">
        <span className={cn('size-2 rounded-full', paused ? 'bg-danger' : 'bg-available')} />
        {t(paused ? 'pause.off' : 'pause.on')}
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">{t(paused ? 'pause.offSub' : 'pause.onSub')}</p>
      {paused ? (
        <button type="button" disabled={busy} onClick={() => set(false)} className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[13.5px] font-medium text-canvas shadow-btn">
          {busy && <Spinner className="size-4" />}{t('pause.show')}
        </button>
      ) : !asking ? (
        <button type="button" onClick={() => setAsking(true)} className="mt-4 inline-flex h-10 items-center rounded-full border border-line px-4 text-[13.5px] hover:border-danger/60 hover:text-danger">
          {t('pause.hide')}
        </button>
      ) : null}
      <AnimatePresence initial={false}>
        {!paused && asking && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
            <div className="mt-4 grid gap-3 rounded-xl border border-danger/40 bg-danger/5 p-3.5">
              <p className="text-[13.5px] font-medium">{t('pause.q')}</p>
              <ul className="grid gap-1 text-[12.5px] leading-relaxed text-muted">
                <li>· {t('pause.what1')}</li>
                <li>· {t('pause.what2')}</li>
                <li>· {t('pause.what3')}</li>
              </ul>
              <label className="flex cursor-pointer items-start gap-2.5 text-[13px]">
                <input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--danger)]" />
                {t('pause.sure')}
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!sure || busy} onClick={() => set(true)} className="inline-flex h-10 items-center gap-2 rounded-full bg-danger px-4 text-[13.5px] font-medium text-white transition-opacity disabled:opacity-40">
                  {busy && <Spinner className="size-4" />}{t('pause.yes')}
                </button>
                <button type="button" onClick={() => { setAsking(false); setSure(false); }} className="h-10 rounded-full px-4 text-[13.5px] hover:bg-surface-2">{t('studio.w.no')}</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}
    </Card>
  );
}

/** At the top of the dashboard while the page is hidden: say so, and show it again in one tap. */
export function PausedBanner({ backend, profile, onSaved }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  if (profile.paused !== true) return null;
  return (
    <div className="container-x mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/40 bg-danger/5 px-5 py-4">
        <span className="flex items-center gap-2 text-[14px]"><span className="size-2 rounded-full bg-danger" />{t('pause.banner')}</span>
        <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await onSaved(await backend.updateProfile({ paused: false })); } finally { setBusy(false); } }}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-canvas">{busy && <Spinner className="size-3.5" />}{t('pause.show')}</button>
      </div>
    </div>
  );
}
