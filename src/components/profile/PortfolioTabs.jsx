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
  // The first album is open from the start; the album covers stay above it, so another
  // album is one tap away.
  const current = albums.find(a => a.id === album) ?? albums[0];
  const name = a => (a.title ? L(a.title) : t('album.rest'));
  if (!current) return null;

  return (
    <>
      {albums.length > 1 && (
        <div className="no-scrollbar -mx-[clamp(16px,3.2vw,48px)] mb-8 flex gap-3 overflow-x-auto px-[clamp(16px,3.2vw,48px)] pb-1 md:mb-10" role="tablist" aria-label={t('album.title')}>
          {albums.map(a => {
            const on = a.id === current.id;
            return (
              <button key={a.id} type="button" role="tab" aria-selected={on} onClick={() => setAlbum(a.id)} className="group w-[124px] shrink-0 text-left md:w-[150px]">
                <span className={cn('relative block aspect-[4/5] overflow-hidden rounded-[12px] ring-offset-2 ring-offset-canvas transition-shadow duration-300', on ? 'ring-2 ring-ink' : 'ring-0')} style={{ backgroundColor: a.photos[0]?.tone }}>
                  <FadeImage src={a.photos[0].thumb} className={cn('transition-[transform,opacity] duration-700 ease-out group-hover:scale-[1.04]', !on && 'opacity-80 group-hover:opacity-100')} />
                </span>
                <span className={cn('mt-2 block truncate text-[13.5px]', on ? 'font-medium' : 'text-muted')}>{name(a)}</span>
                <span className="block font-mono text-[11px] text-muted">{a.photos.length}</span>
              </button>
            );
          })}
        </div>
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={current.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
          {/* Editorial opening: one large photo, then the album's name, then the rest. */}
          <AlbumPhoto w={current.photos[0]} className="aspect-[4/5] sm:aspect-[16/10]" onOpen={() => open(current.photos, 0, { shared: true })} label={L(current.photos[0].title)} eager />
          <div className="mb-8 mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-line pb-6 md:mb-10 md:mt-8">
            <h3 className="font-display text-[clamp(1.9rem,1.2rem+2.6vw,3.4rem)] font-medium leading-[1.02] tracking-[-0.035em]">{name(current)}</h3>
            <p className="meta">{[L(creator.name), t('album.count', { n: current.photos.length })].join(' · ')}</p>
          </div>
          <div className="grid grid-flow-dense grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 lg:gap-4">
            {current.photos.slice(1).map((w, k) => {
              const i = k + 1;
              // every sixth photo runs wide, for rhythm
              const wide = k % 6 === 2 && w.w > w.h;
              return (
                <AlbumPhoto key={w.id} w={w} label={L(w.title)} onOpen={() => open(current.photos, i, { shared: true })}
                  className={wide ? 'col-span-2 aspect-[3/2]' : 'aspect-[4/5]'} />
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function AlbumPhoto({ w, label, onOpen, className, eager }) {
  return (
    <motion.button
      type="button"
      layoutId={`media-${w.id}`}
      onClick={onOpen}
      whileTap={{ scale: 0.985 }}
      aria-label={label}
      style={{ borderRadius: 8, backgroundColor: w.tone }}
      className={cn('group relative block w-full cursor-zoom-in overflow-hidden bg-surface-2', className)}
    >
      <FadeImage src={eager ? w.src : w.thumb} className="transition-transform duration-[1200ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.03]" />
    </motion.button>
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
