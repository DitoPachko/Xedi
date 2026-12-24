import { Suspense, lazy, useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { I18nProvider } from './lib/i18n';
import { ThemeProvider } from './lib/theme';
import { RouterProvider, useRouter } from './lib/router';
import { SmoothScroll, useLenis, useScrollTo } from './lib/smooth';
import { LightboxProvider } from './components/Lightbox';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import NotFound from './components/NotFound';
import Footer from './sections/Footer';
import { AuthProvider } from './lib/auth';
import { CatalogProvider } from './data/store';
import { ShortlistProvider } from './lib/shortlist';
import { IS_APP } from './lib/native';

// Account pages load on demand: visitors who only browse never download them.
const loadProfile = () => import('./pages/CreatorProfile');
const loadAuth = () => import('./pages/AuthPage');
const CreatorProfile = lazy(loadProfile);
// Fetch the profile page in the background once the first screen has settled.
if (typeof window !== 'undefined') {
  const warm = () => (window.requestIdleCallback ?? (fn => setTimeout(fn, 1500)))(() => { loadProfile(); loadAuth(); });
  if (document.readyState === 'complete') warm(); else window.addEventListener('load', warm, { once: true });
}
const AuthPage = lazy(loadAuth);
const Studio = lazy(() => import('./pages/Studio'));
const Admin = lazy(() => import('./pages/Admin'));
const Shortlist = lazy(() => import('./pages/Shortlist'));
const Legal = lazy(() => import('./pages/Legal'));
const Pricing = lazy(() => import('./pages/Pricing'));
const Browse = lazy(() => import('./pages/Browse'));
const PAGE_ROUTES = ['/login', '/signup', '/new-password', '/studio', '/admin', '/shortlist', '/about', '/terms', '/privacy', '/pricing'];

/**
 * photohub.ge
 * Providers: theme → language → router → auth → catalogue → Lenis smooth
 * scroll → lightbox.
 * MotionConfig reducedMotion="user" turns transform animations off for
 * people who ask their OS for less motion.
 */
export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <RouterProvider>
          <AuthProvider>
          <CatalogProvider>
          <ShortlistProvider>
          <SmoothScroll>
            <MotionConfig reducedMotion="user">
              <LightboxProvider>
                <Shell />
              </LightboxProvider>
            </MotionConfig>
          </SmoothScroll>
          </ShortlistProvider>
          </CatalogProvider>
          </AuthProvider>
        </RouterProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

function Shell() {
  const { route, navigate } = useRouter();
  const lenis = useLenis();
  const scrollTo = useScrollTo();
  const pendingAnchor = useRef(null);

  /** Go home, then glide to a section once the page has mounted. */
  const goHome = useCallback(anchor => {
    pendingAnchor.current = anchor;
    navigate('');
  }, [navigate]);

  const onSection = useCallback(href => {
    if (PAGE_ROUTES.includes(href)) navigate(href);
    else if (route.name === 'home') scrollTo(href);
    else goHome(href);
  }, [route.name, scrollTo, goHome, navigate]);

  // scrollTo changes identity every render, so read it through a ref
  const scrollToRef = useRef(scrollTo);
  scrollToRef.current = scrollTo;
  useEffect(() => {
    if (route.name !== 'home') return;
    // From a button (goHome) or an address such as /#creators.
    const anchor = pendingAnchor.current ?? (route.anchor ? `#${route.anchor}` : null);
    if (!anchor) return;
    pendingAnchor.current = null;
    // Arriving from another page: jump straight there once the section exists (no long glide over a page still drawing).
    scrollToRef.current(anchor, -88, { instant: true });
  }, [route]);

  const focusSearch = () => {
    onSection('#work');
    setTimeout(() => document.getElementById('feed-search')?.focus({ preventScroll: true }), route.name === 'home' ? 900 : 1500);
  };

  const resetScroll = () => {
    // a pending section jump (goHome) places the page itself
    if (pendingAnchor.current) return;
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const key = route.name === 'browse' ? `browse-${route.cat}-${route.city}` : route.name === 'creator' ? `creator-${route.slug}` : route.name === 'sharedList' ? `list-${route.slugs.join('-')}` : ['login', 'signup', 'reset'].includes(route.name) ? 'auth' : route.name;
  const page = {
    creator: () => <CreatorProfile slug={route.slug} onHome={goHome} />,
    login: () => <AuthPage mode="login" />,
    signup: () => <AuthPage mode="signup" />,
    'new-password': () => <AuthPage mode="newPassword" />,
    reset: () => <AuthPage mode="reset" />,
    studio: () => <Studio />,
    admin: () => <Admin />,
    shortlist: () => <Shortlist />,
    sharedList: () => <Shortlist shared={route.slugs} />,
    about: () => <Legal page="about" />,
    terms: () => <Legal page="terms" />,
    privacy: () => <Legal page="privacy" />,
    pricing: () => (IS_APP ? <Home /> : <Pricing />),   // nothing is bought in the phone app
    browse: () => <Browse cat={route.cat} city={route.city} />,
    notFound: () => <NotFound />,
  }[route.name] ?? (() => <Home />);

  return (
    <>
      <div className="grain-frame" aria-hidden><div className="grain" /></div>
      <Navbar onSection={onSection} onSearch={focusSearch} />
      <AnimatePresence mode="wait" onExitComplete={resetScroll}>
        <motion.main
          key={key}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } }}
          exit={{ opacity: 0, y: -12, transition: { duration: 0.28, ease: [0.65, 0, 0.35, 1] } }}
        >
          <Suspense fallback={<div className="min-h-[100svh]" />}>{page()}</Suspense>
        </motion.main>
      </AnimatePresence>
      {!['login', 'signup', 'reset', 'new-password', 'studio', 'admin'].includes(route.name) && <Footer />}
    </>
  );
}
