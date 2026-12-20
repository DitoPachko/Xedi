import { motion } from 'framer-motion';

/** Fades and lifts children into view once. */
export function Reveal({ as = 'div', delay = 0, y = 24, className, children }) {
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </Comp>
  );
}

/** Masked word-by-word headline reveal. */
export function SplitHeading({ text, as = 'h2', className, delay = 0, stagger = 0.06 }) {
  const Comp = motion[as];
  const words = text.split(' ');
  return (
    <Comp className={`flex flex-wrap gap-x-[0.24em] ${className ?? ''}`} aria-label={text} initial="hidden" whileInView="show" viewport={{ once: true }}>
      {words.map((w, i) => (
        <span key={`${w}-${i}`} aria-hidden className="block overflow-hidden pb-[0.1em] pr-[0.04em]">
          <motion.span
            className="inline-block will-change-transform"
            variants={{ hidden: { y: '105%' }, show: { y: 0 } }}
            transition={{ duration: 1, delay: delay + i * stagger, ease: [0.16, 1, 0.3, 1] }}
          >
            {w}
          </motion.span>
        </span>
      ))}
    </Comp>
  );
}

export function SectionHead({ index, title, sub, children }) {
  return (
    <div className="container-x mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 md:mb-12">
      <div>
        <Reveal className="meta mb-4 flex items-center gap-3">
          <span>({index})</span>
          <span className="h-px w-10 bg-line-2" />
          <span>{sub}</span>
        </Reveal>
        <SplitHeading text={title} className="text-[clamp(2rem,1.2rem+3.4vw,4.25rem)] font-medium leading-[1.02] tracking-[-0.03em]" />
      </div>
      {children}
    </div>
  );
}
