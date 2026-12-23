import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { PLANS, planOf } from '../../lib/plans';
import { cn, fmtDay } from '../../lib/util';
import { MailIcon, PhoneIcon, WhatsAppIcon } from '../Icons';
import { Card, Toggle } from './ui';

const ease = [0.16, 1, 0.3, 1];

/** Phone number or email, as written by the client → quick links to answer. */
function replyLinks(contact) {
  const c = contact.trim();
  if (/^\S+@\S+\.\S+$/.test(c)) return [{ key: 'mail', href: `mailto:${c}`, icon: MailIcon }];
  const d = c.replace(/\D/g, '');
  if (d.length < 9) return [];
  const full = d.length === 9 ? `995${d}` : d;
  return [
    { key: 'tel', href: `tel:+${full}`, icon: PhoneIcon },
    { key: 'wa', href: `https://wa.me/${full}`, icon: WhatsAppIcon, external: true },
  ];
}

/**
 * Requests clients sent from the profile page, newest first. Opening the tab
 * marks new ones as read; "Done" files them away; delete removes them.
 */
export default function Requests({ backend, profile, items, setItems, onSaved }) {
  const { t, lang } = useI18n();
  const open = !!PLANS[planOf(profile).id]?.requests;
  const [filter, setFilter] = useState('open');
  const [confirm, setConfirm] = useState(null);
  const [mail, setMail] = useState(profile.email_alerts !== false);
  const toggleMail = async on => {
    setMail(on);
    try { await onSaved?.(await backend.updateProfile({ email_alerts: on })); } catch { setMail(!on); }
  };

  const setStatus = async (id, status) => {
    setItems(xs => xs.map(x => (x.id === id ? { ...x, status } : x)));
    await backend.setRequestStatus(id, status).catch(() => {});
  };
  const remove = async id => {
    setItems(xs => xs.filter(x => x.id !== id));
    setConfirm(null);
    await backend.deleteRequest(id).catch(() => {});
  };

  if (!open && !items.length) {
    return (
      <Card className="mb-24 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="meta">{t('studio.tab.requests')}</p>
          <p className="mt-2 max-w-[60ch] text-[14px] text-muted">{t('reqs.locked')}</p>
        </div>
        <a href="/pricing" className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] text-canvas shadow-btn">{t('studio.plan.see')} <span aria-hidden>→</span></a>
      </Card>
    );
  }

  const shown = items.filter(x => (filter === 'open' ? x.status !== 'done' : x.status === 'done'));
  const time = iso => `${fmtDay(iso, lang)}, ${new Date(iso).toLocaleTimeString(lang === 'ka' ? 'ka-GE' : 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}`;

  return (
    <div className="grid gap-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full border border-line bg-surface-2/60 p-1">
          {['open', 'done'].map(f => (
            <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
              className={cn('h-8 rounded-full px-4 text-[13px] transition-colors', filter === f ? 'bg-ink text-canvas' : 'text-ink/75 hover:text-ink')}>
              {t(`reqs.${f}`)} <span className="ml-1 font-mono text-[11px] opacity-70">{items.filter(x => (f === 'open' ? x.status !== 'done' : x.status === 'done')).length}</span>
            </button>
          ))}
        </div>
        <p className="text-[12.5px] text-muted">{t('reqs.hint')}</p>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3 py-4">
        <Toggle checked={mail} onChange={toggleMail} label={t('reqs.mail')} />
        <p className="text-[12.5px] text-muted">{t('reqs.mailSub')}</p>
      </Card>

      {!shown.length && <Card><p className="text-[14px] text-muted">{t(filter === 'open' ? 'reqs.empty' : 'reqs.emptyDone')}</p></Card>}

      <AnimatePresence initial={false}>
        {shown.map(r => (
          <motion.article
            key={r.id}
            layout
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.4, ease }}
            className={cn('rounded-[18px] border bg-surface p-5 shadow-card md:p-6', r.status === 'new' ? 'border-accent/50' : 'border-line')}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[17px] font-medium">
                  {r.status === 'new' && <span className="size-2 rounded-full bg-accent" aria-label={t('reqs.new')} />}
                  {r.name}
                </p>
                <p className="mt-1 font-mono text-[13px]">{r.contact}</p>
              </div>
              <p className="text-[12px] text-muted">{time(r.created_at)}</p>
            </div>

            {(r.event_date || r.package) && (
              <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-[13px]">
                {r.event_date && <div><dt className="meta">{t('req.date')}</dt><dd className="mt-1">{fmtDay(r.event_date, lang)}</dd></div>}
                {r.package && <div><dt className="meta">{t('req.package')}</dt><dd className="mt-1">{r.package}</dd></div>}
              </dl>
            )}
            {r.message && <p className="mt-4 whitespace-pre-line text-[14.5px] leading-relaxed">{r.message}</p>}

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              {replyLinks(r.contact).map(({ key, href, icon: Icon, external }) => (
                <a key={key} href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-line px-3.5 text-[13px] transition-colors hover:border-ink">
                  <Icon className="size-4" />{t(`reqs.reply.${key}`)}
                </a>
              ))}
              <span className="ml-auto flex items-center gap-1">
                {r.status === 'done' ? (
                  <button type="button" onClick={() => setStatus(r.id, 'read')} className="rounded-full px-3 py-1.5 text-[12.5px] text-muted hover:bg-surface-2 hover:text-ink">{t('reqs.reopen')}</button>
                ) : (
                  <button type="button" onClick={() => setStatus(r.id, 'done')} className="rounded-full bg-ink px-3.5 py-1.5 text-[12.5px] text-canvas">{t('reqs.markDone')}</button>
                )}
                {confirm === r.id ? (
                  <span className="inline-flex items-center gap-1 text-[12px]">
                    <button type="button" onClick={() => remove(r.id)} className="rounded-full bg-accent px-3 py-1.5 text-white">{t('studio.w.yes')}</button>
                    <button type="button" onClick={() => setConfirm(null)} className="rounded-full px-3 py-1.5 hover:bg-surface-2">{t('studio.w.no')}</button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirm(r.id)} className="rounded-full px-3 py-1.5 text-[12.5px] text-muted hover:bg-accent/10 hover:text-accent">{t('studio.w.delete')}</button>
                )}
              </span>
            </div>
          </motion.article>
        ))}
      </AnimatePresence>
    </div>
  );
}
