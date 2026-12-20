import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useLenis } from '../lib/smooth';
import { profileHref, useRouter } from '../lib/router';
import { pad } from '../lib/util';
import { exifLine } from '../lib/backend/exif';
import SpecularButton from './motion/SpecularButton';

const LightboxContext = createContext(() => {});
export const useLightbox = () => useContext(LightboxContext);

/**
 * open(items, index, { shared }) — `shared: true` makes the photo grow out of
 * its feed card via a Framer layoutId shared-element transition.
 */
export function LightboxProvider({ children }) {
  const [state, setState] = useState(null);
  const open = useCallback((items, index, opts = {}) => {
    setState({ items, index, dir: 0, sharedId: opts.shared ? items[index].id : null });
  }, []);
  const close = useCallback(() => setState(null), []);
  const step = useCallback(d => setState(s => {
    if (!s || s.items.length < 2) return s;
    const n = s.items.length;
    return { ...s, index: (s.index + d + n) % n, dir: d };
  }), []);

  return (
    <LightboxContext.Provider value={open}>
      {children}
      <AnimatePresence>{state && <Lightbox key="lb" state={state} onClose={close} onStep={step} />}</AnimatePresence>
    </LightboxContext.Provider>
  );
}

const slide = {
  enter: d => ({ opacity: 0, x: d * 80 }),
  center: { opacity: 1, x: 0 },
  exit: d => ({ opacity: 0, x: d * -80 }),
};

function Lightbox({ state, onClose, onStep }) {
  const { t, L } = useI18n();
  const { navigate } = useRouter();
  const lenis = useLenis();
  const closeRef = useRef(null);
  const { items, index, dir, sharedId } = state;
  const item = items[index];
  const ar = item.w / item.h;

  useEffect(() => {
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    const prev = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      lenis?.start();
      document.documentElement.style.overflow = '';
      prev?.focus?.({ preventScroll: true });
    };
  }, [lenis]);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onStep(1);
      if (e.key === 'ArrowLeft') onStep(-1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose, onStep]);

  // preload neighbours
  useEffect(() => {
    [index + 1, index - 1].forEach(i => {
      const it = items[(i + items.length) % items.length];
      if (it?.kind === 'photo') { const im = new Image(); im.src = it.src; }
    });
  }, [index, items]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={L(item.title)}
      data-lenis-prevent
      className="fixed inset-0 z-[90] flex flex-col"
    >
      <motion.div className="absolute inset-0 bg-canvas" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} />

      <motion.div className="container-x relative flex h-16 items-center justify-between" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.15 } }} exit={{ opacity: 0 }}>
        <span className="meta">{pad(index + 1)} / {pad(items.length)}</span>
        <button ref={closeRef} type="button" onClick={onClose} className="flex items-center gap-2 rounded-full px-3 py-2 text-[13px] text-muted transition-colors hover:text-ink">
          {t('lb.close')}
          <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden><path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.3" /></svg>
        </button>
      </motion.div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 md:px-24" onClick={e => e.target === e.currentTarget && onClose()}>
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={item.id}
            layoutId={item.id === sharedId ? `media-${item.id}` : undefined}
            custom={dir}
            variants={item.id === sharedId && dir === 0 ? undefined : slide}
            initial={item.id === sharedId && dir === 0 ? false : 'enter'}
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 220, damping: 30 }}
            drag={items.length > 1 ? 'x' : false}
            dragSnapToOrigin
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.x < -80 || info.velocity.x < -500) onStep(1);
              else if (info.offset.x > 80 || info.velocity.x > 500) onStep(-1);
            }}
            className="relative overflow-hidden rounded-[8px] bg-surface-2 shadow-lift"
            style={{ aspectRatio: `${item.w} / ${item.h}`, width: `min(100%, calc((100svh - 210px) * ${ar}))` }}
          >
            <img src={item.src} alt={L(item.title)} draggable="false" className="h-full w-full object-cover" />
          </motion.div>
        </AnimatePresence>

        {items.length > 1 && (
          <>
            <NavArrow dir={-1} label={t('lb.prev')} onClick={() => onStep(-1)} />
            <NavArrow dir={1} label={t('lb.next')} onClick={() => onStep(1)} />
          </>
        )}
      </div>

      <motion.div
        className="container-x relative flex min-h-[104px] items-center justify-between gap-6 py-5"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0, transition: { delay: 0.2 } }}
        exit={{ opacity: 0 }}
      >
        <div className="min-w-0">
          <p className="truncate text-[17px] font-medium tracking-[-0.01em]">{L(item.title)}</p>
          <p className="mt-1 text-[13px] text-muted">
            {L(item.creator.name)} · {t(`city.${item.city}`)} · {item.categories.map(c => t(`cat.${c}`)).join(', ')}
          </p>
          {item.exif && <p className="mt-1.5 truncate font-mono text-[11.5px] text-muted/90" title={t('exif.title')}><ApertureIcon />{exifLine(item.exif)}</p>}
        </div>
        <SpecularButton variant="ghost" size="sm" onClick={() => { onClose(); navigate(profileHref(item.creator.slug)); }}>
          {t('lb.profile')} →
        </SpecularButton>
      </motion.div>
    </motion.div>
  );
}

function ApertureIcon() {
  return (
    <svg viewBox="0 0 16 16" className="mr-1.5 inline size-3 -translate-y-px" aria-hidden>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M8 1.5l2.2 5M14.2 6.3L9 8.6M11.8 13.3L8.6 9M4.6 13.6l1.6-5.3M1.6 7.2l5.5.7" fill="none" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  );
}

function NavArrow({ dir, label, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-ink shadow-card transition-colors hover:border-accent md:grid ${dir < 0 ? 'left-6' : 'right-6'}`}
    >
      <svg viewBox="0 0 16 16" className={`size-4 ${dir < 0 ? 'rotate-180' : ''}`} aria-hidden>
        <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.25" />
      </svg>
    </button>
  );
}
