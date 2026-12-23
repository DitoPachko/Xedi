import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { cn, money } from '../../lib/util';
import { useLightbox } from '../Lightbox';
import { FadeImage } from '../WorkCard';
import HoloCard from '../motion/HoloCard';
import SpecularButton from '../motion/SpecularButton';
import { CheckIcon } from '../Icons';
import ScrollTabs from '../ScrollTabs';

export const TABS = ['photos', 'packages'];

/** Sticky tab bar: the same pill tabs as Studio. */
export function TabBar({ tab, onChange, counts }) {
  const { t } = useI18n();
  return (
    <div className="sticky top-[72px] z-30 -mx-[clamp(16px,3.2vw,48px)] border-b border-line bg-canvas/92 px-[clamp(16px,3.2vw,48px)] backdrop-blur-md md:top-[76px]">
      <ScrollTabs layoutId="tab-underline" idPrefix="tab-" value={tab} onChange={onChange} label={t('tab.photos')}
        items={TABS.map(id => ({ id, label: t(`tab.${id}`), count: counts[id] ?? undefined }))} />
    </div>
  );
}

export function TabPanel({ id, children }) {
  return (
    <motion.div
      key={id}
      id={`panel-${id}`}
      role="tabpanel"
      aria-labelledby={`tab-${id}`}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="pt-8 md:pt-10"
    >
      {children}
    </motion.div>
  );
}

export function PhotosPanel({ creator }) {
  const open = useLightbox();
  const { t, L } = useI18n();
  const all = creator.works.filter(w => w.kind === 'photo');
  // The profile shows albums only. Albums with at least one photo; their cover is the
  // first. Older photos outside any album gather in "Other photos".
  const listed = (creator.albums ?? [])
    .map(a => ({ ...a, photos: all.filter(w => w.albumId === a.id) }))
    .filter(a => a.photos.length);
  const inAlbums = new Set(listed.flatMap(a => a.photos.map(w => w.id)));
  const rest = all.filter(w => !inAlbums.has(w.id));
  const albums = rest.length ? [...listed, { id: 'rest', title: null, photos: rest }] : listed;
  const [album, setAlbum] = useState(null);
  const current = albums.find(a => a.id === album);
  const name = a => (a.title ? L(a.title) : t('album.rest'));
  const pick = id => {
    setAlbum(id);
    const top = document.getElementById('panel-photos')?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy({ top: top - 150, behavior: 'smooth' });
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {current ? (
        <motion.div key={current.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3 md:mb-8">
            <div className="min-w-0">
              <button type="button" onClick={() => pick(null)} className="group mb-3 inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[13px] transition-colors hover:border-ink">
                <span aria-hidden className="transition-transform duration-300 group-hover:-translate-x-0.5">←</span>{t('album.back')}
              </button>
              <h3 className="font-display text-[clamp(1.5rem,1.1rem+1.4vw,2.25rem)] font-medium leading-tight tracking-[-0.03em]">{name(current)}</h3>
            </div>
            <span className="meta pb-1.5">{t('album.count', { n: current.photos.length })}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 lg:gap-4">
            {current.photos.map((w, i) => (
              <motion.button
                key={w.id}
                type="button"
                layoutId={`media-${w.id}`}
                onClick={() => open(current.photos, i, { shared: true })}
                whileTap={{ scale: 0.98 }}
                aria-label={L(w.title)}
                style={{ borderRadius: 8, backgroundColor: w.tone }}
                className="group relative aspect-[4/5] w-full cursor-zoom-in overflow-hidden bg-surface-2"
              >
                <FadeImage src={w.thumb} className="transition-transform duration-[1200ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" />
              </motion.button>
            ))}
          </div>
        </motion.div>
      ) : (
        <motion.div key="albums" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 md:grid-cols-3 md:gap-y-8 xl:grid-cols-4">
          {albums.map(a => (
            <button key={a.id} type="button" onClick={() => pick(a.id)} className="group min-w-0 text-left">
              <span className="relative block aspect-[4/5] overflow-hidden rounded-[12px] bg-surface-2 shadow-card" style={{ backgroundColor: a.photos[0]?.tone }}>
                <FadeImage src={a.photos[0].thumb} className="transition-transform duration-[1200ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" />
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              </span>
              <span className="mt-3 flex items-baseline justify-between gap-2">
                <span className="truncate text-[14px] font-medium sm:text-[15px]">{name(a)}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted">{a.photos.length}</span>
              </span>
            </button>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PackagesPanel({ creator, onBook }) {
  const { t, L, lang } = useI18n();
  return (
    <div className="grid gap-14">
      <section aria-labelledby="pkg-title" hidden={!creator.packages.length}>
        <h2 id="pkg-title" className="sr-only">{t('pkg.title')}</h2>
        <div className={cn('grid gap-4 [perspective:1200px]', {
          1: 'max-w-[440px]',
          2: 'md:max-w-[900px] md:grid-cols-2',
          3: 'md:grid-cols-3',
          4: 'md:grid-cols-2 xl:grid-cols-4',
        }[Math.min(creator.packages.length, 4)])}>
          {creator.packages.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            >
              <HoloCard
                intensity={p.featured ? 6 : 4}
                className={cn(
                  'flex h-full flex-col rounded-[16px] border p-6 shadow-card md:p-7',
                  p.featured ? 'border-ink bg-ink text-canvas shadow-lift' : 'border-line bg-surface',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <h3 className="font-display text-[17px]">{L(p.name)}</h3>
                  {p.featured && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas/10 px-2.5 py-1 text-[11px]">
                      <span className="rec-dot !size-[5px]" aria-hidden />
                      {t('pkg.popular')}
                    </span>
                  )}
                </div>
                <p className="mt-6 font-mono text-[clamp(2rem,1.6rem+1.2vw,2.75rem)] leading-none tracking-[-0.04em]">
                  {money(p.price, lang)}
                  <span className="ml-1 text-[0.5em]">₾</span>
                </p>
                <dl className={cn('mt-6 grid grid-cols-2 gap-3 border-y py-4 text-[12px]', p.featured ? 'border-canvas/15' : 'border-line')}>
                  <div><dt className={p.featured ? 'text-canvas/60' : 'text-muted'}>{t('pkg.duration')}</dt><dd className="mt-0.5 font-medium">{L(p.time)}</dd></div>
                  <div><dt className={p.featured ? 'text-canvas/60' : 'text-muted'}>{t('pkg.delivery')}</dt><dd className="mt-0.5 font-medium">{L(p.delivery)}</dd></div>
                </dl>
                <ul className="mt-5 grid flex-1 content-start gap-2.5 text-[14px]">
                  {p.items.map(item => (
                    <li key={item.en} className="flex gap-2.5">
                      <CheckIcon className={cn('mt-0.5 size-4 shrink-0', p.featured ? 'text-canvas/70' : 'text-accent')} />
                      {L(item)}
                    </li>
                  ))}
                </ul>
                <SpecularButton
                  variant={p.featured ? 'ghost' : 'quiet'}
                  className={cn('mt-7 w-full', p.featured && '!bg-canvas !text-ink')}
                  onClick={() => onBook(p)}
                >
                  {t('pkg.book')}
                </SpecularButton>
              </HoloCard>
            </motion.div>
          ))}
        </div>
        <p className="meta mt-4">{t('pkg.note')}</p>
      </section>

      <section aria-labelledby="gear-title" hidden={!creator.gear}>
        <div className="grid gap-6 border-t border-line pt-8 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] md:gap-12">
          <h2 id="gear-title" className="text-[clamp(1.5rem,1.2rem+1vw,2.1rem)] font-medium tracking-[-0.03em]">{t('gear.title')}</h2>
          <p className="max-w-[62ch] whitespace-pre-line text-[15.5px] leading-[1.8] text-ink/85">{creator.gear}</p>
        </div>
      </section>
    </div>
  );
}
