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
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => { setZoomed(false); }, [index]);
  const contact = () => {
    try { sessionStorage.setItem('photohub:contact', item.creator.slug); } catch { /* private mode */ }
    onClose();
    navigate(profileHref(item.creator.slug));
  };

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
            // Swipe sideways for the next photo, down to close; not while zoomed in.
            drag={zoomed ? false : true}
            dragDirectionLock
            dragSnapToOrigin
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (Math.abs(info.offset.y) > Math.abs(info.offset.x)) {
                if (info.offset.y > 110 || info.velocity.y > 700) onClose();
                return;
              }
              if (items.length < 2) return;
              if (info.offset.x < -80 || info.velocity.x < -500) onStep(1);
              else if (info.offset.x > 80 || info.velocity.x > 500) onStep(-1);
            }}
            className="relative overflow-hidden rounded-[8px] bg-surface-2 shadow-lift"
            style={{ aspectRatio: `${item.w} / ${item.h}`, width: `min(100%, calc((100svh - 210px) * ${ar}))` }}
          >
            <ZoomImage src={item.src} alt={L(item.title)} onZoom={setZoomed} />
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
          <p className="truncate text-[15px] sm:text-[17px] font-medium tracking-[-0.01em]">{L(item.title)}</p>
          <p className="mt-1 truncate text-[13px] text-muted">
            {L(item.creator.name)} · {t(`city.${item.city}`)} · {item.categories.map(c => t(`cat.${c}`)).join(', ')}
          </p>
          {item.exif && <p className="mt-1.5 truncate font-mono text-[11.5px] text-muted/90" title={t('exif.title')}><ApertureIcon />{exifLine(item.exif)}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <SpecularButton variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => { onClose(); navigate(profileHref(item.creator.slug)); }}>
            {t('lb.profile')} →
          </SpecularButton>
          <SpecularButton size="sm" onClick={contact}>{t('lb.contact')}</SpecularButton>
        </div>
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

/**
 * The photo, with zoom: pinch with two fingers, or double-tap / double-click.
 * Zoomed in, one finger (or the mouse) moves the photo around. Transforms are
 * written straight to the element, so zooming never re-renders the viewer.
 */
function ZoomImage({ src, alt, onZoom }) {
  const box = useRef(null);
  const img = useRef(null);
  const v = useRef({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map());
  const pinch = useRef(null);
  const lastTap = useRef(0);

  const apply = (smooth) => {
    const el = img.current; if (!el) return;
    const { s, x, y } = v.current;
    el.style.transition = smooth ? 'transform 300ms cubic-bezier(.16,1,.3,1)' : 'none';
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
  };
  const clamp = () => {
    const r = box.current.getBoundingClientRect();
    const c = v.current;
    c.s = Math.min(4, Math.max(1, c.s));
    const mx = (r.width * (c.s - 1)) / 2, my = (r.height * (c.s - 1)) / 2;
    c.x = Math.min(mx, Math.max(-mx, c.x));
    c.y = Math.min(my, Math.max(-my, c.y));
    if (c.s === 1) { c.x = 0; c.y = 0; }
  };
  const set = (s, x, y, smooth) => {
    const was = v.current.s > 1;
    v.current = { s, x, y }; clamp(); apply(smooth);
    const now = v.current.s > 1;
    if (now !== was) onZoom(now);
  };
  // toggle zoom around a point (in px from the centre)
  const toggleAt = (cx, cy) => {
    if (v.current.s > 1) set(1, 0, 0, true);
    else set(2.5, -cx * 1.5, -cy * 1.5, true);
  };
  const centre = e => {
    const r = box.current.getBoundingClientRect();
    return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
  };

  const down = e => {
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: v.current.s };
    }
    if (v.current.s > 1 || pts.current.size === 2) { e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); }
  };
  const move = e => {
    const p = pts.current.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2 && pinch.current) {
      const [a, b] = [...pts.current.values()];
      const s = pinch.current.s * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d);
      set(s, v.current.x, v.current.y, false);
      e.stopPropagation();
    } else if (v.current.s > 1) {
      set(v.current.s, v.current.x + dx, v.current.y + dy, false);
      e.stopPropagation();
    }
  };
  const up = e => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
    if (e.pointerType === 'touch' && pts.current.size === 0) {
      const now = Date.now();
      if (now - lastTap.current < 280) { toggleAt(...centre(e)); lastTap.current = 0; } else lastTap.current = now;
    }
  };

  useEffect(() => () => onZoom(false), [onZoom]);

  return (
    <div
      ref={box}
      className="absolute inset-0 overflow-hidden"
      style={{ touchAction: 'none', cursor: 'zoom-in' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={e => toggleAt(...centre(e))}
    >
      <img ref={img} src={src} alt={alt} draggable="false" className="h-full w-full object-cover will-change-transform" />
    </div>
  );
}
