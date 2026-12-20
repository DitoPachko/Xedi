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
  ['#stories', 'nav.stories'],
  ['#work', 'nav.work'],
  ['#creators', 'nav.creators'],
];

const morph = { type: 'spring', stiffness: 240, damping: 30, mass: 0.9 };

/**
 * Full-width bar at the top of the page that morphs into a floating pill
 * once you scroll. The morph is a Framer layout animation (FLIP transforms);
 * children opt into `layout="position"` so they glide instead of stretching.
 */
export default function Navbar({ onSearch, onSection }) {
  const { t, brand } = useI18n();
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
    setMenuOpen(false);
    onSection(href);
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
            compact ? 'max-w-[860px] py-2 pl-5 pr-2' : 'max-w-[1600px] px-[clamp(4px,2.6vw,40px)] py-3',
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

          <motion.a layout="position" transition={morph} href="#top" onClick={e => go('#top', e)} className="flex items-center gap-2.5" aria-label={brand}>
            <Mark />
            <span className="text-[19px] font-semibold leading-none tracking-[-0.02em]">{brand}</span>
          </motion.a>

          <motion.ul layout="position" transition={morph} className="hidden items-center md:flex" onPointerLeave={() => setHovered(null)}>
            {LINKS.map(([href, key]) => (
              <li key={href} className="relative">
                <a
                  href={href}
                  onClick={e => go(href, e)}
                  onPointerEnter={() => setHovered(href)}
                  className="relative z-10 block px-4 py-2 text-[14px] text-ink/80 transition-colors hover:text-ink"
                >
                  {t(key)}
                </a>
                {hovered === href && (
                  <motion.span layoutId="nav-hover" transition={{ type: 'spring', stiffness: 400, damping: 34 }} className="absolute inset-0 rounded-full bg-surface-2" />
                )}
              </li>
            ))}
          </motion.ul>

          <motion.div layout="position" transition={morph} className="flex items-center gap-1.5 sm:gap-2">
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
    <button type="button" onClick={() => navigate('#shortlist')} aria-label={`${t('nav.shortlist')} (${slugs.length})`} className="relative grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-surface-2">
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

/** Log in, or — when signed in — a pill with the creator's face that opens the Studio. */
function AccountButton() {
  const { t } = useI18n();
  const { user, profile } = useAuth();
  const { navigate } = useRouter();
  if (user === undefined) return <span className="block h-9 w-20" />;
  if (!user) return <SpecularButton size="sm" onClick={() => navigate('#login')}>{t('nav.login')}</SpecularButton>;
  const admin = profile?.is_admin;
  return (
    <SpecularButton size="sm" variant="ghost" className="!pl-1.5" onClick={() => navigate(admin ? '#admin' : '#studio')}>
      <span className="grid size-6 place-items-center overflow-hidden rounded-full bg-surface-2 text-[10px]">
        {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="size-full object-cover" /> : (profile?.name_en || profile?.name_ka || user.email || '?')[0].toUpperCase()}
      </span>
      {t(admin ? 'nav.admin' : 'nav.studio')}
    </SpecularButton>
  );
}

export function Mark({ className = 'size-[17px]' }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden>
      <path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="1.6" fill="var(--accent)" />
    </svg>
  );
}

function IconButton({ label, children, ...rest }) {
  return (
    <button type="button" aria-label={label} className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-surface-2" {...rest}>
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
  return (
    <button type="button" aria-label={label} aria-expanded={open} onClick={onClick} className="grid size-9 place-items-center rounded-full bg-ink text-canvas md:hidden">
      <span className="relative block h-[9px] w-[16px]">
        <motion.span className="absolute left-0 top-0 h-[1.5px] w-full rounded bg-current" animate={open ? { y: 4, rotate: 45 } : { y: 0, rotate: 0 }} />
        <motion.span className="absolute bottom-0 left-0 h-[1.5px] w-full rounded bg-current" animate={open ? { y: -3.5, rotate: -45 } : { y: 0, rotate: 0 }} />
      </span>
    </button>
  );
}

/** Mobile menu: links pop in as tactile pills with springy stagger. */
function BubbleMenu({ open, onNavigate, onClose }) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = e => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const { user, profile } = useAuth();
  const items = [...LINKS, user ? [profile?.is_admin ? '#admin' : '#studio', profile?.is_admin ? 'nav.admin' : 'nav.studio'] : ['#signup', 'nav.join']];
  const accent = href => href === '#signup' || href === '#studio' || href === '#admin';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex flex-col justify-between bg-canvas px-5 pb-8 pt-28 md:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { delay: 0.15 } }}
          data-lenis-prevent
        >
          <ul className="flex flex-col items-start gap-3">
            {items.map(([href, key], i) => (
              <motion.li
                key={href}
                initial={{ scale: 0.4, opacity: 0, rotate: i % 2 ? 4 : -4 }}
                animate={{ scale: 1, opacity: 1, rotate: 0, transition: { type: 'spring', stiffness: 300, damping: 18, delay: 0.05 + i * 0.06 } }}
                exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.15, delay: (items.length - i) * 0.03 } }}
                style={{ originX: 0 }}
              >
                <a
                  href={href}
                  onClick={e => onNavigate(href, e)}
                  className={cn(
                    'inline-flex items-center gap-3 rounded-full px-7 py-4 text-[28px] font-medium tracking-[-0.02em] shadow-card',
                    accent(href) ? 'bg-ink text-canvas' : 'border border-line bg-surface',
                  )}
                >
                  {accent(href) && <span className="rec-dot" aria-hidden />}
                  {t(key)}
                </a>
              </motion.li>
            ))}
          </ul>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.3 } }} exit={{ opacity: 0 }} className="flex items-center justify-between">
            <LangToggle className="menu" />
            {!user && <SpecularButton variant="ghost" onClick={e => onNavigate('#login', e)}>{t('nav.login')}</SpecularButton>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
