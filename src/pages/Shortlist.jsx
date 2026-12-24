import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useRouter, listHref, profileHref } from '../lib/router';
import { useShortlist } from '../lib/shortlist';
import { useCatalog } from '../data/store';
import { initials, money } from '../lib/util';
import SpecularButton from '../components/motion/SpecularButton';
import Status from '../components/Status';
import { CheckIcon, LinkIcon } from '../components/Icons';
import { roleLabel } from '../lib/role';
import { IS_APP, SITE_ORIGIN } from '../lib/native';

const ease = [0.16, 1, 0.3, 1];

/**
 * #shortlist — the visitor's saved photographers, side by side.
 * #list-a--b — the same view for a list someone else shared.
 */
export default function Shortlist({ shared = null }) {
  const { t, lang } = useI18n();
  const { navigate } = useRouter();
  const { creatorBySlug } = useCatalog();
  const list = useShortlist();
  const [note, setNote] = useState(null);       // { text, link? }
  const slugs = shared ?? list.slugs;
  const people = useMemo(() => slugs.map(s => creatorBySlug(s)).filter(c => c && !c.preview), [slugs, creatorBySlug]);
  const isShared = !!shared;

  const share = async () => {
    const href = listHref(people.map(c => c.slug));
    const link = IS_APP ? `${SITE_ORIGIN}/shortlist?list=${people.map(c => c.slug).join('--')}`
      : href.startsWith('/') ? location.origin + href : `${location.origin}${location.pathname}${href}`;
    try {
      await navigator.clipboard.writeText(link);
      setNote({ text: t('sl.copied') });
    } catch {
      setNote({ text: t('sl.copyFail'), link });
    }
  };

  return (
    <div className="container-x min-h-[80svh] pb-24 pt-28 md:pt-36">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="meta mb-3">{isShared ? t('sl.shared') : t('nav.shortlist')} · {t('sl.count', { n: people.length })}</p>
          <h1 className="text-[clamp(2.4rem,1.4rem+3.6vw,5rem)] font-medium leading-[0.98] tracking-[-0.045em]">{isShared ? t('sl.shared') : t('sl.title')}</h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted">{isShared ? t('sl.sharedSub') : t('sl.sub')}</p>
        </div>
        {people.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {isShared ? (
              <SpecularButton dot onClick={() => { list.addAll(people.map(c => c.slug)); setNote({ text: t('sl.added') }); }}>{t('sl.saveAll')}</SpecularButton>
            ) : (
              <>
                <SpecularButton onClick={share}><LinkIcon className="size-4" />{t('sl.share')}</SpecularButton>
                <button type="button" onClick={list.clear} className="h-11 rounded-full px-4 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">{t('sl.clear')}</button>
              </>
            )}
          </div>
        )}
      </header>

      <AnimatePresence>
        {note && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6 flex items-start gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-[13.5px]">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-available" />
            <span className="min-w-0">{note.text}{note.link && <span className="mt-1 block select-all break-all font-mono text-[12px] text-muted">{note.link}</span>}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {people.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-14 grid justify-items-start gap-6 rounded-[18px] border border-dashed border-line-2 p-10">
          <p className="max-w-md text-[17px] leading-relaxed">{t('sl.empty')}</p>
          <SpecularButton onClick={() => navigate('#creators')}>{t('sl.browse')} →</SpecularButton>
        </motion.div>
      ) : (
        <div className="mt-12">
          {/* comparison header, desktop only */}
          <div className="hidden grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_1fr_auto] gap-6 border-b border-line px-4 pb-3 lg:grid">
            {['', 'filters.city', 'profile.from', 'profile.reply', 'profile.years', ''].map((k, i) => <span key={i} className="meta">{k && t(k)}</span>)}
          </div>
          <ul className="grid gap-3 lg:gap-0">
            <AnimatePresence initial={false}>
              {people.map((c, i) => (
                <motion.li
                  key={c.slug}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.5, ease } }}
                  exit={{ opacity: 0, x: -24, transition: { duration: 0.25 } }}
                  className="grid gap-4 rounded-[16px] border border-line bg-surface p-4 shadow-card lg:grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_1fr_auto] lg:items-center lg:gap-6 lg:rounded-none lg:border-x-0 lg:border-t-0 lg:bg-transparent lg:shadow-none"
                >
                  <a href={profileHref(c.slug)} className="group flex min-w-0 items-center gap-4">
                    <span className="relative size-16 shrink-0 overflow-hidden rounded-[10px] bg-surface-2">
                      {c.cover && <img src={c.cover.thumb} alt="" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />}
                      <span className="absolute bottom-1 left-1 grid size-6 place-items-center overflow-hidden rounded-full bg-surface text-[9px] font-medium shadow-card">
                        {c.avatar ? <img src={c.avatar} alt="" className="size-full object-cover" /> : initials(c.name[lang])}
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[16px] font-medium transition-colors group-hover:text-accent">{c.name[lang]}</span>
                      <span className="block truncate text-[13px] text-muted">{roleLabel(t, c)}</span>
                      <span className="mt-1 block"><Status available={c.available} /></span>
                    </span>
                  </a>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[14px] sm:grid-cols-4 lg:contents">
                    <Cell label={t('filters.city')}>{t(`city.${c.city}`)}</Cell>
                    <Cell label={t('profile.from')}>{t('spot.rate', { n: money(c.rate, lang) })}</Cell>
                    <Cell label={t('profile.reply')}>{t('profile.replyN', { n: c.response })}</Cell>
                    <Cell label={t('profile.years')}>{t('profile.yearsN', { n: new Date().getFullYear() - c.since })}</Cell>
                  </dl>
                  {!isShared && (
                    <button type="button" onClick={() => list.remove(c.slug)} className="justify-self-start rounded-full px-3 py-1.5 text-[12.5px] text-muted transition-colors hover:bg-danger/10 hover:text-danger lg:justify-self-end">
                      {t('sl.remove')}
                    </button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}
    </div>
  );
}

function Cell({ label, children }) {
  return (
    <div>
      <dt className="meta lg:sr-only">{label}</dt>
      <dd className="mt-1 lg:mt-0">{children}</dd>
    </div>
  );
}
