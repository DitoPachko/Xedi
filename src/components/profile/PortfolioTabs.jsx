import { useRef } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { cn, money } from '../../lib/util';
import { useLightbox } from '../Lightbox';
import WorkCard from '../WorkCard';
import HoloCard from '../motion/HoloCard';
import SpecularButton from '../motion/SpecularButton';
import { CheckIcon, PlayIcon } from '../Icons';

export const TABS = ['photos', 'videos', 'packages'];

/** Sticky tab bar; the underline slides between tabs (shared layoutId). */
export function TabBar({ tab, onChange, counts }) {
  const { t } = useI18n();
  const refs = useRef({});

  const onKeyDown = e => {
    const i = TABS.indexOf(tab);
    const next = e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length] : e.key === 'ArrowLeft' ? TABS[(i - 1 + TABS.length) % TABS.length] : null;
    if (next) { e.preventDefault(); onChange(next); refs.current[next]?.focus(); }
  };

  return (
    <div className="sticky top-[76px] z-30 -mx-[clamp(16px,3.2vw,48px)] border-b border-line bg-canvas/92 px-[clamp(16px,3.2vw,48px)] backdrop-blur-md">
      <div role="tablist" aria-orientation="horizontal" onKeyDown={onKeyDown} className="no-scrollbar flex gap-1 overflow-x-auto">
        {TABS.map(id => {
          const on = tab === id;
          return (
            <button
              key={id}
              ref={el => (refs.current[id] = el)}
              id={`tab-${id}`}
              role="tab"
              type="button"
              aria-selected={on}
              aria-controls={`panel-${id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(id)}
              className={cn('relative flex h-14 shrink-0 items-center gap-2 px-3 text-[14px] transition-colors md:px-4', on ? 'text-ink' : 'text-muted hover:text-ink')}
            >
              {t(`tab.${id}`)}
              {counts[id] != null && <span className="font-mono text-[11px] text-muted">{counts[id]}</span>}
              {on && <motion.span layoutId="tab-underline" transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-accent" />}
            </button>
          );
        })}
      </div>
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
  const photos = creator.works.filter(w => w.kind === 'photo');
  return (
    <LayoutGroup id="profile-photos">
      <div className="columns-2 gap-3 sm:gap-5 lg:columns-3">
        <AnimatePresence initial={false}>
          {photos.map((w, i) => (
            <WorkCard key={w.id} work={w} showCreator={false} onOpen={() => open(photos, i, { shared: true })} />
          ))}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}

export function VideosPanel({ creator }) {
  const { t, L, lang } = useI18n();
  const open = useLightbox();
  const videos = creator.works.filter(w => w.kind === 'video');

  if (!videos.length) {
    return (
      <div className="grid place-items-start gap-2 rounded-[14px] border border-dashed border-line-2 p-8 md:p-12">
        <span className="rec-dot opacity-50" aria-hidden />
        <p className="max-w-[46ch] text-[15px] text-muted">{t('videos.empty', { name: L(creator.name) })}</p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {videos.map((v, i) => <VideoTile key={v.id} video={v} onOpen={() => open(videos, i)} />)}
    </div>
  );
}

/** Plays a muted preview while hovered; opens the full player on click. */
function VideoTile({ video: v, onOpen }) {
  const { t, L, lang } = useI18n();
  const ref = useRef(null);
  const play = () => { const el = ref.current; if (el) { el.currentTime = 0; el.play().catch(() => {}); } };
  const stop = () => ref.current?.pause();

  return (
    <button
      type="button"
      onClick={onOpen}
      onPointerEnter={play}
      onPointerLeave={stop}
      onFocus={play}
      onBlur={stop}
      className="group block text-left"
    >
      <div className="relative aspect-video overflow-hidden rounded-[12px] bg-surface-2 shadow-card">
        <img src={v.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        <video ref={ref} src={v.video.url} muted loop playsInline preload="none" className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[11px] text-on-photo">
          <span className="rec-dot !size-[6px]" aria-hidden />
          {v.video.duration}
        </span>
        <span className="absolute bottom-4 right-4 grid size-12 place-items-center rounded-full bg-on-photo text-[#141413] shadow-lift transition-transform duration-500 group-hover:scale-110" aria-label={t('films.play')}>
          <PlayIcon className="ml-0.5 size-3.5" />
        </span>
      </div>
      <p className="mt-3 text-[15px] font-medium tracking-[-0.01em]">{L(v.title)}</p>
      <p className="mt-0.5 text-[12px] text-muted">{t(`city.${v.city}`)} · {v.categories.map(c => t(`cat.${c}`)).join(', ')}</p>
    </button>
  );
}

export function PackagesPanel({ creator, onBook }) {
  const { t, L, lang } = useI18n();
  return (
    <div className="grid gap-14">
      <section aria-labelledby="pkg-title" hidden={!creator.packages.length}>
        <h2 id="pkg-title" className="sr-only">{t('pkg.title')}</h2>
        <div className="grid gap-4 [perspective:1200px] md:grid-cols-3">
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
                  <h3 className="text-[17px] font-medium">{L(p.name)}</h3>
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

      <section aria-labelledby="gear-title" hidden={!creator.gear.length}>
        <h2 id="gear-title" className="text-[clamp(1.5rem,1.2rem+1vw,2.1rem)] font-medium tracking-[-0.03em]">{t('gear.title')}</h2>
        <dl className="mt-6 grid border-t border-line md:grid-cols-2 md:gap-x-12">
          {creator.gear.map(([group, items]) => (
            <div key={group} className="grid grid-cols-[120px_1fr] gap-4 border-b border-line py-4 md:grid-cols-[140px_1fr]">
              <dt className="meta pt-0.5">{t(`gear.${group}`)}</dt>
              <dd className="grid gap-1 text-[14px]">
                {items.map(item => <span key={item}>{item}</span>)}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
