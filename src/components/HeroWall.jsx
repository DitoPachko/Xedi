import { useEffect, useRef, useState } from 'react';
import { useCatalog } from '../data/store';

/**
 * The home page's moving photo wall, built to keep scrolling smooth:
 * - Photos come from the photographers on the site, picked once a week (the same all week, a new set
 *   every Monday), taking turns across photographers so many of them show.
 * - They are drawn once into a single canvas (a tilted grid, transparent between the photos), so the
 *   browser moves one ready picture instead of dozens of tilted photos.
 * - It sways slowly (CSS, done by the compositor) and holds still while the page is scrolling or
 *   out of view, so it never competes with the scroll.
 * - With too few photos on the site it falls back to a fixed picture shipped with the site.
 */
const MIN_PHOTOS = 12;
const SHAPES = {
  wide: { w: 1800, h: 1125, cols: 11, rows: 13, max: 48, fallback: '/wall-wide.webp' },
  tall: { w: 780, h: 1690, cols: 6, rows: 17, max: 36, fallback: '/wall-tall.webp' },
};

/** Weeks since 1970, turning over on Monday. */
const weekNumber = () => Math.floor((Date.now() / 86400000 + 3) / 7);

function random(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** This week's photos: photographers in a weekly order, each giving one photo per turn. */
function weeklyPick(creators, max) {
  const rnd = random(weekNumber());
  // sorted first, so the week's order depends only on the week and on who is on the site
  const byId = (a, b) => String(a.id ?? a.slug).localeCompare(String(b.id ?? b.slug));
  const queues = shuffle([...creators].sort(byId), rnd).map(c => shuffle(c.works.filter(w => w.thumb && w.kind !== 'video').sort(byId), rnd));
  const out = [];
  for (let turn = 0; out.length < max && queues.some(q => q.length > turn); turn++) {
    for (const q of queues) if (q[turn] && out.length < max) out.push(q[turn]);
  }
  return out;
}

const load = src => new Promise(res => {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => res(img);
  img.onerror = () => res(null);
  img.src = src;
});

async function draw(canvas, photos, shape) {
  const { w, h, cols, rows } = shape;
  const imgs = (await Promise.all(photos.map(p => load(p.thumb)))).filter(Boolean);
  if (imgs.length < MIN_PHOTOS) return false;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  // the same tilt as before: a grid wider and taller than the frame, turned and slightly flattened
  const gw = w * 1.5, gh = h * 1.9, gap = w * 0.0065;
  const tw = (gw - gap * (cols - 1)) / cols, th = (gh - gap * (rows - 1)) / rows;
  ctx.translate(w / 2, h / 2);
  ctx.rotate((-12 * Math.PI) / 180);
  ctx.scale(1, 0.94);
  ctx.translate(-gw / 2, -gh / 2);
  const r = Math.min(tw, th) * 0.05;
  for (let i = 0; i < cols * rows; i++) {
    const img = imgs[(i * 7) % imgs.length];
    const x = (i % cols) * (tw + gap), y = Math.floor(i / cols) * (th + gap);
    // crop the photo to fill the tile
    const s = Math.max(tw / img.naturalWidth, th / img.naturalHeight);
    const sw = tw / s, sh = th / s;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, tw, th, r); ctx.clip();
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, tw, th);
    ctx.restore();
  }
  return true;
}

export default function HeroWall({ className }) {
  const { creators, loaded } = useCatalog();
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [shapeKey] = useState(() => (typeof innerWidth !== 'undefined' && innerWidth < 768 ? 'tall' : 'wide'));
  const shape = SHAPES[shapeKey];
  const [mode, setMode] = useState('wait'); // wait → canvas | fallback

  // Draw once the page has settled (never delays the first screen), and again only if this week's set changes.
  const photos = weeklyPick(creators, shape.max);
  const key = photos.map(p => p.id).join(',');
  useEffect(() => {
    if (photos.length < MIN_PHOTOS) { setMode(loaded ? 'fallback' : 'wait'); return; }
    let live = true;
    const idle = window.requestIdleCallback ?? (fn => setTimeout(fn, 300));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const id = idle(() => draw(canvas.current, photos, shape).then(ok => live && setMode(ok ? 'canvas' : 'fallback')), { timeout: 1500 });
    return () => { live = false; cancel(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loaded]);

  // Hold still while scrolling or out of view; resume shortly after the scroll stops.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let visible = true, timer = 0, paused = false;
    const set = p => { if (p !== paused) { paused = p; el.style.setProperty('--wall-play', p ? 'paused' : 'running'); } };
    const onScroll = () => { set(true); clearTimeout(timer); timer = setTimeout(() => visible && set(false), 220); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; set(!visible); });
    io.observe(el);
    addEventListener('scroll', onScroll, { passive: true });
    return () => { io.disconnect(); removeEventListener('scroll', onScroll); clearTimeout(timer); };
  }, []);

  const moving = 'absolute inset-[-5%] h-[110%] w-[110%] max-w-none object-cover animate-[wall-in_1.2s_ease-out,wall-sway_45s_ease-in-out_infinite_alternate] [animation-play-state:running,var(--wall-play,running)]';
  return (
    <div ref={wrap} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden [contain:strict] ${className ?? ''}`}>
      <canvas ref={canvas} className={mode === 'canvas' ? moving : 'hidden'} />
      {mode === 'fallback' && <img src={shape.fallback} alt="" decoding="async" className={moving} />}
    </div>
  );
}
