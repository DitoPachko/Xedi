/**
 * Card → profile: the photographer's picture lifts off the card and lands on the
 * profile's round avatar while the page changes underneath. Plain DOM and the
 * Web Animations API, so it costs nothing until it runs and never blocks a click.
 */
const reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function flyFrom(img) {
  if (!img || reduce() || !img.complete || !img.animate) return;
  const from = img.getBoundingClientRect();
  if (!from.width) return;
  const ghost = document.createElement('img');
  ghost.src = img.currentSrc || img.src;
  ghost.alt = '';
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    objectFit: 'cover', borderRadius: '9px', zIndex: 95, pointerEvents: 'none', margin: 0,
    boxShadow: '0 30px 80px -20px rgba(0,0,0,.45)',
  });
  document.body.appendChild(ghost);
  ghost.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });

  const started = performance.now();
  const land = () => {
    const target = document.querySelector('[data-flight-target]');
    const box = target?.getBoundingClientRect();
    // Measured without its own pop-in scale: the centre, at its real size.
    const size = target?.offsetWidth ?? 0;
    const r = box && { width: size, top: box.top + box.height / 2 - size / 2, left: box.left + box.width / 2 - size / 2 };
    // The new page appears after the old one has faded out; wait for it (at most 1.6 s).
    if (!r?.width || r.top > innerHeight) {
      if (performance.now() - started < 1600) { requestAnimationFrame(land); return; }
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).onfinish = () => ghost.remove();
      return;
    }
    target.style.opacity = '0';
    const a = ghost.animate([
      { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, borderRadius: '9px' },
      { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.width}px`, borderRadius: `${r.width / 2}px` },
    ], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
    a.onfinish = () => {
      target.style.opacity = '';
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).onfinish = () => ghost.remove();
    };
  };
  requestAnimationFrame(land);
}
