import { motion } from 'framer-motion';
import { glow } from '../../lib/util';

/**
 * AmbientTint — a soft spotlight behind a section that takes on the colour
 * of whatever photo is active (Apple Music / Spotify canvas idea).
 * One pre-rendered layer per tone; switching only animates opacity, so the
 * colour change never triggers a repaint.
 */
export default function AmbientTint({ tones, active, className = '', strength = 0.5 }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}>
      {tones.map((tone, i) => (
        <motion.div
          key={`${tone}-${i}`}
          className="absolute inset-[-20%]"
          style={{
            background: `radial-gradient(50% 45% at 50% 55%, ${glow(tone, strength)}, transparent 70%)`,
          }}
          initial={false}
          animate={{ opacity: i === active ? 1 : 0 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
    </div>
  );
}
