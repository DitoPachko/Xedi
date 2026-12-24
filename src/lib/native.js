import { Capacitor } from '@capacitor/core';

/**
 * The phone app (App Store, Google Play) runs this same site inside a native shell.
 * - IS_APP: true only there. In the app there is nothing to buy: no prices, no plan
 *   buttons, no payment section (plans are bought on the website; Apple and Google
 *   don't allow pointing to it from the app). Links to /pricing and anything marked
 *   data-pay are hidden by one CSS rule (index.css, .is-app).
 * - startNative(): status bar, splash screen, Android's back button, keyboard.
 *   The plugins load only in the app, so the website never downloads them.
 */
export const IS_APP = Capacitor.isNativePlatform();
export const PLATFORM = Capacitor.getPlatform();               // 'ios' | 'android' | 'web'
/** The website: links the app shares and the return address of sign-up and password emails. */
export const SITE_ORIGIN = 'https://www.photohub.ge';

export async function startNative() {
  if (!IS_APP) return;
  document.documentElement.classList.add('is-app', `is-${PLATFORM}`);
  const [{ App }, { StatusBar, Style }, { SplashScreen }, { Keyboard }] = await Promise.all([
    import('@capacitor/app'), import('@capacitor/status-bar'), import('@capacitor/splash-screen'), import('@capacitor/keyboard'),
  ]);
  // status bar text follows the site's light or dark theme
  const paint = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
  };
  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // Android back button: back through the pages, then leave the app
  try { App.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else App.exitApp(); }); } catch { /* older shell */ }
  Keyboard.setAccessoryBarVisible?.({ isVisible: true }).catch(() => {});
  // the first screen has painted: take the splash away
  requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {}));
}

/** A light tap felt in the hand (a photo set as cover, an item dropped in place). Nothing on the website. */
export async function tap(kind = 'light') {
  if (!IS_APP) return;
  const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
  Haptics.impact({ style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => {});
}

/** The phone's own share menu. Returns false when there is none (the caller copies the link instead). */
export async function shareNative({ title, url }) {
  if (IS_APP) {
    const { Share } = await import('@capacitor/share');
    try { await Share.share({ title, url, dialogTitle: title }); } catch { /* closed */ }
    return true;
  }
  if (navigator.share && matchMedia('(hover: none)').matches) {
    try { await navigator.share({ title, url }); } catch { /* closed */ }
    return true;
  }
  return false;
}
