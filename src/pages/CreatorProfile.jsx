import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { hasCalendar } from '../lib/plans';
import { useRouter } from '../lib/router';
import { useScrollTo } from '../lib/smooth';
import { useCatalog } from '../data/store';
import ProfileHero, { Availability } from '../components/profile/ProfileHero';
import ContactCard from '../components/profile/ContactCard';
import { PackagesPanel, PhotosPanel, TabBar, TabPanel } from '../components/profile/PortfolioTabs';
import CreatorCard from '../components/CreatorCard';
import RequestForm from '../components/profile/RequestForm';
import Reviews from '../components/profile/Reviews';
import BusyCalendar from '../components/profile/BusyCalendar';
import { PLANS } from '../lib/plans';
import SpecularButton from '../components/motion/SpecularButton';
import NotFound from '../components/NotFound';
import { SectionHead } from '../components/Reveal';
import { money } from '../lib/util';
import { roleLabel } from '../lib/role';

/**
 * photohub.ge/<slug> (or #creator-<slug>) — a creator's own page.
 * Hero → (portfolio tabs | sticky contact card) → similar creators.
 * On phones the contact card sits after the hero and a booking bar
 * slides up once you scroll past it.
 */
export default function CreatorProfile({ slug, onHome }) {
  const { t, L, lang } = useI18n();
  const { navigate } = useRouter();
  const scrollTo = useScrollTo();
  const { creators: CREATORS, creatorBySlug, track, loaded } = useCatalog();
  const creator = creatorBySlug(slug);
  const { user } = useAuth();
  // The photographer looking at their own page sees it as a visitor would, with a way back.
  const mine = !!user && creator?.fromDb && creator.id === user.id;
  const [tab, setTab] = useState('photos');
  const [highlight, setHighlight] = useState(false);
  const [showBar, setShowBar] = useState(false);
  const [request, setRequest] = useState({ open: false, pkg: null, date: null });
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', v => setShowBar(v > 900));

  useEffect(() => { setTab('photos'); }, [slug]);

  useEffect(() => {
    if (!creator) return;
    document.title = `${L(creator.name)} · ${roleLabel(t, creator)} | ${t('meta.title').split(' · ')[0]}`;
  }, [creator, L, t]);

  const similar = useMemo(() => {
    if (!creator) return [];
    const score = c => (c.city === creator.city ? 2 : 0) + (c.role === creator.role ? 1 : 0) + (c.available ? 0.5 : 0);
    return CREATORS.filter(c => c !== creator).sort((a, b) => score(b) - score(a)).slice(0, 4);
  }, [creator, CREATORS]);

  // count one view per visit to a live database profile
  const viewed = creator?.fromDb && !creator.preview && !mine ? creator.id : null;
  useEffect(() => { if (viewed) track({ fromDb: true, id: viewed }, 'view'); }, [viewed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!creator) {
    // Real profiles arrive from the database a moment after the page opens.
    if (!loaded) return <div className="min-h-[100svh]" />;
    return <NotFound title={t('profile.notFound')} />;
  }

  const counts = {
    photos: creator.works.filter(w => w.kind === 'photo').length,
  };

  // Pro and Max photographers take requests through a form; the rest by phone and messages.
  const canRequest = creator.fromDb && !creator.preview && !!PLANS[creator.plan]?.requests;
  const openRequest = (pkg, date) => setRequest({ open: true, pkg: pkg ?? null, date: date ?? null });

  const book = pkg => {
    if (canRequest) { openRequest(pkg?.id ? pkg : null); return; }
    scrollTo('#contact', -110);
    setHighlight(true);
    setTimeout(() => setHighlight(false), 1800);
  };
  // Arrived from "Contact" in the photo viewer: open the request form or point at the contacts.
  const wantsContact = (() => { try { return sessionStorage.getItem('photohub:contact') === slug; } catch { return false; } })();
  if (wantsContact) {
    try { sessionStorage.removeItem('photohub:contact'); } catch { /* ignore */ }
    setTimeout(() => book(null), 600);
  }
  const choosePackages = () => {
    setTab('packages');
    scrollTo('#portfolio', -90);
  };

  return (
    <>
      {(creator.preview || mine) && (
        <div className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-3">
          <p className="flex max-w-full items-center gap-2.5 rounded-full border border-line bg-surface/95 py-1.5 pl-3.5 pr-1.5 text-[12px] leading-tight shadow-lift backdrop-blur-md md:gap-3 md:py-2 md:pl-4 md:pr-2 md:text-[13px]">
            <span className="rec-dot" aria-hidden />
            {t(creator.preview ? 'studio.previewBanner' : 'profile.ownerBar')}
            <SpecularButton size="sm" variant="ghost" className="shrink-0" onClick={() => navigate('/studio')}>{t('studio.backToStudio')}</SpecularButton>
          </p>
        </div>
      )}
      {/* their own page: the back button returns to their studio */}
      <ProfileHero creator={creator} onBack={mine ? () => navigate('/studio') : () => onHome('#creators')} backLabel={mine ? t('profile.backToMine') : undefined} />

      {/* Phones: photos first, then the full contact card, then calendar and reviews.
          Computers: the contact card stays beside everything, sticky. */}
      <div className="container-x mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-14 lg:gap-y-0">
        <div id="portfolio" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <TabBar tab={tab} onChange={setTab} counts={counts} />
          <AnimatePresence mode="wait" initial={false}>
            {tab === 'photos' && <TabPanel id="photos"><PhotosPanel creator={creator} /></TabPanel>}
            {tab === 'packages' && <TabPanel id="packages"><PackagesPanel creator={creator} onBook={book} /></TabPanel>}
          </AnimatePresence>
        </div>

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-24">
            <ContactCard creator={creator} onBook={choosePackages} onRequest={canRequest ? () => openRequest() : null} highlight={highlight} />
          </div>
        </div>

        <div className="-mt-10 min-w-0 empty:hidden lg:col-start-1 lg:row-start-2 lg:mt-0">
          {!creator.preview && hasCalendar(creator) && <BusyCalendar creator={creator} onPick={canRequest ? day => openRequest(null, day) : null} />}
          {creator.fromDb && !creator.preview && <Reviews creator={creator} />}
        </div>
      </div>

      <section className="border-t border-line py-24 md:py-32">
        <SectionHead index="→" title={t('similar.title')} sub={t('similar.sub')} />
        <ul className="container-x grid grid-cols-1 gap-4 [perspective:1200px] sm:grid-cols-2 xl:grid-cols-4">
          {similar.map(c => <li key={c.slug}><CreatorCard creator={c} /></li>)}
        </ul>
      </section>

      {canRequest && <RequestForm open={request.open} pkg={request.pkg} date={request.date} creator={creator} onClose={() => setRequest(r => ({ ...r, open: false }))} />}

      {/* phone booking bar */}
      <AnimatePresence>
        {showBar && !creator.preview && (
          <motion.div
            initial={{ y: '120%' }}
            animate={{ y: 0 }}
            exit={{ y: '120%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-between gap-3 rounded-full border border-line bg-surface/95 py-2 pl-4 pr-2 shadow-lift backdrop-blur-md lg:hidden"
          >
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-medium">{L(creator.name)}</span>
              <span className="block text-[11px] text-muted">{t('spot.rate', { n: money(creator.rate, lang) })}</span>
            </span>
            <SpecularButton size="sm" dot onClick={() => book()}>{t(canRequest ? 'req.button' : 'contact.title')}</SpecularButton>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export { Availability };
