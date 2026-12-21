import { useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { BRAND } from '../lib/brand';
import { INTRO, PLANS, planOf } from '../lib/plans';
import { cn, money } from '../lib/util';
import { CheckIcon } from '../components/Icons';

const ease = [0.16, 1, 0.3, 1];
const spring = { type: 'spring', stiffness: 420, damping: 36 };

/**
 * #pricing — three plans for photographers. Payment is manual for now:
 * the Pro and Studio buttons open an email to us; an admin switches the plan on.
 */
export default function Pricing() {
  const { t, lang } = useI18n();
  const { backend, user, profile } = useAuth();
  const [period, setPeriod] = useState('month');
  const [left, setLeft] = useState(null);

  useEffect(() => {
    let live = true;
    backend?.introLeft?.().then(n => live && setLeft(n)).catch(() => {});
    return () => { live = false; };
  }, [backend]);

  const mine = profile && !profile.is_admin ? planOf(profile) : null;
  const who = profile?.slug ? `${location.origin}${location.pathname}#creator-${profile.slug}` : user?.email ?? '';
  const mail = plan => {
    const name = t(`plan.${plan}`);
    const subject = t('pricing.mailSubject', { plan: name });
    const body = t('pricing.mailBody', { plan: name, period: t(period === 'year' ? 'pricing.yearly' : 'pricing.monthly'), who });
    return `mailto:${BRAND.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const cards = [
    {
      id: 'free',
      features: [
        ['pricing.f.works', { n: PLANS.free.works }],
        ['pricing.f.packages1'],
        ['pricing.f.page'],
        ['pricing.f.counts'],
      ],
      cta: user ? { href: '#studio', label: t('pricing.cta.studio') } : { href: '#signup', label: t('pricing.cta.free') },
    },
    {
      id: 'pro',
      featured: true,
      features: [
        ['pricing.f.works', { n: PLANS.pro.works }],
        ['pricing.f.packages', { n: PLANS.pro.packages }],
        ['pricing.f.page'],
        ['pricing.f.counts'],
        ['pricing.f.review'],
        ['pricing.f.stats', null, true],
        ['pricing.f.requests', null, true],
        ['pricing.f.calendar', null, true],
        ['pricing.f.link', null, true],
      ],
      cta: { href: mail('pro'), label: t('pricing.cta.pro') },
    },
    {
      id: 'studio',
      features: [
        ['pricing.f.seats'],
        ['pricing.f.allPro'],
        ['pricing.f.worksEach', { n: PLANS.studio.works }],
        ['pricing.f.review'],
        ['pricing.f.studioPage', null, true],
      ],
      cta: { href: mail('studio'), label: t('pricing.cta.team') },
    },
  ];

  return (
    <div className="container-x pb-28 pt-32 md:pt-40">
      <header className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="meta mb-5">{t('pricing.kicker')}</motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }}
            className="pb-[0.1em] text-[clamp(2.4rem,1.4rem+3.6vw,4.5rem)] font-medium leading-[1]"
          >
            {t('pricing.title')}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.08, ease }} className="mt-6 max-w-[52ch] text-[17px] leading-relaxed text-muted">
            {t('pricing.lede')}
          </motion.p>
        </div>
        <PeriodToggle period={period} setPeriod={setPeriod} />
      </header>

      <IntroBanner left={left} />

      <LayoutGroup>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {cards.map((c, i) => (
            <PlanCard key={c.id} {...c} period={period} index={i} current={mine?.id === c.id} lang={lang} />
          ))}
        </div>
      </LayoutGroup>

      <section className="mt-24 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <h2 className="text-[clamp(1.6rem,1.2rem+1.4vw,2.4rem)] font-medium leading-[1.05]">{t('pricing.how')}</h2>
        <ol className="grid gap-3">
          {['pricing.how1', 'pricing.how2', 'pricing.how3'].map((k, i) => (
            <motion.li
              key={k}
              initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.6, delay: i * 0.08, ease }}
              className="flex items-baseline gap-5 border-t border-line pt-5 text-[16px] leading-relaxed"
            >
              <span className="font-mono text-[12px] text-muted">0{i + 1}</span>
              <span>{t(k)}</span>
            </motion.li>
          ))}
        </ol>
      </section>

      <section className="mt-24 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <h2 className="text-[clamp(1.6rem,1.2rem+1.4vw,2.4rem)] font-medium leading-[1.05]">{t('pricing.faq')}</h2>
        <div className="border-b border-line">
          {[1, 2, 3, 4, 5].map(n => <Faq key={n} q={t(`pricing.q${n}`)} a={t(`pricing.a${n}`)} />)}
        </div>
      </section>

      <p className="mt-16 text-[14px] text-muted">
        <a href="#terms" className="text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent">{t('footer.terms')}</a>
        {' · '}
        <a href={`mailto:${BRAND.email}`} className="text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent">{BRAND.email}</a>
      </p>
    </div>
  );
}

function PeriodToggle({ period, setPeriod }) {
  const { t } = useI18n();
  return (
    <div className="grid justify-items-start gap-2 lg:justify-items-end">
    <div role="radiogroup" aria-label={t('pricing.kicker')} className="relative flex w-max items-center gap-1 rounded-full border border-line bg-surface-2/60 p-1">
      {['month', 'year'].map(p => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={period === p}
          onClick={() => setPeriod(p)}
          className={cn('relative flex h-10 items-center gap-2 rounded-full px-5 text-[13.5px] transition-colors duration-300', period === p ? 'text-canvas' : 'text-ink/75 hover:text-ink')}
        >
          {period === p && <motion.span layoutId="period" transition={spring} className="absolute inset-0 rounded-full bg-ink shadow-btn" />}
          <span className="relative">{t(p === 'year' ? 'pricing.yearly' : 'pricing.monthly')}</span>
          {p === 'year' && (
            <span className={cn('relative hidden rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors sm:inline', period === p ? 'bg-accent text-white' : 'bg-accent/12 text-accent')}>
              {t('pricing.save')}
            </span>
          )}
        </button>
      ))}
    </div>
    {/* On phones the "2 months free" tag sits under the toggle instead of inside it. */}
    <p className="meta text-accent sm:hidden">{t('pricing.yearly')} — {t('pricing.save')}</p>
    </div>
  );
}

function IntroBanner({ left }) {
  const { t } = useI18n();
  if (left == null) return null;
  const used = INTRO.slots - left;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15, ease }}
      className="mt-12 grid gap-4 rounded-[22px] border border-line bg-surface p-5 shadow-card md:grid-cols-[minmax(0,1fr)_260px] md:items-center md:p-6"
    >
      <div>
        <p className="meta mb-2 flex items-center gap-2"><span className="size-1.5 rounded-full bg-accent" />{t('pricing.introKicker')}</p>
        <p className="text-[clamp(1.05rem,0.95rem+0.4vw,1.3rem)] leading-snug">{left > 0 ? t('pricing.intro') : t('pricing.introGone')}</p>
      </div>
      <div className="grid gap-2">
        <div className="relative h-1.5 overflow-hidden rounded-full bg-line">
          <motion.span className="absolute inset-y-0 left-0 rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${(used / INTRO.slots) * 100}%` }} transition={{ duration: 1.2, delay: 0.3, ease }} />
        </div>
        <p className="meta text-right">{t('pricing.introLeft', { n: left })}</p>
      </div>
    </motion.div>
  );
}

function PlanCard({ id, features, cta, featured, period, index, current, lang }) {
  const { t } = useI18n();
  const plan = PLANS[id];
  const price = plan.price[period];
  const external = cta.href.startsWith('mailto:');
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.1 + index * 0.08, ease }}
      className={cn(
        'relative flex flex-col rounded-[26px] border p-6 md:p-7',
        featured ? 'border-ink bg-ink text-canvas shadow-lift' : 'border-line bg-surface shadow-card',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[22px] font-medium">{t(`plan.${id}`)}</h2>
        {current ? (
          <span className={cn('rounded-full px-3 py-1 text-[11.5px]', featured ? 'bg-canvas text-ink' : 'bg-ink text-canvas')}>{t('pricing.current')}</span>
        ) : featured ? (
          <span className="rounded-full bg-accent px-3 py-1 text-[11.5px] text-white">{t('pricing.popular')}</span>
        ) : null}
      </div>
      <p className={cn('mt-1 text-[13.5px]', featured ? 'text-canvas/65' : 'text-muted')}>{t(`pricing.${id}.for`)}</p>

      <div className="mt-8 flex items-baseline gap-2">
        <span className="relative inline-grid overflow-hidden font-mono text-[clamp(2.6rem,2.2rem+1.4vw,3.4rem)] leading-none tracking-[-0.04em] tabular-nums">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span key={price} initial={{ y: '-60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '60%', opacity: 0 }} transition={{ duration: 0.45, ease }} className="[grid-area:1/1]">
              {money(price, lang)}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className="text-[22px]">₾</span>
        <span className={cn('text-[13.5px]', featured ? 'text-canvas/65' : 'text-muted')}>
          {price === 0 ? t('pricing.forever') : t(period === 'year' ? 'pricing.perYear' : 'pricing.perMonth')}
        </span>
      </div>

      <ul className="mt-8 grid gap-3 text-[14.5px]">
        {features.map(([key, vars, soon]) => (
          <li key={key} className={cn('flex items-start gap-3', soon && (featured ? 'text-canvas/55' : 'text-muted'))}>
            <span className={cn('mt-[3px] grid size-4 shrink-0 place-items-center rounded-full', soon ? 'border border-current opacity-60' : featured ? 'bg-canvas text-ink' : 'bg-ink text-canvas')}>
              {!soon && <CheckIcon className="size-2.5" />}
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2">
              {t(key, vars ?? undefined)}
              {soon && <span className="font-mono text-[10px] uppercase tracking-[0.08em]">{t('pricing.soon')}</span>}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-10">
        <a
          href={cta.href}
          {...(external ? { rel: 'noopener' } : {})}
          className={cn(
            'group flex h-12 items-center justify-center gap-2 rounded-full text-[14px] font-medium transition-transform active:scale-[0.98]',
            featured ? 'bg-canvas text-ink' : 'border border-line bg-surface-2/60 text-ink hover:border-ink',
          )}
        >
          {cta.label}
          <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
        </a>
      </div>
    </motion.article>
  );
}

function Faq({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex w-full items-center justify-between gap-6 py-5 text-left text-[16px]">
        {q}
        <motion.span animate={{ rotate: open ? 45 : 0 }} transition={spring} className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-muted" aria-hidden>
          <svg viewBox="0 0 12 12" className="size-3"><path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="1.4" /></svg>
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }} className="overflow-hidden">
            <p className="max-w-[62ch] pb-6 text-[15px] leading-relaxed text-muted">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
