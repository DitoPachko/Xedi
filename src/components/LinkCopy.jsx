import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/util';
import { shareNative } from '../lib/native';

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    // Older and in-app browsers: select-and-copy fallback.
    const ta = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.append(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/**
 * A link and a copy icon in one quiet pill. With `share`, phones open their own share sheet
 * (Messenger, Instagram, WhatsApp…); computers copy the link.
 */
export default function LinkCopy({ url, text, share = false, title, className, trailing }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    // phones: the phone's own share menu (in the app too); computers copy
    if (share && await shareNative({ title, url })) return;
    if (await copyText(url)) {
      setDone(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      title={url.replace(/^https?:\/\//, '')}
      className={cn('group inline-flex h-9 min-w-0 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[13px] text-ink/85 transition-colors hover:border-ink/40 hover:text-ink', className)}
    >
      <span className="min-w-0 truncate">{done ? t('profile.copied') : text}</span>
      {/* with `trailing` (an icon of the caller's), that icon stands alone: a tick shows once copied */}
      {trailing ? (
        <span className="flex h-5 shrink-0 items-center border-l border-line pl-2.5 text-ink/80 group-hover:text-ink" aria-hidden>
          {done ? <svg viewBox="0 0 16 16" className="size-4"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg> : trailing}
        </span>
      ) : (
      <span className="relative grid size-4 shrink-0 place-items-center text-muted group-hover:text-ink" aria-hidden>
        <AnimatePresence initial={false} mode="popLayout">
          {done ? (
            <motion.svg key="ok" viewBox="0 0 16 16" className="size-4 text-ink" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
              <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </motion.svg>
          ) : share ? (
            <motion.svg key="share" viewBox="0 0 16 16" className="size-4" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
              <path d="M8 10V2.5M5 5.5l3-3 3 3M3.5 8.5v4a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </motion.svg>
          ) : (
            <motion.svg key="copy" viewBox="0 0 16 16" className="size-4" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
              <rect x="5.5" y="5.5" width="8" height="8" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </motion.svg>
          )}
        </AnimatePresence>
      </span>
      )}
      <span className="sr-only" aria-live="polite">{done ? t('profile.copied') : ''}</span>
    </button>
  );
}
