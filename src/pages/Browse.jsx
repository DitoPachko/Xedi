import { useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useCatalog } from '../data/store';
import { browseHref } from '../lib/router';
import { CATEGORIES, CITIES } from '../data/catalog';
import { useLightbox } from '../components/Lightbox';
import CreatorCard from '../components/CreatorCard';
import WorkCard from '../components/WorkCard';
import NotFound from '../components/NotFound';
import SpecularButton from '../components/motion/SpecularButton';
import { cn } from '../lib/util';

/** A photographer belongs to a genre by speciality or by any of their photos. */
export const inGenre = (c, cat) => c.role === cat || c.works.some(w => w.categories.includes(cat));

/**
 * Photographers of one genre, optionally in one city: /photographers/wedding/tbilisi.
 * Written for people searching Google ("ქორწილის ფოტოგრაფი თბილისში"), and linked
 * from the footer and from each other.
 */
export default function Browse({ cat, city }) {
  const { t } = useI18n();
  const { user, profile } = useAuth();
  const open = useLightbox();
  const { creators, loaded } = useCatalog();
  const valid = CATEGORIES.includes(cat) && (!city || CITIES.includes(city));

  const inCat = useMemo(() => (valid ? creators.filter(c => inGenre(c, cat)) : []), [creators, cat, valid]);
  const list = city ? inCat.filter(c => c.city === city) : inCat;
  const works = useMemo(() => list.flatMap(c => c.works.filter(w => w.categories.includes(cat)).slice(0, 4)).slice(0, 12), [list, cat]);
  const perCity = c => inCat.filter(x => x.city === c).length;

  const title = city ? t('browse.titleIn', { who: t(`browse.who.${cat}`), city: t(`cityIn.${city}`) }) : t('browse.title', { who: t(`browse.who.${cat}`) });
  useEffect(() => { if (valid) document.title = `${title} | photohub.ge`; }, [title, valid]);

  if (!valid) return <NotFound />;
  if (!loaded) return <div className="min-h-[100svh]" />;

  return (
    <div className="container-x pb-24 pt-32 md:pt-40">
      <nav aria-label={t('browse.crumbs')} className="meta mb-5 flex flex-wrap items-center gap-2">
        <a href="#creators" className="transition-colors hover:text-ink">{t('creators.title')}</a>
        <span aria-hidden>/</span>
        {city ? <a href={browseHref(cat)} className="transition-colors hover:text-ink">{t(`cat.${cat}`)}</a> : <span className="text-ink">{t(`cat.${cat}`)}</span>}
        {city && <><span aria-hidden>/</span><span className="text-ink">{t(`city.${city}`)}</span></>}
      </nav>
      <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="font-display max-w-[16ch] text-[clamp(2.4rem,1.2rem+4.4vw,5.2rem)] font-medium leading-[0.98] tracking-[-0.045em]">
        {title}
      </motion.h1>
      <p className="mt-5 max-w-[52ch] text-[16px] leading-relaxed text-muted">{t('browse.sub', { n: list.length })}</p>

      {/* Cities for this genre, then the other genres. */}
      <div className="no-scrollbar -mx-[clamp(16px,3.2vw,48px)] mt-8 flex gap-2 overflow-x-auto px-[clamp(16px,3.2vw,48px)] pb-1">
        <Pill href={browseHref(cat)} on={!city}>{t('filters.allCities')} <span className="font-mono text-[10.5px] opacity-60">{inCat.length}</span></Pill>
        {CITIES.map(c => <Pill key={c} href={browseHref(cat, c)} on={city === c} dim={!perCity(c)}>{t(`city.${c}`)} <span className="font-mono text-[10.5px] opacity-60">{perCity(c)}</span></Pill>)}
      </div>

      {list.length ? (
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map(c => <CreatorCard key={c.slug} creator={c} />)}
        </div>
      ) : (
        <div className="mt-10 grid justify-items-start gap-5 border-t border-line pt-10">
          <p className="max-w-[48ch] text-[16px] text-muted">{t('browse.empty')}</p>
          <div className="flex flex-wrap gap-3">
            {city && inCat.length > 0 && <SpecularButton as="a" href={browseHref(cat)} variant="ghost">{t('browse.allIn', { cat: t(`cat.${cat}`) })}</SpecularButton>}
            {!user && <SpecularButton as="a" href="/signup" dot>{t('nav.join')}</SpecularButton>}
          </div>
        </div>
      )}

      {works.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display mb-8 text-[clamp(1.6rem,1.2rem+1.4vw,2.4rem)] font-medium tracking-[-0.03em]">{t('browse.works')}</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 lg:grid-cols-3 xl:grid-cols-4">
            {works.map((w, i) => <WorkCard key={w.id} work={w} grid onOpen={() => open(works, i, { shared: true })} />)}
          </div>
        </section>
      )}

      <section className="mt-20 border-t border-line pt-10">
        <h2 className="meta mb-4">{t('browse.other')}</h2>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.filter(c => c !== cat).map(c => <Pill key={c} href={browseHref(c, city)}>{t(`cat.${c}`)}</Pill>)}
        </div>
      </section>
    </div>
  );
}

function Pill({ href, on, dim, children }) {
  return (
    <a href={href} aria-current={on ? 'page' : undefined}
      className={cn('inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13.5px] transition-colors',
        on ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface hover:border-ink', dim && !on && 'opacity-55')}>
      {children}
    </a>
  );
}
