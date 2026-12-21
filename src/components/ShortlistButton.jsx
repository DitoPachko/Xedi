import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useShortlist } from '../lib/shortlist';
import { cn } from '../lib/util';

export function Heart({ filled, className = 'size-[18px]' }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <path
        d="M10 17s-6.5-3.9-6.5-8.6A3.6 3.6 0 0 1 10 6.1a3.6 3.6 0 0 1 6.5 2.3C16.5 13.1 10 17 10 17z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Heart toggle. `compact` is the round icon used on cards (it sits inside a
 * link, so it stops the click from opening the profile).
 */
export default function ShortlistButton({ creator, compact = false, solid = false, className }) {
  const { t } = useI18n();
  const { has, toggle } = useShortlist();
  const on = has(creator.slug);
  const label = t(on ? 'sl.saved' : 'sl.save');

  const onClick = e => {
    e.preventDefault();
    e.stopPropagation();
    toggle(creator.slug);
  };

  const heart = (
    <span className="relative grid place-items-center">
      <motion.span key={on ? 'on' : 'off'} initial={{ scale: on ? 0.4 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }} className={on ? 'text-accent' : undefined}>
        <Heart filled={on} />
      </motion.span>
      <AnimatePresence>
        {on && (
          <motion.span
            key="burst"
            initial={{ scale: 0.6, opacity: 0.6 }}
            animate={{ scale: 2.2, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="pointer-events-none absolute size-5 rounded-full border border-accent"
          />
        )}
      </AnimatePresence>
    </span>
  );

  if (compact) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        aria-pressed={on}
        aria-label={label}
        title={label}
        whileTap={{ scale: 0.88 }}
        className={cn('grid size-9 place-items-center rounded-full bg-surface/90 text-ink shadow-card backdrop-blur transition-colors hover:text-accent', className)}
      >
        {heart}
      </motion.button>
    );
  }
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      whileTap={{ scale: 0.96 }}
      className={cn('inline-flex h-11 items-center gap-2.5 rounded-full border px-5 text-[14px] font-medium shadow-card transition-colors', on ? 'border-accent/50 bg-accent/5' : solid ? 'border-ink bg-ink text-canvas hover:bg-ink/90' : 'border-line bg-surface hover:border-ink/40', className)}
    >
      {heart}
      {label}
    </motion.button>
  );
}
