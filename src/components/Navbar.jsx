import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { useLenis, useScrollTo } from '../lib/smooth';
import { cn } from '../lib/util';
import SpecularButton from './motion/SpecularButton';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { useShortlist } from '../lib/shortlist';
import { Heart } from './ShortlistButton';

const LINKS = [
  ['#work', 'nav.work'],
  ['#creators', 'nav.creators'],
];
// Plans are for photographers, so only signed-in people see the pricing link.
const linksFor = user => (user ? [...LINKS, ['/pricing', 'nav.pricing']] : LINKS);

const morph = { type: 'spring', stiffness: 240, damping: 30, mass: 0.9 };

/**
 * Full-width bar at the top of the page that morphs into a floating pill
 * once you scroll. The morph is a Framer layout animation (FLIP transforms);
 * children opt into `layout="position"` so they glide instead of stretching.
 */
export default function Navbar({ onSearch, onSection }) {
  const { t, brand } = useI18n();
  const { user } = useAuth();
  const scrollTo = useScrollTo();
  const lenis = useLenis();
  const { scrollY } = useScroll();
  const [compact, setCompact] = useState(false);
  const [hovered, setHovered] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useMotionValueEvent(scrollY, 'change', v => setCompact(v > 90));

  useEffect(() => {
    if (!lenis) return;
    menuOpen ? lenis.stop() : lenis.start();
  }, [menuOpen, lenis]);

  const go = (href, e) => {
    e?.preventDefault();
    if (!menuOpen) return onSection(href);
    // Smooth scroll is paused while the menu is open; resume it first, or the
    // scroll to the section is ignored.
    setMenuOpen(false);
    lenis?.start();
    requestAnimationFrame(() => onSection(href));
  };

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3">
        <motion.nav
          layout
          transition={morph}
          style={{ borderRadius: compact ? 999 : 14 }}
          className={cn(
            'pointer-events-auto relative flex w-full items-center justify-between gap-3',
            compact ? 'max-w-[940px] py-2 pl-5 pr-2' : 'max-w-[1600px] px-[clamp(4px,2.6vw,40px)] py-3',
          )}
        >
          {/* surface fades in as the bar becomes a pill */}
          <motion.span
            layout
            aria-hidden
            style={{ borderRadius: compact ? 999 : 14 }}
            className="absolute inset-0 -z-10 border border-line bg-surface/90 shadow-lift backdrop-blur-md"
            initial={false}
            animate={{ opacity: compact || menuOpen ? 1 : 0 }}
            transition={{ duration: 0.4 }}
          />

          <motion.a layout="position" transition={morph} href="#top" onClick={e => go('#top', e)} className="flex items-center gap-2 min-[360px]:gap-2.5" aria-label={brand}>
            <Mark />
            <span className="font-display text-[16px] leading-none min-[360px]:text-[19px]">{brand}</span>
          </motion.a>

          <motion.ul layout="position" transition={morph} className="hidden items-center lg:flex" onPointerLeave={() => setHovered(null)}>
            {linksFor(user).map(([href, key]) => (
              <li key={href} className="relative">
                <a
                  href={href}
                  onClick={e => go(href, e)}
                  onPointerEnter={() => setHovered(href)}
                  className={cn('relative z-10 block py-2 text-[14px] text-ink/80 transition-[color,padding] hover:text-ink', compact ? 'px-3' : 'px-4')}
                >
                  {t(key)}
                </a>
                {hovered === href && (
                  <motion.span layoutId="nav-hover" transition={{ type: 'spring', stiffness: 400, damping: 34 }} className="absolute inset-0 rounded-full bg-surface-2" />
                )}
              </li>
            ))}
          </motion.ul>

          <motion.div layout="position" transition={morph} className="flex items-center gap-0.5 min-[360px]:gap-1.5 sm:gap-2">
            <IconButton label={t('nav.search')} onClick={onSearch}>
              <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.3" />
                <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.3" />
              </svg>
            </IconButton>
            <ShortlistLink />
            <div className="hidden sm:block"><LangToggle /></div>
            <ThemeToggle />
            <span className="hidden sm:block"><AccountButton /></span>
            <MenuButton open={menuOpen} onClick={() => setMenuOpen(o => !o)} label={t(menuOpen ? 'nav.close' : 'nav.menu')} />
          </motion.div>
        </motion.nav>
      </header>

      <BubbleMenu open={menuOpen} onNavigate={go} onClose={() => setMenuOpen(false)} />
    </>
  );
}

/** Heart with a live count; the number pops when it changes. */
function ShortlistLink() {
  const { t } = useI18n();
  const { slugs } = useShortlist();
  const { navigate } = useRouter();
  return (
    <button type="button" onClick={() => navigate('/shortlist')} aria-label={`${t('nav.shortlist')} (${slugs.length})`} className="relative grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-surface-2">
      <Heart filled={slugs.length > 0} className={slugs.length ? 'size-[18px] text-accent' : 'size-[18px]'} />
      <AnimatePresence>
        {slugs.length > 0 && (
          <motion.span
            key={slugs.length}
            initial={{ scale: 0.3, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.3, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 20 }}
            className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 font-mono text-[9.5px] text-canvas"
          >
            {slugs.length}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

/** A small person mark for the log-in button. */
function LoginIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-[15px] shrink-0" aria-hidden>
      <circle cx="10" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.8 17c.9-3 3.3-4.6 6.2-4.6s5.3 1.6 6.2 4.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Log in, or — when signed in — a pill with the creator's face that opens the Studio. */
function AccountButton() {
  const { t } = useI18n();
  const { user, profile, alerts } = useAuth();
  const { navigate } = useRouter();
  if (user === undefined) return <span className="block h-9 w-20" />;
  if (!user) return <SpecularButton size="sm" className="!pl-3.5" onClick={() => navigate('/login')}><LoginIcon />{t('nav.login')}</SpecularButton>;
  const admin = profile?.is_admin;
  return (
    <SpecularButton size="sm" variant="ghost" className="!pl-1.5" onClick={() => navigate(admin ? '/admin' : '/studio')}>
      <span className="grid size-6 place-items-center overflow-hidden rounded-full bg-surface-2 text-[10px]">
        {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="size-full object-cover" /> : (profile?.name_en || profile?.name_ka || user.email || '?')[0].toUpperCase()}
      </span>
      {t(admin ? 'nav.admin' : 'nav.profile')}
      {alerts > 0 && <AlertDot n={alerts} label={t(admin ? 'alerts.admin' : 'alerts.requests', { n: alerts })} />}
    </SpecularButton>
  );
}

/** A small red count: new requests, or profiles waiting for review. */
export function AlertDot({ n, label, className }) {
  return (
    <span role="status" aria-label={label} title={label}
      className={cn('inline-grid min-w-[18px] place-items-center rounded-full bg-accent px-1 font-mono text-[10.5px] leading-[18px] text-white', className)}>
      {n > 99 ? '99+' : n}
    </span>
  );
}

export function Mark({ className = 'size-[19px]' }) {
  // the logo: a camera's focus corners, with smaller ones inside in orange
  return (
    <svg viewBox="11 11 42 42" className={className} aria-hidden>
      <path d="M13 23V13h10M41 13h10v10M51 41v10h-10M23 51h-10v-10" fill="none" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M25 29.5V25h4.5M34.5 25h4.5v4.5M39 34.5v4.5h-4.5M29.5 39h-4.5v-4.5" fill="none" stroke="#F28C28" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconButton({ label, children, ...rest }) {
  return (
    <button type="button" aria-label={label} className="grid size-8 place-items-center rounded-full text-ink transition-colors hover:bg-surface-2 min-[360px]:size-9" {...rest}>
      {children}
    </button>
  );
}

export function LangToggle({ className }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t('nav.language')} className={cn('flex rounded-full bg-surface-2 p-[3px] font-mono text-[11px]', className)}>
      {[['ka', 'ქა'], ['en', 'EN']].map(([code, label]) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={cn('relative h-[28px] w-9 rounded-full transition-colors', lang === code ? 'text-ink' : 'text-muted hover:text-ink')}
        >
          {lang === code && (
            <motion.span layoutId={`lang-pill-${className ?? 'nav'}`} transition={{ type: 'spring', stiffness: 500, damping: 36 }} className="absolute inset-0 rounded-full bg-surface shadow-card" />
          )}
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  );
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  return (
    <IconButton label={t('nav.theme')} onClick={toggle} aria-pressed={theme === 'dark'}>
      <motion.svg viewBox="0 0 20 20" className="size-[18px]" animate={{ rotate: theme === 'dark' ? 180 : 0 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }} aria-hidden>
        <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor" />
      </motion.svg>
    </IconButton>
  );
}

function MenuButton({ open, label, onClick }) {
  const { alerts } = useAuth();
  return (
    <button type="button" aria-label={label} aria-expanded={open} onClick={onClick} className="relative grid size-8 place-items-center rounded-full bg-ink text-canvas min-[360px]:size-9 lg:hidden">
      {alerts > 0 && !open && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-accent ring-2 ring-canvas" aria-hidden />}
      <span className="relative block h-[9px] w-[16px]">
        <motion.span className="absolute left-0 top-0 h-[1.5px] w-full rounded bg-current" animate={open ? { y: 4, rotate: 45 } : { y: 0, rotate: 0 }} />
        <motion.span className="absolute bottom-0 left-0 h-[1.5px] w-full rounded bg-current" animate={open ? { y: -3.5, rotate: -45 } : { y: 0, rotate: 0 }} />
      </span>
    </button>
  );
}

/** Mobile menu: a numbered editorial index that slides up line by line. */
function BubbleMenu({ open, onNavigate, onClose }) {
  const { t } = useI18n();
  const { slugs } = useShortlist();

  useEffect(() => {
    if (!open) return;
    const onKey = e => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const { user, profile, alerts, backend } = useAuth();
  const { navigate } = useRouter();
  const items = [
    ...linksFor(user),
    ['/shortlist', 'nav.shortlist', slugs.length || null],
    user ? [profile?.is_admin ? '/admin' : '/studio', profile?.is_admin ? 'nav.admin' : 'nav.profile', alerts || null] : ['/signup', 'nav.join'],
  ];
  const accent = href => href === '/signup' || href === '/studio' || href === '/admin';
  const small = [['/about', 'footer.about'], ['/terms', 'footer.terms'], ['/privacy', 'footer.privacy']];
  const line = i => ({
    hidden: { y: '110%' },
    show: { y: 0, transition: { duration: 0.7, delay: 0.08 + i * 0.06, ease: [0.16, 1, 0.3, 1] } },
    exit: { y: '-110%', transition: { duration: 0.3, delay: i * 0.025, ease: [0.65, 0, 0.35, 1] } },
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex flex-col bg-canvas px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-24 lg:hidden"
          initial={{ clipPath: 'inset(0 0 100% 0)' }}
          animate={{ clipPath: 'inset(0 0 0% 0)', transition: { duration: 0.55, ease: [0.76, 0, 0.24, 1] } }}
          exit={{ clipPath: 'inset(0 0 100% 0)', transition: { duration: 0.45, delay: 0.12, ease: [0.76, 0, 0.24, 1] } }}
          data-lenis-prevent
        >
          <nav aria-label={t('nav.menu')} className="flex-1 overflow-y-auto">
            <ul className="border-t border-line">
              {items.map(([href, key, badge], i) => (
                <li key={href} className="overflow-hidden border-b border-line">
                  <motion.a
                    href={href}
                    onClick={e => onNavigate(href, e)}
                    variants={line(i)}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    className="group flex items-center gap-4 py-4 active:opacity-60"
                  >
                    <span className="meta w-6 shrink-0">{String(i + 1).padStart(2, '0')}</span>
                    <span className={cn('flex-1 font-display text-[clamp(1.6rem,7.4vw,2.3rem)] leading-[1.15]', accent(href) && 'text-accent')}>
                      {t(key)}
                    </span>
                    {badge && <span className="grid h-7 min-w-7 place-items-center rounded-full bg-accent px-2 font-mono text-[12px] text-white">{badge}</span>}
                    <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-muted transition-transform group-active:translate-x-1" aria-hidden><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                  </motion.a>
                </li>
              ))}
            </ul>
            <motion.ul
              className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-muted"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.45 } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              {small.map(([href, key]) => (
                <li key={href}><a href={href} onClick={e => onNavigate(href, e)} className="py-1 transition-colors active:text-ink">{t(key)}</a></li>
              ))}
            </motion.ul>
          </nav>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.4, duration: 0.5, ease: [0.16, 1, 0.3, 1] } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            className="flex items-center justify-between gap-3 border-t border-line pt-5"
          >
            <LangToggle className="menu" />
            {!user && <SpecularButton className="!pl-4" onClick={e => onNavigate('/login', e)}><LoginIcon />{t('nav.login')}</SpecularButton>}
            {user && (
              <button type="button" onClick={() => { onClose(); backend?.signOut().then(() => navigate('')); }} className="h-11 rounded-full border border-line px-5 text-[14px] text-muted transition-colors active:bg-surface-2">
                {t('studio.logout')}
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
