import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { cn } from '../../lib/util';
import SpecularButton from '../motion/SpecularButton';
import { InstagramIcon, MailIcon, PhoneIcon, WhatsAppIcon } from '../Icons';
import { Availability } from './ProfileHero';
import { useCatalog } from '../../data/store';
import ShareSheet, { ShareIcon } from '../ShareSheet';
import { useShareCard } from '../../lib/useShareCard';

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/**
 * Direct contact. The phone number stays masked until asked for (keeps
 * scrapers off creators' numbers); every value is visible as text because
 * tel: and mailto: links don't open everywhere.
 */
export default function ContactCard({ creator: c, onBook, onRequest, highlight }) {
  const { t } = useI18n();
  const { track } = useCatalog();
  const [showPhone, setShowPhone] = useState(false);
  const [copied, setCopied] = useState(null);
  const [sharing, setSharing] = useState(false);
  const card = useShareCard(c);
  const { phone = '', instagram = '', email = '' } = c.contacts;
  const digits = phone.replace(/\D/g, '');
  const masked = phone.replace(/\d{2} \d{2}(?= \d{2}$)/, '•• ••');

  const doCopy = async (key, text) => {
    if (await copy(text)) { setCopied(key); setTimeout(() => setCopied(null), 1600); }
  };

  const rows = [
    {
      key: 'phone',
      icon: PhoneIcon,
      label: t('contact.phone'),
      value: showPhone ? phone : masked,
      action: showPhone
        ? { href: `tel:+${digits}`, text: t('contact.open') }
        : { onClick: () => { setShowPhone(true); track(c, 'phone'); }, text: t('contact.show') },
    },
    {
      key: 'whatsapp',
      icon: WhatsAppIcon,
      label: 'WhatsApp',
      value: showPhone ? phone : masked,
      action: { href: `https://wa.me/${digits}`, text: t('contact.open'), external: true, onClick: () => track(c, 'whatsapp') },
    },
    {
      key: 'instagram',
      icon: InstagramIcon,
      label: 'Instagram',
      value: `@${instagram}`,
      action: { href: `https://instagram.com/${instagram}`, text: t('contact.open'), external: true, onClick: () => track(c, 'instagram') },
    },
    {
      key: 'email',
      icon: MailIcon,
      label: t('contact.email'),
      value: email,
      action: { onClick: () => { doCopy('email', email); track(c, 'email'); }, text: copied === 'email' ? t('profile.copied') : t('contact.copy') },
    },
  ].filter(r => (r.key === 'phone' || r.key === 'whatsapp' ? phone : r.key === 'instagram' ? instagram : email));

  return (
    <motion.aside
      id="contact"
      animate={highlight ? { scale: [1, 1.015, 1] } : {}}
      transition={{ duration: 0.6 }}
      className={cn(
        'rounded-[18px] border bg-surface p-5 shadow-lift transition-colors duration-500 md:p-6',
        highlight ? 'border-accent' : 'border-line',
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-medium tracking-[-0.02em]">{t('contact.title')}</h2>
          <p className="mt-1 text-[13px] text-muted">{t('contact.sub')}</p>
        </div>
        <button
          type="button"
          onClick={() => setSharing(true)}
          aria-label={t('share.button')}
          title={t('share.button')}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-ink transition-colors hover:text-accent"
        >
          <ShareIcon className="size-4" />
        </button>
        <ShareSheet open={sharing} onClose={() => setSharing(false)} card={card} />
      </div>

      <div className="mt-4"><Availability available={c.available} compact /></div>

      <ul className="mt-5 divide-y divide-line border-y border-line">
        {rows.map(({ key, icon: Icon, label, value, action }) => (
          <li key={key} className="flex items-center gap-3 py-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 text-ink">
              <Icon className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] text-muted">{label}</span>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={value}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="block truncate font-mono text-[13px]"
                >
                  {value}
                </motion.span>
              </AnimatePresence>
            </span>
            {action.href ? (
              <a
                href={action.href}
                target={action.external ? '_blank' : undefined}
                rel={action.external ? 'noreferrer' : undefined}
                onClick={action.onClick}
                className="shrink-0 rounded-full px-3 py-1.5 text-[12px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                {action.text}
              </a>
            ) : (
              <button type="button" onClick={action.onClick} className="shrink-0 rounded-full px-3 py-1.5 text-[12px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">
                {action.text}
              </button>
            )}
          </li>
        ))}
      </ul>

      {onRequest ? (
        <>
          <SpecularButton dot className="mt-5 w-full" onClick={() => onRequest()}>{t('req.button')}</SpecularButton>
          <button type="button" onClick={onBook} className="mt-2 w-full rounded-full py-2 text-[13px] text-muted transition-colors hover:text-ink">{t('contact.book')}</button>
        </>
      ) : (
        <SpecularButton dot className="mt-5 w-full" onClick={onBook}>{t('contact.book')}</SpecularButton>
      )}
    </motion.aside>
  );
}
