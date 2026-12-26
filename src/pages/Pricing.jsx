import { useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { BRAND } from '../lib/brand';
import { INTRO, MAX_SEATS, PLANS, SOLD, planOf, rankOf } from '../lib/plans';
import { cn, fmtDay, money } from '../lib/util';
import SpecularButton from '../components/motion/SpecularButton';
import { CheckIcon } from '../components/Icons';
import { Notice, Spinner, useErrorText } from '../components/studio/ui';
import { useScrollTo } from '../lib/smooth';

const ease = [0.16, 1, 0.3, 1];
const spring = { type: 'spring', stiffness: 420, damping: 36 };

/**
 * Look of the three plan cards. To go back to the earlier look, set both to false.
 * compact: smaller cards (padding, price, list, button).
 * standardFirst: on phones the cards go Standard, Pro, Max (instead of Pro on top).
 * maxShine: Max is a soft, slightly dimmed white card with dark details, in both themes.
 * navyPro: the highlighted card is deep blue in both themes (false: black on light, white on dark).
 */
const LOOK = { compact: true, standardFirst: true, navyPro: true, maxShine: true };
const C = LOOK.compact;
// The Max card: a soft white, a little dimmed so it doesn't glare, with dark details, the same in both themes.
const IVORY = { '--ink': '#1B1A18', '--canvas': '#F3F1EC', '--surface': '#E6E3DC', '--surface-2': '#DCD8D0', '--muted': '#69655D', '--line': 'rgba(27,26,24,0.12)', '--line-2': 'rgba(27,26,24,0.2)', '--accent': '#1B1A18', color: '#1B1A18' };
// The deep-blue card: its own ink, paper and accent, the same in light and dark.
const NAVY = { '--ink': '#14224F', '--canvas': '#F3F5FB', '--accent': '#5B85F5', background: 'linear-gradient(165deg, #1D3170 0%, #121C40 70%)', borderColor: 'rgba(120,150,255,0.35)' };

/**
 * /pricing: Standard, Pro and Max, plus Studio for teams. Free is not sold here:
 * it is what a photographer has before paying, and Studio shows its limits.
 * Paid on the Bank of Georgia's page (card, Apple Pay, Google Pay, BOG app);
 * the plan switches on by itself. Studio is arranged by email.
 */
export default function Pricing() {
  const { t, lang } = useI18n();
  const { backend, user, profile } = useAuth();
  const [period, setPeriod] = useState('month');
  const [left, setLeft] = useState(null);
  const [paying, setPaying] = useState(null);
  const [payError, setPayError] = useState(null);
  const [seats, setSeats] = useState(null);
  const errorText = useErrorText();
  // Back from a card the bank refused: this time pay without keeping the card (renewal by hand).
  const [noSave] = useState(() => new URLSearchParams(window.location.search).get('nosave') === '1');
  // "Move to Max" from the dashboard (?to=max): glide down to that plan's card
  const scrollTo = useScrollTo();
  useEffect(() => {
    const to = new URLSearchParams(window.location.search).get('to');
    if (!/^[a-z]+$/.test(to ?? '')) return undefined;
    const id = setTimeout(() => scrollTo(`#plan-${to}`, -96), 700);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Wake the payment server while the photographer reads, so "Buy" answers quickly.
  useEffect(() => { if (user && backend?.startPayment) fetch('/api/pay/create', { method: 'HEAD' }).catch(() => {}); }, [user, backend]);

  useEffect(() => {
    let live = true;
    backend?.introLeft?.().then(n => live && setLeft(n)).catch(() => {});
    return () => { live = false; };
  }, [backend]);
  // Max places left in this photographer's genre.
  const role = profile?.role;
  useEffect(() => {
    let live = true;
    if (role) backend?.maxSeatsLeft?.(role).then(n => live && setSeats(n ?? null)).catch(() => {});
    return () => { live = false; };
  }, [backend, role]);

  const mine = profile && !profile.is_admin ? planOf(profile) : null;

  // Every purchase goes through a short consent step first: terms, privacy, renewal and refunds,
  // with an unticked box the photographer ticks themselves (see Consent below).
  const [ask, setAsk] = useState(null);
  const buy = plan => { setPayError(null); setAsk(plan); };
  const pay = async plan => {
    setAsk(null);
    setPayError(null);
    setPaying(plan);
    try {
      const url = await backend.startPayment(plan, period, { save: !noSave });
      window.location.assign(url);
    } catch (e) {
      setPayError({ plan, text: errorText(e), detail: e?.detail });
      setPaying(null);
    }
  };
  const introOpen = INTRO.slots > 0 && left > 0 && period === 'month' && !profile?.intro_offer && !(mine?.paid);
  const introNote = introOpen ? t('pricing.introNote', { n: INTRO.price }) : null;
  const renew = plan => mine?.paid === plan && mine.active;

  // A running paid plan: say so on its card, mute what is already included, and point one step up.
  const have = mine?.active && SOLD.includes(mine.id) ? mine.id : null;
  const next = have ? SOLD[SOLD.indexOf(have) + 1] ?? null : null;
  const maxFull = seats === 0 && have !== 'max';

  const buyCta = plan => {
    if (!user) return { href: '/signup', label: t(`pricing.cta.${plan}`) };
    if (have && rankOf(plan) < rankOf(have)) return { onClick: () => {}, disabled: true, included: true, label: t('pricing.included') };
    // The plan running now: nothing to buy. Extending it opens only in its last days (it renews by itself anyway).
    if (have === plan && !mine.endingSoon) return { onClick: () => {}, disabled: true, included: true, label: t('pricing.current') };
    if (plan === 'max' && maxFull) return { onClick: () => {}, disabled: true, included: true, label: t('pricing.maxFull') };
    return {
      onClick: () => buy(plan),
      busy: paying === plan,
      disabled: !!paying || !backend?.startPayment,
      label: plan === 'pro' && introOpen ? t('pricing.cta.intro', { n: INTRO.price })
        : plan === next ? t('pricing.cta.moveUp', { plan: t(`plan.${plan}`) })
        : t(renew(plan) ? 'pricing.cta.renew' : `pricing.cta.${plan}`),
    };
  };

  // Studio: bought here like the others; the owner then invites the team with a link.
  const studioCta = (() => {
    if (!user) return { href: '/signup', label: t('pricing.cta.studio') };
    const onStudio = mine?.active && mine.id === 'studio';
    const owner = onStudio && profile?.studio_lead === profile?.id;
    if (onStudio && !owner) return { disabled: true, included: true, label: t('pricing.studio.member') };
    if (owner && !mine.endingSoon) return { disabled: true, included: true, label: t('pricing.current') };
    if (mine?.active && rankOf('studio') < rankOf(mine.id)) return { disabled: true, included: true, label: t('pricing.included') };
    return { onClick: () => buy('studio'), busy: paying === 'studio', disabled: !!paying || !backend?.startPayment, label: t(owner ? 'pricing.cta.renew' : 'pricing.cta.studio') };
  })();

  // One list of rows for all cards, so they line up and the difference reads at a glance.
  // [standard, pro, max] labels; null = not included (shown with the next plan's wording and a cross).
  const n = (key, plan, field) => [key, { n: money(PLANS[plan][field], lang) }];
  const rows = [
    [n('pricing.f.works', 'standard', 'works'), n('pricing.f.works', 'pro', 'works'), n('pricing.f.works', 'max', 'works')],
    [n('pricing.f.albums', 'standard', 'albums'), n('pricing.f.albums', 'pro', 'albums'), ['pricing.f.albumsAll']],
    [n('pricing.f.packages', 'standard', 'packages'), n('pricing.f.packages', 'pro', 'packages'), ['pricing.f.packagesAll']],
    [['pricing.f.page'], ['pricing.f.page'], ['pricing.f.page']],
    [['pricing.f.calendar'], ['pricing.f.calendar'], ['pricing.f.calendar']],
    [['pricing.f.counts'], ['pricing.f.counts'], ['pricing.f.counts']],
    [null, ['pricing.f.requests'], ['pricing.f.requests']],
    [null, ['pricing.f.stats'], ['pricing.f.stats']],
    [null, ['pricing.f.customLink'], ['pricing.f.customLink']],
    [null, ['pricing.f.shareCard'], ['pricing.f.shareCard']],
    [['pricing.f.rank1'], ['pricing.f.rank2'], ['pricing.f.first']],
    [null, ['pricing.f.badgePro'], ['pricing.f.badgeMax']],
  ];
  // fresh: what this plan adds over the one before it (shown stronger); unlimited: "∞" rows.
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const col = i => rows.map(r => (r[i]
    ? { label: r[i], on: true, fresh: i > 0 && !same(r[i], r[i - 1]), unlimited: /All$/.test(r[i][0]) }
    : { label: r.slice(i + 1, 3).find(Boolean), on: false }));
  const maxNote = seats != null && have !== 'max'
    ? (seats > 0 ? t('pricing.seatsLeft', { n: seats }) : t('pricing.maxFullNote'))
    : t('pricing.seats', { n: MAX_SEATS });
  const cards = SOLD.map((id, i) => ({
    id,
    rows: col(i),
    cta: buyCta(id),
    // Pro is the one most people take; once a plan is owned, the next one up is pointed at instead.
    featured: next ? id === next : !have && id === 'pro',
    popular: !have && id === 'pro',
    badge: next === id ? t('pricing.recommended') : null,
    muted: !!have && rankOf(id) < rankOf(have),
    note: id === 'pro' ? introNote : id === 'max' ? maxNote : null,
  }));

  return (
    <div className="container-x pb-28 pt-24 md:pt-28">
      <header>
        <motion.h1
          initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }}
          className="pb-[0.1em] text-[clamp(2rem,1.2rem+2.6vw,3.4rem)] font-medium leading-[1]"
        >
          {t('pricing.title')}
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.08, ease }} className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-muted md:mt-3 md:text-[17px]">
          {t('pricing.lede')}
        </motion.p>
        <div className="mt-6 flex justify-center md:mt-6">
          <PeriodToggle period={period} setPeriod={setPeriod} />
        </div>
      </header>



      {have && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}
          className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-card md:mt-6 md:gap-5 md:rounded-[22px] md:p-6">
          <div className="min-w-0 max-w-[60ch]">
            <p className="flex items-start gap-2.5 text-[15px] font-medium leading-snug md:items-center md:text-[16px]">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-ink text-canvas md:mt-0"><CheckIcon className="size-3" /></span>
              {t(have === 'max' ? 'pricing.haveMax' : 'pricing.have', { plan: t(`plan.${have}`), date: fmtDay(mine.until, lang) })}
            </p>
            {next && <p className="mt-1.5 pl-[30px] text-[13.5px] leading-relaxed text-muted md:pl-0 md:text-[14px]">{t(`pricing.upsell.${next}`)}</p>}
          </div>
          {next && !(next === 'max' && maxFull) && (
            <SpecularButton onClick={() => buy(next)} disabled={!!paying || !backend?.startPayment} dot>{t('pricing.cta.moveUp', { plan: t(`plan.${next}`) })}</SpecularButton>
          )}
        </motion.div>
      )}

      {noSave && user && <Notice className="mt-8">{t('pricing.noSave')}</Notice>}
      <AnimatePresence>
        {payError && payError.plan !== 'studio' && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-8">
            <Notice tone="error">{payError.text}{payError.detail && <span className="mt-1 block font-mono text-[11.5px] opacity-70">{payError.detail}</span>}</Notice>
          </motion.div>
        )}
      </AnimatePresence>

      <LayoutGroup>
        <div className={cn('grid lg:grid-cols-3 lg:items-stretch lg:gap-4', C ? 'mx-auto mt-10 max-w-[420px] gap-5 lg:max-w-none' : 'mt-12 gap-7')}>
          {cards.map((c, i) => (
            <PlanCard key={c.id} {...c} period={period} index={i} current={mine?.id === c.id} paid={!!have} lang={lang} />
          ))}
        </div>
      </LayoutGroup>

      <StudioAddon period={period} lang={lang} cta={studioCta} current={mine?.active && mine.id === 'studio'} error={payError?.plan === 'studio' ? payError : null} />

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
          {[1, 2, 3, 5].map(n => <Faq key={n} q={t(`pricing.q${n}`)} a={t(`pricing.a${n}`)} />)}
        </div>
      </section>

      <p className="mt-16 text-[14px] text-muted">
        <a href="/terms" className="text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent">{t('footer.terms')}</a>
        {' · '}
        <a href={`mailto:${BRAND.email}`} className="text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent">{BRAND.email}</a>
      </p>
      <AnimatePresence>
        {ask && <Consent key="consent" plan={ask} period={period} renews={!noSave && !(introOpen && ask === 'pro')} onBack={() => setAsk(null)} onGo={() => pay(ask)} />}
      </AnimatePresence>
    </div>
  );
}

function PeriodToggle({ period, setPeriod }) {
  const { t } = useI18n();
  return (
    <div className="grid justify-items-center gap-2">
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
    <p className="meta text-accent sm:hidden">{t('pricing.yearly')} · {t('pricing.save')}</p>
    </div>
  );
}


function PlanCard({ id, rows, cta, note, featured, popular, badge, muted, paid, period, index, current, lang }) {
  const { t } = useI18n();
  const plan = PLANS[id];
  const price = plan.price[period];
  const was = plan.was?.[period];
  const external = cta.href?.startsWith('mailto:');
  return (
    <motion.article
      id={`plan-${id}`}
      style={featured && LOOK.navyPro ? NAVY : id === 'max' && LOOK.maxShine ? IVORY : undefined}
      initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.1 + index * 0.08, ease }}
      className={cn(
        'relative flex flex-col border', C ? 'rounded-[20px] p-4 md:p-5' : 'rounded-[24px] p-5 md:p-6',
        featured ? 'border-ink bg-ink text-canvas shadow-lift'
          // Max: its own warm tint and edge, so it reads as the premium plan at a glance.
          : id === 'max' ? (LOOK.maxShine ? 'max-silver border-white/80 shadow-[0_24px_60px_-28px_rgba(40,44,52,0.55),inset_0_1px_0_rgba(255,255,255,0.9)]' : 'border-accent/35 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--accent)_9%,var(--surface)),var(--surface)_55%)] shadow-card')
          : 'border-line bg-surface shadow-card',
        current && !featured && 'ring-2 ring-ink',
        muted && 'opacity-60',
        // Pro, the one most people take: a little larger, lit from below, above its neighbours.
        popular && !LOOK.standardFirst && 'order-first lg:order-none',
        popular && 'z-10 ring-1 ring-accent/50 shadow-[0_40px_90px_-30px_color-mix(in_oklab,var(--accent)_70%,transparent)] lg:-my-3 lg:scale-[1.025]', popular && (C ? 'lg:py-6' : 'lg:py-8'),
      )}
    >
      {popular && <Popular />}
      {id === 'max' && LOOK.maxShine && !featured && (
        <>
          {/* Max: brushed silver, with a soft light passing over now and then */}
          <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"><span className="max-sheen absolute inset-y-0 w-1/2 -skew-x-12" /></span>
          <MaxRibbon />
        </>
      )}
      <div className="flex items-center justify-between gap-3">
        <h2 className={cn('flex items-center gap-3 font-medium', C ? 'text-[18px]' : 'text-[20px]')}>
          {id === 'max' && LOOK.maxShine && !featured
            ? <span className="max-silver-text">{t(`plan.${id}`)}</span>
            : t(`plan.${id}`)}
          {/* tier marks: one, two, three */}
          <span className="flex gap-1" aria-hidden>
            {[1, 2, 3].map(k => (
              <span key={k} className={cn('size-1.5 rounded-full', k <= PLANS[id].rank ? (featured || id === 'max' ? 'bg-accent' : 'bg-ink') : featured ? 'bg-canvas/20' : 'bg-line')} />
            ))}
          </span>
        </h2>
        {current ? (
          <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px]', featured ? 'bg-canvas text-ink' : 'bg-ink text-canvas')}>{paid && <CheckIcon className="size-2.5" />}{t(paid ? 'pricing.youHave' : 'pricing.current')}</span>
        ) : badge ? (
          <span className="rounded-full bg-accent px-3 py-1 text-[11.5px] text-white">{badge}</span>
        ) : null}
      </div>
      <p className={cn(C ? 'mt-1 text-[13px]' : 'mt-1.5 text-[13.5px]', featured ? 'text-canvas/65' : 'text-muted')}>{t(`pricing.tag.${id}`)}</p>

      {/* on sale: the old price crossed out, with a sale tag */}
      {was > price && (
        <p className={cn('flex flex-wrap items-center gap-2', C ? 'mt-4' : 'mt-5')}>
          <del className={cn('relative font-mono leading-none no-underline', C ? 'text-[20px]' : 'text-[24px]', featured ? 'text-canvas/70' : 'text-ink/60')}>{money(was, lang)} ₾
            {/* the old price, struck out with a bold slash */}
            <span aria-hidden className="absolute -inset-x-1 top-1/2 h-[2.5px] -translate-y-1/2 -rotate-[10deg] rounded-full bg-accent" />
          </del>
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11.5px] font-medium text-white">{t('pricing.sale', { n: Math.round((1 - price / was) * 100) })}</span>
        </p>
      )}
      <div className={cn('flex items-baseline gap-2', was > price ? 'mt-2' : C ? 'mt-4' : 'mt-6')}>
        <span className={cn('relative inline-grid overflow-hidden font-mono leading-none tracking-[-0.04em] tabular-nums', C ? 'text-[clamp(2rem,1.8rem+0.8vw,2.45rem)]' : 'text-[clamp(2.3rem,2rem+1.1vw,2.9rem)]')}>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span key={price} initial={{ y: '-60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '60%', opacity: 0 }} transition={{ duration: 0.45, ease }} className="[grid-area:1/1]">
              {money(price, lang)}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className={C ? 'text-[17px]' : 'text-[20px]'}>₾</span>
        <span className={cn('text-[13.5px]', featured ? 'text-canvas/65' : 'text-muted')}>
          {price === 0 ? t('pricing.forever') : t(period === 'year' ? 'pricing.perYear' : 'pricing.perMonth')}
        </span>
      </div>
      {price > 0 && (
        <p className={cn('font-mono text-[12px]', C ? 'mt-1.5' : 'mt-2', featured ? 'text-canvas/55' : 'text-muted')}>
          {t('pricing.perDay', { n: (price / (period === 'year' ? 365 : 30)).toLocaleString(lang === 'ka' ? 'ka-GE' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) })}
        </p>
      )}
      {note && <p className={cn('mt-3 inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-[12.5px]', featured ? 'bg-canvas/12 text-canvas' : 'bg-accent/10 text-accent')}><span className="size-1.5 shrink-0 rounded-full bg-accent" />{typeof note === 'string' ? note.replace(/ ₾/g, '\u00a0₾') : note}</p>}

      <ul className={cn('grid', C ? 'mt-4 gap-2 text-[13.5px]' : 'mt-6 gap-3 text-[14px]')}>
        {rows.map(({ label: [key, vars], on, fresh, unlimited }, i) => (
          <li key={i} className={cn('flex items-start gap-3', !on && (featured ? 'text-canvas/45' : 'text-muted'), fresh && 'font-medium')}>
            {unlimited ? (
              <span className="mt-[1px] grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-[14px] font-semibold leading-none text-white" aria-hidden>∞</span>
            ) : on ? (
              <span className={cn('mt-[3px] grid size-4 shrink-0 place-items-center rounded-full',
                fresh ? 'bg-accent text-white' : featured ? 'bg-canvas text-ink' : 'bg-ink text-canvas')}>
                <CheckIcon className="size-2.5" />
              </span>
            ) : (
              <Cross delay={0.35 + i * 0.06} />
            )}
            {unlimited ? (
              <span className={cn('font-semibold text-accent', C ? 'text-[14.5px]' : 'text-[15.5px]')}>{t(key, vars ?? undefined)}</span>
            ) : (
              <span className="flex flex-wrap items-baseline gap-x-2">{t(key, vars ?? undefined)}</span>
            )}
          </li>
        ))}
      </ul>

      <div className={cn('mt-auto', C ? 'pt-5' : 'pt-7')}>
        {(() => {
          const cls = cn(
            C ? 'h-11' : 'h-12', 'group flex w-full items-center justify-center gap-2 rounded-full text-[14px] font-medium transition-transform active:scale-[0.98] disabled:opacity-60',
            popular ? 'bg-accent text-white shadow-[0_12px_30px_-10px_var(--accent)]'
              : featured ? 'bg-canvas text-ink'
              : id === 'max' ? (LOOK.maxShine ? 'bg-ink text-canvas hover:opacity-90' : 'bg-ink text-canvas')
              : 'border border-line bg-surface-2/60 text-ink hover:border-ink',
          );
          const inner = cta.busy ? <Spinner /> : cta.included ? cta.label : <>{cta.label}<span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5">→</span></>;
          return cta.onClick
            ? <button type="button" onClick={cta.onClick} disabled={cta.disabled} className={cls}>{inner}</button>
            : <a href={cta.href} {...(external ? { rel: 'noopener' } : {})} className={cls}>{inner}</a>;
        })()}
        {cta.onClick && !cta.included && <p className={cn('mt-3 text-center text-[12px]', featured ? 'text-canvas/60' : 'text-muted')}>{t('pricing.payNote')}</p>}
      </div>
    </motion.article>
  );
}

/** Max's ribbon: the same shape as "Most popular", in violet and blue. */
function MaxRibbon() {
  const { t } = useI18n();
  return (
    <span className="absolute -top-3.5 left-1/2 z-10 -translate-x-1/2">
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-3.5 py-1 text-[12px] font-medium text-canvas">
        <span aria-hidden className="size-1.5 rounded-full bg-canvas" />{t('pricing.maxRibbon')}
      </span>
    </span>
  );
}

/** "Most popular": a small lit ribbon sitting on the top edge of the Pro card. */
function Popular() {
  const { t } = useI18n();
  return (
    <span className="absolute -top-3.5 left-1/2 z-10 -translate-x-1/2">
      <motion.span
        initial={{ opacity: 0, y: 6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.7, delay: 0.45, ease }}
        className="relative inline-flex items-center gap-2 overflow-hidden whitespace-nowrap rounded-full border border-white/15 bg-gradient-to-r from-[#2A55C0] via-[#6E93FF] to-[#2A55C0] px-4 py-1.5 text-[12px] font-medium tracking-[0.01em] text-white shadow-[0_10px_30px_-10px_rgba(42,85,192,0.8)]"
      >
        <svg viewBox="0 0 10 10" className="size-2.5" aria-hidden><path d="M5 0l1.3 3.7L10 5 6.3 6.3 5 10 3.7 6.3 0 5l3.7-1.3z" fill="currentColor" /></svg>
        {t('pricing.popular')}
        {/* a slow sheen across the ribbon */}
        <motion.span aria-hidden className="absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent"
          animate={{ x: ['0%', '400%'] }} transition={{ duration: 2.4, delay: 1.2, repeat: Infinity, repeatDelay: 4, ease: 'easeInOut' }} />
      </motion.span>
    </span>
  );
}

/** "Not included": a red cross that draws itself in when the card appears. */
function Cross({ delay = 0 }) {
  const stroke = i => ({
    initial: { pathLength: 0 },
    whileInView: { pathLength: 1 },
    viewport: { once: true },
    transition: { duration: 0.35, delay: delay + i * 0.12, ease },
  });
  return (
    <span className="mt-[3px] grid size-4 shrink-0 place-items-center rounded-full bg-accent/15 text-accent" role="img" aria-label="✕">
      <svg viewBox="0 0 10 10" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
        <motion.path d="M2 2L8 8" {...stroke(0)} />
        <motion.path d="M8 2L2 8" {...stroke(1)} />
      </svg>
    </span>
  );
}

/**
 * Studio is not a third plan to compare but an add-on: Pro for a team of up to three,
 * each keeping their own page, on one payment.
 */
function StudioAddon({ period, lang, cta, current, error }) {
  const { t } = useI18n();
  const price = PLANS.studio.price[period];
  const each = Math.round(price / PLANS.studio.seats);
  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.7, ease }}
      className="mt-4 grid grid-cols-1 gap-6 rounded-[26px] border border-dashed border-line p-6 md:p-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] lg:items-center lg:gap-10"
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row">
        <span className="flex shrink-0 -space-x-2 pt-1" aria-hidden>
          {[0, 1, 2].map(i => (
            <span key={i} className={cn('size-7 rounded-full border-2 border-canvas', ['bg-ink', 'bg-muted', 'bg-line'][i])} />
          ))}
        </span>
        <div>
          <p className="meta mb-1.5 flex items-center gap-2">
            {t('pricing.studio.kicker')}
            {current && <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] text-canvas">{t('pricing.current')}</span>}
          </p>
          <h2 className="text-[19px] font-medium leading-snug">{t('pricing.studio.title')}</h2>
          <p className="mt-1.5 max-w-[46ch] text-[14px] leading-relaxed text-muted">{t('pricing.studio.body')}</p>
        </div>
      </div>

      <ol className="grid gap-2 text-[13.5px] text-muted">
        {[1, 2, 3].map(n => (
          <li key={n} className="flex items-baseline gap-3"><span className="font-mono text-[11px] text-ink/60">0{n}</span>{t(`pricing.studio.step${n}`)}</li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t border-line pt-5 lg:block lg:border-0 lg:pt-0 lg:text-right">
        <div>
          <p className="font-mono text-[26px] leading-none tracking-[-0.03em] tabular-nums">
            {money(price, lang)}<span className="ml-1 font-sans text-[18px]">₾</span><span className="ml-1.5 font-sans text-[13px] tracking-normal text-muted">{t(period === 'year' ? 'pricing.perYear' : 'pricing.perMonth')}</span>
          </p>
          <p className="mt-1.5 whitespace-nowrap text-[12.5px] text-muted">{t('pricing.studio.each', { n: money(each, lang) })}</p>
        </div>
        {cta.href ? (
          <a href={cta.href} className="group inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-ink px-5 text-[13.5px] font-medium text-canvas shadow-btn transition-transform active:scale-[0.97] lg:mt-4">
            {cta.label}<span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
          </a>
        ) : (
          <button type="button" onClick={cta.onClick} disabled={cta.disabled}
            className={cn('group inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[13.5px] font-medium transition-transform lg:mt-4',
              cta.included ? 'cursor-default border border-line text-muted' : 'bg-ink text-canvas shadow-btn active:scale-[0.97] disabled:opacity-60')}>
            {cta.busy ? <Spinner className="size-4" /> : <>{cta.label}{!cta.included && <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>}</>}
          </button>
        )}
      </div>
      {/* A refused payment shows here, beside the button that was pressed. */}
      {error && (
        <Notice tone="error" className="lg:col-span-3">{error.text}{error.detail && <span className="mt-1 block font-mono text-[11.5px] opacity-70">{error.detail}</span>}</Notice>
      )}
    </motion.section>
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

/**
 * The step before the bank's page: what the photographer is agreeing to, in plain words, and an
 * unticked box they tick themselves. Nothing is charged until they press the button.
 */
function Consent({ plan, period, renews, onBack, onGo }) {
  const { t } = useI18n();
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onBack();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onBack]);
  const link = 'text-ink underline decoration-line underline-offset-2 hover:text-accent';
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[80] grid items-end bg-black/55 backdrop-blur-sm md:place-items-center" onClick={onBack}>
      <motion.div role="dialog" aria-modal="true" aria-labelledby="consent-h" onClick={e => e.stopPropagation()}
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.35, ease }}
        className="w-full max-w-[460px] rounded-t-[22px] border border-line bg-surface p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-lift md:rounded-[22px] md:p-6">
        <p className="meta">{t(`plan.${plan}`)} · {t(period === 'year' ? 'pricing.yearly' : 'pricing.monthly')}</p>
        <h2 id="consent-h" className="mt-1 text-[22px] font-medium tracking-[-0.02em]">{t('consent.title')}</h2>
        <ul className="mt-4 grid gap-2.5 text-[13.5px] leading-relaxed text-ink/85">
          <li className="flex gap-2.5"><span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-ink/50" />{renews ? t('consent.renews', { period: t(period === 'year' ? 'consent.year' : 'consent.month') }) : t('consent.once')}</li>
          <li className="flex gap-2.5"><span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-ink/50" />{t('consent.now')}</li>
        </ul>
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface-2/50 p-3 text-[13.5px] leading-relaxed">
          <input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" />
          <span>
            {t('consent.agree1')}<a href="/terms" target="_blank" rel="noopener" className={link}>{t('consent.terms')}</a>
            {t('consent.and')}<a href="/privacy" target="_blank" rel="noopener" className={link}>{t('consent.privacy')}</a>{t('consent.agree2')}
          </span>
        </label>
        <div className="mt-5 grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={onBack} className="h-11 rounded-full border border-line px-5 text-[14px] hover:bg-surface-2">{t('consent.back')}</button>
          <button type="button" disabled={!ok} onClick={onGo}
            className="h-11 rounded-full bg-ink px-5 text-[14px] font-medium text-canvas shadow-btn transition-opacity disabled:cursor-not-allowed disabled:opacity-40">{t('consent.go')}</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
