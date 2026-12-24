import { useEffect, useRef, useState } from 'react';
import { useIsPresent } from 'framer-motion';
import { useCatalog } from '../data/store';

/**
 * The home page's moving photo wall: columns of photos drift endlessly on a tilted plane, each at its
 * own pace, alternating up and down.
 * - Photos come from the photographers on the site, picked once a week (the same all week, a new set
 *   every Monday), taking turns across photographers so many of them show.
 * - The motion is plain CSS on each column (the compositor moves ready layers; no JavaScript per frame),
 *   and it holds still while the page is scrolling or out of view, so it never competes with the scroll.
 * - With too few photos on the site it shows a fixed picture shipped with the site instead.
 */
const MIN_PHOTOS = 12;
const SHAPES = {
  wide: { cols: 8, perCol: 7, max: 48, fallback: '/wall-wide.webp' },
  tall: { cols: 5, perCol: 7, max: 35, fallback: '/wall-tall.webp' },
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

/**
 * This week's photos: photographers in a weekly order, each giving one photo per turn, so every
 * photographer gets an equal share of the wall (with many photographers, as many as fit each show one;
 * with few, someone with only a handful of photos has them shown again rather than being crowded out).
 */
function weeklyPick(creators, max) {
  const rnd = random(weekNumber());
  // sorted first, so the week's order depends only on the week and on who is on the site
  const byId = (a, b) => String(a.id ?? a.slug).localeCompare(String(b.id ?? b.slug));
  const queues = shuffle([...creators].sort(byId), rnd)
    .map(c => shuffle(c.works.filter(w => w.thumb && w.kind !== 'video').sort(byId), rnd))
    .filter(q => q.length);
  const unique = queues.reduce((n, q) => n + q.length, 0);
  const out = [];
  for (let turn = 0; out.length < Math.min(max, Math.max(unique, MIN_PHOTOS)) && queues.length; turn++) {
    for (const q of queues) if (out.length < max) out.push(q[turn % q.length]);
  }
  return { photos: out, unique };
}

/**
 * `photos`: a fixed set to show instead of the week's pick (a profile shows its own albums);
 * `tileClass`: extra classes on each photo.
 */
export default function HeroWall({ className, photos: own, tileClass = '' }) {
  const { creators, loaded } = useCatalog();
  const wrap = useRef(null);
  const [shapeKey] = useState(() => (typeof innerWidth !== 'undefined' && innerWidth < 768 ? 'tall' : 'wide'));
  const shape = SHAPES[shapeKey];
  // Start once the page has painted and settled: the first screen never waits for the wall.
  const [ready, setReady] = useState(false);
  // Leaving the page: drop the wall at once, so the page's fade-out never has to paint it
  // (fading a large tilted, moving layer is what turns the screen black on iPhones).
  const present = useIsPresent();
  useEffect(() => {
    const idle = window.requestIdleCallback ?? (fn => setTimeout(fn, 300));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const id = idle(() => setReady(true), { timeout: 1200 });
    return () => cancel(id);
  }, []);

  // Hold still while scrolling or out of view; resume shortly after the scroll stops.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let visible = true, timer = 0, paused = false;
    const set = p => { if (p !== paused) { paused = p; el.style.setProperty('--wall-play', p ? 'paused' : 'running'); } };
    const onScroll = () => { set(true); clearTimeout(timer); timer = setTimeout(() => visible && set(false), 200); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; set(!visible); });
    io.observe(el);
    addEventListener('scroll', onScroll, { passive: true });
    return () => { io.disconnect(); removeEventListener('scroll', onScroll); clearTimeout(timer); };
  }, []);

  const picked = own ? { photos: own, unique: own.length } : weeklyPick(creators, shape.max);
  const { photos, unique } = picked;
  const enough = own ? unique > 0 : unique >= MIN_PHOTOS;
  // The week's photos go down the columns in turn order (photographer A, B, C…), so each column and
  // each row mixes photographers; every column starts a little further along, so neighbours differ.
  const columns = enough
    ? Array.from({ length: shape.cols }, (_, c) => Array.from({ length: shape.perCol }, (_, k) => photos[(c * shape.perCol + k + c * 2) % photos.length]))
    : [];

  return (
    <div ref={wrap} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden [contain:strict] ${className ?? ''}`}>
      {ready && enough && present && (
        <div className="absolute inset-0 animate-[wall-in_1.4s_ease-out] [perspective:1200px]">
          <div className="absolute left-[-22%] top-[-40%] flex h-[180%] w-[144%] gap-2.5 [transform:rotateX(22deg)_rotateZ(-12deg)]">
            {columns.map((col, c) => (
              <div key={c} className="min-w-0 flex-1 overflow-hidden">
                {/* the column's photos twice over: moving by exactly one set loops without a seam */}
                <div
                  className="flex flex-col gap-2.5 will-change-transform"
                  style={{
                    animationName: 'wall-col',
                    animationDuration: `${48 + ((c * 37) % 5) * 7}s`,
                    animationTimingFunction: 'linear',
                    animationIterationCount: 'infinite',
                    animationDirection: c % 2 ? 'reverse' : 'normal',
                    animationDelay: `${-c * 7}s`,
                    animationPlayState: 'var(--wall-play, running)',
                  }}
                >
                  {[...col, ...col].map((w, i) => (
                    <img key={i} src={w.thumb} alt="" decoding="async" draggable="false" className={`aspect-[4/5] w-full rounded-[6px] bg-[#8080801f] object-cover ${tileClass}`} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {loaded && !enough && !own && (
        <img src={shape.fallback} alt="" decoding="async" className="absolute inset-[-5%] h-[110%] w-[110%] max-w-none animate-[wall-in_1.2s_ease-out,wall-sway_30s_ease-in-out_infinite_alternate] object-cover [animation-play-state:running,var(--wall-play,running)]" />
      )}
    </div>
  );
}
