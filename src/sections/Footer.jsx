import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { BRAND } from '../lib/brand';
import SpecularButton from '../components/motion/SpecularButton';
import { SplitHeading } from '../components/Reveal';
import { CATEGORIES } from '../data/catalog';
import { browseHref } from '../lib/router';

export default function Footer() {
  const { t, lang, brand } = useI18n();
  const { user } = useAuth();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const y = useTransform(scrollYProgress, [0, 1], ['35%', '0%']);

  return (
    <footer id="join" ref={ref} className="relative overflow-hidden border-t border-line pt-24 md:pt-36">
      <div className="container-x grid gap-10 md:grid-cols-[1.3fr_1fr] md:items-end">
        <SplitHeading key={lang} text={t('footer.ask')} className="max-w-[12em] text-[clamp(2.25rem,1.2rem+4vw,5rem)] font-medium leading-[1] tracking-[-0.04em]" />
        <div>
          <p className="max-w-[40ch] text-[16px] leading-relaxed text-muted">{t('footer.askSub')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <SpecularButton as="a" href="#signup" size="lg" dot>{t('nav.join')}</SpecularButton>
            <SpecularButton as="a" href="#login" size="lg" variant="ghost">{t('nav.login')}</SpecularButton>
          </div>
        </div>
      </div>

      <nav aria-label={t('footer.genres')} className="container-x mt-20 border-t border-line pt-8">
        <p className="meta mb-4">{t('footer.genres')}</p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
          {CATEGORIES.map(c => (
            <li key={c}><a href={browseHref(c)} className="text-muted transition-colors hover:text-ink">{t(`browse.who.${c}`)}</a></li>
          ))}
        </ul>
      </nav>

      <div className="container-x mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line py-6 text-[13px] text-muted">
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          <a href="#about" className="transition-colors hover:text-ink">{t('footer.about')}</a>
          {user && <a href="#pricing" className="transition-colors hover:text-ink">{t('footer.pricing')}</a>}
          <a href="#terms" className="transition-colors hover:text-ink">{t('footer.terms')}</a>
          <a href="#privacy" className="transition-colors hover:text-ink">{t('footer.privacy')}</a>
        </nav>
        <a href={`mailto:${BRAND.email}`} className="transition-colors hover:text-ink">{BRAND.email}</a>
        <span className="meta">{t('footer.made')}</span>
      </div>

      <div className="pointer-events-none select-none overflow-hidden" aria-hidden>
        <motion.p style={{ y }} className="font-display whitespace-nowrap text-center text-[clamp(3rem,14vw,17rem)] leading-[1.1] text-ink/[0.07]">
          {brand}
        </motion.p>
      </div>
      <div className="pb-5" />
    </footer>
  );
}
