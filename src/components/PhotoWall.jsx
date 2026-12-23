import { useCatalog } from '../data/store';
import { cn } from '../lib/util';

/**
 * A still, tilted wall of the site's photos. Drawn once, never moves (no scroll or frame work),
 * so it can sit behind headings and forms on any device.
 * `first` puts given works at the front (e.g. one photographer's own).
 */
export default function PhotoWall({ count = 24, cols = 6, first = [], className, tileClass }) {
  const { works } = useCatalog();
  const seen = new Set();
  const list = [...first, ...works].filter(w => w?.thumb && w.kind !== 'video' && !seen.has(w.id) && seen.add(w.id)).slice(0, count);
  if (!list.length) return null;
  // repeat to fill the wall when the site has few photos
  const tiles = Array.from({ length: count }, (_, i) => list[i % list.length]);
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden [perspective:1200px]', className)}>
      <div
        className="absolute left-[-25%] top-[-45%] grid h-[190%] w-[150%] gap-2.5 [transform:rotateX(20deg)_rotateZ(-12deg)]"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {tiles.map((w, i) => (
          <span
            key={i}
            className={cn('rounded-[8px]', tileClass)}
            style={{ backgroundColor: w.tone, backgroundImage: `url("${w.thumb}")`, backgroundSize: 'cover', backgroundPosition: 'center' }}
          />
        ))}
      </div>
    </div>
  );
}
