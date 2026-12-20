import { useEffect, useMemo, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useRouter, profileHref, storyHref } from '../lib/router';
import { useCatalog } from '../data/store';
import { useLightbox } from '../components/Lightbox';
import { exifLine } from '../lib/backend/exif';
import { glow, initials } from '../lib/util';
import { ArrowLeftIcon } from '../components/Icons';
import { SplitHeading } from '../components/Reveal';
import SpecularButton from '../components/motion/SpecularButton';
import ShortlistButton from '../components/ShortlistButton';
import ShareSheet, { ShareIcon } from '../components/ShareSheet';
import { useShareCard } from '../lib/useShareCard';

const ease = [0.16, 1, 0.3, 1];

/**
 * Splits a story into rows the way a picture editor would: wide frames run
 * the full width, upright frames are paired, a lone upright sits centred.
 */
function layout(works) {
  const rows = [];
  for (let i = 0; i < works.length; i++) {
    const w = works[i];
    const wide = w.w / w.h >= 1.2;
    if (wide) { rows.push({ type: 'wide', items: [i] }); continue; }
    const n = works[i + 1];
    if (n && n.w / n.h < 1.2) { rows.push({ type: 'pair', items: [i, i + 1] }); i++; continue; }
    rows.push({ type: 'single', items: [i] });
  }
  return rows;
}

/** #story-<id> — a photo story, laid out like a magazine spread. */
export default function Story({ id }) {
  const { t, L, lang } = useI18n();
  const { navigate } = useRouter();
  const { storyById, stories } = useCatalog();
  const open = useLightbox();
  const story = storyById(id);
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 900], [0, 220]);
  const scale = useTransform(scrollY, [0, 900], [1.05, 1.18]);
  const fade = useTransform(scrollY, [0, 500], [1, 0]);

  useEffect(() => {
    if (story) document.title = `${L(story.title)} — ${L(story.creator.name)}`;
  }, [story, L]);

  const rows = useMemo(() => (story ? layout(story.works) : []), [story]);
  const more = useMemo(() => {
    if (!story) return [];
    const same = stories.filter(s => s !== story && s.creator === story.creator);
    return [...same, ...stories.filter(s => s !== story && s.creator !== story.creator)].slice(0, 3);
  }, [story, stories]);
  const [sharing, setSharing] = useState(false);
  const card = useShareCard(story?.creator, story);

  if (!story) {
    return (
      <div className="container-x grid min-h-[70svh] place-content-center justify-items-start gap-6 pt-32">
        <p className="text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-medium tracking-[-0.03em]">{t('stories.notFound')}</p>
        <SpecularButton onClick={() => navigate('')}>{t('profile.home')}</SpecularButton>
      </div>
    );
  }

  const c = story.creator;
  const total = String(story.works.length).padStart(2, '0');

  return (
    <article>
      {/* cover */}
      <header className="relative h-[92svh] min-h-[520px] overflow-hidden">
        <motion.img
          src={story.cover.src}
          alt={L(story.cover.title)}
          style={{ y, scale }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.4, ease }}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/30" />
        <motion.div style={{ opacity: fade }} className="container-x absolute inset-x-0 bottom-0 pb-12 text-on-photo md:pb-16">
          <motion.button
            type="button"
            onClick={() => (history.length > 1 ? history.back() : navigate(''))}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3, duration: 0.6, ease }}
            className="mb-8 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-[13px] backdrop-blur-md transition-colors hover:bg-white/25"
          >
            <ArrowLeftIcon className="size-3.5" />{t('stories.back')}
          </motion.button>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }} className="font-mono text-[11px] uppercase tracking-[0.08em] text-on-photo/75">
            {t('stories.title')} · {t('stories.frames', { n: story.works.length })} · {t(`city.${story.cover.city}`)}
          </motion.p>
          <SplitHeading
            key={lang}
            as="h1"
            text={L(story.title)}
            delay={0.35}
            className="mt-4 max-w-[16em] text-[clamp(2.4rem,1.2rem+5vw,6.5rem)] font-medium leading-[0.98] tracking-[-0.045em]"
          />
        </motion.div>
      </header>

      {/* intro */}
      <div className="relative isolate">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[80svh]" style={{ background: `radial-gradient(45% 50% at 50% 0%, ${glow(story.cover.tone, 0.28)}, transparent 70%)` }} />
        <section className="container-x grid gap-10 py-20 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:py-28">
          <motion.a
            href={profileHref(c.slug)}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease }}
            className="group flex items-center gap-4 self-start"
          >
            <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface text-[16px] font-medium shadow-card">
              {c.avatar ? <img src={c.avatar} alt="" className="size-full object-cover" /> : initials(L(c.name))}
            </span>
            <span>
              <span className="meta block">{t('stories.by')}</span>
              <span className="mt-1 block text-[17px] font-medium transition-colors group-hover:text-accent">{L(c.name)}</span>
              <span className="block text-[13px] text-muted">{t(`role.${c.role}`)} · {t(`city.${c.city}`)}</span>
            </span>
          </motion.a>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, delay: 0.1, ease }}
            className="max-w-[34em] text-[clamp(1.25rem,1rem+1vw,1.85rem)] leading-[1.4] tracking-[-0.015em]"
          >
            {L(story.text)}
          </motion.p>
        </section>
      </div>

      {/* the sequence */}
      <section className="grid gap-[clamp(48px,8vw,120px)] pb-24">
        {rows.map((row, r) => (
          <div
            key={r}
            className={
              row.type === 'wide' ? 'container-x' :
              row.type === 'pair' ? 'container-x grid gap-[clamp(16px,2.5vw,40px)] md:grid-cols-2 md:items-end' :
              'container-x mx-auto max-w-[760px]'
            }
          >
            {row.items.map((i, k) => (
              <Frame key={story.works[i].id} work={story.works[i]} n={i + 1} total={total} delay={k * 0.12}
                onOpen={() => open(story.works, i, { shared: true })} lift={row.type === 'pair' && k === 1} />
            ))}
          </div>
        ))}
      </section>

      {/* end */}
      <section className="border-t border-line">
        <div className="container-x flex flex-wrap items-center justify-between gap-6 py-14">
          <p className="meta">{t('stories.end')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <ShortlistButton creator={c} />
            <button type="button" onClick={() => setSharing(true)} className="inline-flex h-11 items-center gap-2.5 rounded-full border border-line bg-surface px-5 text-[14px] font-medium shadow-card transition-colors hover:border-ink/40">
              <ShareIcon className="size-[18px]" />{t('share.button')}
            </button>
            <ShareSheet open={sharing} onClose={() => setSharing(false)} card={card} />
            <SpecularButton as="a" href={profileHref(c.slug)}>{t('stories.profileCta')} →</SpecularButton>
          </div>
        </div>
        {more.length > 0 && (
          <div className="container-x pb-28">
            <h2 className="text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-medium tracking-[-0.03em]">{t('stories.more')}</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {more.map(s => <li key={s.id}><StoryTile story={s} /></li>)}
            </ul>
          </div>
        )}
      </section>
    </article>
  );
}

function Frame({ work: w, n, total, onOpen, delay, lift }) {
  const { L } = useI18n();
  return (
    <motion.figure
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-8% 0px' }}
      transition={{ duration: 1.1, delay, ease }}
      className={lift ? 'md:mb-[12%]' : undefined}
    >
      <button type="button" onClick={onOpen} className="group block w-full overflow-hidden rounded-[6px] bg-surface-2 shadow-card" style={{ aspectRatio: `${w.w} / ${w.h}` }}>
        <motion.img layoutId={`media-${w.id}`} src={w.src} alt={L(w.title)} loading="lazy" decoding="async"
          className="h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.025]" />
      </button>
      <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="text-[14px]"><span className="mr-3 font-mono text-[11px] text-muted">{String(n).padStart(2, '0')} / {total}</span>{L(w.title)}</span>
        {w.exif && <span className="font-mono text-[11px] text-muted">{exifLine(w.exif)}</span>}
      </figcaption>
    </motion.figure>
  );
}

export function StoryTile({ story: s }) {
  const { t, L } = useI18n();
  return (
    <a href={storyHref(s.id)} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[10px] bg-surface-2 shadow-card">
        <img src={s.cover.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" />
        <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10.5px] text-on-photo">{t('stories.frames', { n: s.works.length })}</span>
      </div>
      <p className="mt-3 text-[16px] font-medium tracking-[-0.01em] transition-colors group-hover:text-accent">{L(s.title)}</p>
      <p className="mt-0.5 text-[13px] text-muted">{L(s.creator.name)}</p>
    </a>
  );
}
