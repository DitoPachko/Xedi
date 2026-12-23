import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { shareUrl } from '../../lib/shareCard';
import { cn } from '../../lib/util';

const spring = { type: 'spring', stiffness: 520, damping: 32 };
const order = k => ['idle', 'done', 'failed'].indexOf(k);

/**
 * "Copy link" pill in the profile header: one click puts photohub.ge/<username>
 * on the clipboard. The link icon turns into a drawn check, the label rolls to
 * "Copied" and the pill flashes softly, then everything settles back.
 */
export default function CopyLink({ creator, className }) {
  const { t } = useI18n();
  const [state, setState] = useState('idle');       // idle · done · failed
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const url = shareUrl(creator);
  const onClick = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch {
      // Older browsers and some in-app browsers: select-and-copy fallback.
      const ta = Object.assign(document.createElement('textarea'), { value: url, readOnly: true });
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
    }
    setState(ok ? 'done' : 'failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), ok ? 1800 : 3200);
  };

  const labels = { idle: t('share.copy'), done: t('profile.copied'), failed: t('copyLink.failed') };

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={labels[state]}
      whileTap={{ scale: 0.95 }}
      title={url.replace(/^https?:\/\//, '')}
      className={cn(
        'relative inline-flex h-10 items-center gap-2.5 overflow-hidden rounded-full border px-5 text-[14px] font-medium shadow-card transition-colors duration-300',
        state === 'done' ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface hover:border-ink/40',
        className,
      )}
    >
      {/* soft flash that sweeps across on success */}
      <AnimatePresence>
        {state === 'done' && (
          <motion.span
            key="sweep"
            aria-hidden
            initial={{ x: '-110%' }}
            animate={{ x: '110%' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-y-0 left-0 w-full bg-[linear-gradient(100deg,transparent_20%,rgba(255,255,255,.28)_50%,transparent_80%)]"
          />
        )}
      </AnimatePresence>

      <span className="relative grid size-[18px] place-items-center">
        <motion.svg viewBox="0 0 20 20" className="absolute size-[18px]" aria-hidden initial={false}
          animate={state === 'done' ? { scale: 0.4, opacity: 0, rotate: 40 } : { scale: 1, opacity: 1, rotate: 0 }} transition={spring}>
          <path d="M8.5 11.5a3.2 3.2 0 0 0 4.6.1l2.4-2.4a3.3 3.3 0 0 0-4.7-4.7l-1 1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M11.5 8.5a3.2 3.2 0 0 0-4.6-.1l-2.4 2.4a3.3 3.3 0 0 0 4.7 4.7l1-1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </motion.svg>
        <motion.svg viewBox="0 0 20 20" className="absolute size-[18px]" aria-hidden initial={false}
          animate={state === 'done' ? { scale: 1, opacity: 1 } : { scale: 0.4, opacity: 0 }} transition={spring}>
          <motion.path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
            initial={false} animate={{ pathLength: state === 'done' ? 1 : 0 }} transition={{ duration: state === 'done' ? 0.4 : 0.15, delay: state === 'done' ? 0.08 : 0, ease: 'easeOut' }} />
        </motion.svg>
      </span>

      {/* all labels share one cell, so the pill keeps its width; the active one rolls in */}
      <span className="relative grid overflow-hidden">
        {['idle', 'done', 'failed'].map(k => (
          <motion.span
            key={k}
            aria-hidden={k !== state}
            initial={false}
            animate={k === state ? { y: '0%', opacity: 1 } : { y: order(k) < order(state) ? '-110%' : '110%', opacity: 0 }}
            transition={spring}
            className="whitespace-nowrap [grid-area:1/1]"
          >
            {labels[k]}
          </motion.span>
        ))}
      </span>
      <span className="sr-only" aria-live="polite">{state === 'done' ? t('profile.copied') : ''}</span>
    </motion.button>
  );
}
