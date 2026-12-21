import { motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { BRAND } from '../lib/brand';
import { cn } from '../lib/util';
import { LEGAL, LEGAL_UPDATED } from '../data/legal';

const ease = [0.16, 1, 0.3, 1];
const PAGES = ['about', 'terms', 'privacy'];
const MONTHS_KA = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];

function fmtDate(iso, lang) {
  const d = new Date(`${iso}T12:00:00`);
  if (lang === 'ka') return `${d.getDate()} ${MONTHS_KA[d.getMonth()]}, ${d.getFullYear()}`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** #about, #terms, #privacy — one quiet reading layout for all three. */
export default function Legal({ page }) {
  const { t, L, lang } = useI18n();
  const doc = LEGAL[page] ?? LEGAL.about;

  return (
    <div className="container-x pb-28 pt-28 md:pt-36">
      <nav aria-label={t('footer.about')} className="mb-12 flex flex-wrap gap-1.5">
        {PAGES.map(p => (
          <a
            key={p}
            href={`#${p}`}
            aria-current={p === page ? 'page' : undefined}
            className={cn('relative rounded-full px-4 py-2 text-[13.5px] transition-colors', p === page ? 'text-canvas' : 'text-muted hover:text-ink')}
          >
            {p === page && <motion.span layoutId="legal-pill" transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-full bg-ink" />}
            <span className="relative">{L(LEGAL[p].title)}</span>
          </a>
        ))}
      </nav>

      <motion.article
        key={`${page}-${lang}`}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease }}
      >
        {/* The title spans the full width so long words like კონფიდენციალურობა stay large;
            the size only shrinks when the longest word would not fit (~0.82em per bold capital). */}
        <div className="[container-type:inline-size]">
          <h1
            className="pb-[0.12em] font-medium leading-[1]"
            style={{ fontSize: `min(clamp(2.4rem, 1.4rem + 3.6vw, 4.5rem), calc(100cqi / ${(longestWord(L(doc.title)) * 0.82).toFixed(2)}))` }}
          >
            {L(doc.title)}
          </h1>
        </div>

        <div className="mt-8 grid gap-12 lg:mt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <header className="lg:sticky lg:top-32 lg:self-start">
          <p className="max-w-[38ch] text-[17px] leading-relaxed text-muted">{L(doc.lede)}</p>
          <p className="meta mt-8">{t('legal.updated', { date: fmtDate(LEGAL_UPDATED, lang) })}</p>
          {page !== 'about' && <p className="mt-3 max-w-[40ch] text-[12.5px] leading-relaxed text-muted/80">{t('legal.draft')}</p>}
        </header>

        <div className="grid gap-12">
          {doc.sections.map((s, i) => (
            <section key={i} className="grid gap-4 border-t border-line pt-6">
              <h2 className="text-[19px] font-medium tracking-[-0.015em]">{L(s.h)}</h2>
              {L(s.p).map((para, j) => <p key={j} className="max-w-[62ch] text-[15.5px] leading-[1.75] text-ink/85">{para}</p>)}
            </section>
          ))}
          <p className="border-t border-line pt-6 text-[15px] text-muted">
            {t('legal.contact')}{' '}
            <a href={`mailto:${BRAND.email}`} className="text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent">{BRAND.email}</a>
          </p>
        </div>
        </div>
      </motion.article>
    </div>
  );
}

const longestWord = s => Math.max(4, ...String(s).split(/\s+/).map(w => [...w].length));
