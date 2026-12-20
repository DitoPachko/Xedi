import { useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { I18nProvider } from './lib/i18n';
import { ThemeProvider } from './lib/theme';
import { RouterProvider, useRouter } from './lib/router';
import { SmoothScroll, useLenis, useScrollTo } from './lib/smooth';
import { LightboxProvider } from './components/Lightbox';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import CreatorProfile from './pages/CreatorProfile';
import Footer from './sections/Footer';

/**
 * ხედი / Khedi
 * Providers: theme → language → router → Lenis smooth scroll → lightbox.
 * MotionConfig reducedMotion="user" turns transform animations off for
 * people who ask their OS for less motion.
 */
export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <RouterProvider>
          <SmoothScroll>
            <MotionConfig reducedMotion="user">
              <LightboxProvider>
                <Shell />
              </LightboxProvider>
            </MotionConfig>
          </SmoothScroll>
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
    if (route.name === 'home') scrollTo(href);
    else goHome(href);
  }, [route.name, scrollTo, goHome]);

  // scrollTo changes identity every render, so read it through a ref
  const scrollToRef = useRef(scrollTo);
  scrollToRef.current = scrollTo;
  useEffect(() => {
    if (route.name !== 'home' || !pendingAnchor.current) return;
    const anchor = pendingAnchor.current;
    pendingAnchor.current = null;
    setTimeout(() => scrollToRef.current(anchor), 650);
  }, [route]);

  const focusSearch = () => {
    onSection('#work');
    setTimeout(() => document.getElementById('feed-search')?.focus({ preventScroll: true }), route.name === 'home' ? 900 : 1500);
  };

  const resetScroll = () => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
  };

  const key = route.name === 'creator' ? `creator-${route.slug}` : 'home';

  return (
    <>
      <div className="grain" aria-hidden />
      <Navbar onSection={onSection} onSearch={focusSearch} />
      <AnimatePresence mode="wait" onExitComplete={resetScroll}>
        <motion.main
          key={key}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } }}
          exit={{ opacity: 0, y: -12, transition: { duration: 0.28, ease: [0.65, 0, 0.35, 1] } }}
        >
          {route.name === 'creator' ? <CreatorProfile slug={route.slug} onHome={goHome} /> : <Home />}
        </motion.main>
      </AnimatePresence>
      <Footer />
    </>
  );
}
