import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { displayUrl, renderShareCard, shareUrl } from '../lib/shareCard';
import { CheckIcon, LinkIcon } from './Icons';
import { Spinner } from './studio/ui';
import { IS_APP, shareNative } from '../lib/native';

const ease = [0.16, 1, 0.3, 1];

/** A round "share" icon (arrow out of a box). */
export function ShareIcon({ className }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 12.5V3M6.5 6.5 10 3l3.5 3.5M5 9.5H4.5A1.5 1.5 0 0 0 3 11v4.5A1.5 1.5 0 0 0 4.5 17h11a1.5 1.5 0 0 0 1.5-1.5V11a1.5 1.5 0 0 0-1.5-1.5H15" />
    </svg>
  );
}

/**
 * Share sheet: an image card made on the spot (save it or send it with the
 * phone's own share menu), the link, and how that link previews in chats.
 *
 * card: { slug, image, tone?, title, line, kicker, price?, priceLabel?, description? }
 * withCard: make the image card (Pro and up); otherwise just the link and its preview.
 */
export default function ShareSheet({ open, onClose, card, withCard = true }) {
  const { t, lang } = useI18n();
  const [blob, setBlob] = useState(null);
  const [preview, setPreview] = useState(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(null);  // 'ok' | 'fail'
  const closeRef = useRef(null);
  const url = card ? shareUrl(card) : '';

  useEffect(() => {
    if (!open || !card || !withCard) return undefined;
    let gone = false;
    let objectUrl = null;
    setBlob(null); setPreview(null); setFailed(false); setCopied(null);
    renderShareCard({ ...card, url, lang })
      .then(b => {
        if (gone) return;
        objectUrl = URL.createObjectURL(b);
        setBlob(b); setPreview(objectUrl);
      })
      .catch(() => !gone && setFailed(true));
    return () => { gone = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [open, card, url, lang, withCard]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.style.overflow = prev; };
  }, [open, onClose]);

  const fileName = `${card?.slug ?? 'photohub'}.jpg`;
  const file = blob && typeof File !== 'undefined' ? new File([blob], fileName, { type: 'image/jpeg' }) : null;
  const canShareFile = !!(file && navigator.canShare?.({ files: [file] }));
  const canShare = IS_APP || !!navigator.share;

  const nativeShare = async () => {
    if (IS_APP && !canShareFile) { await shareNative({ title: card.title, url }); return; }
    try {
      await navigator.share(canShareFile ? { files: [file], title: card.title, url } : { title: card.title, url });
    } catch { /* cancelled */ }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied('ok'); } catch { setCopied('fail'); }
  };

  return createPortal(
    <AnimatePresence>
      {open && card && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 backdrop-blur-sm md:items-center md:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          data-lenis-prevent
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('share.title')}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.45, ease }}
            onClick={e => e.stopPropagation()}
            className={`relative grid max-h-[92svh] w-full gap-6 overflow-y-auto rounded-t-[22px] bg-surface p-5 shadow-lift md:gap-8 md:rounded-[22px] md:p-8 ${withCard ? 'max-w-[920px] md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' : 'max-w-[520px]'}`}
          >
            {withCard && <div className="mx-auto w-full max-w-[340px] md:max-w-none">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[14px] bg-surface-2 shadow-card">
                {preview ? (
                  <motion.img initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease }} src={preview} alt={t('share.card')} className="absolute inset-0 size-full object-cover" />
                ) : (
                  <div className="absolute inset-0 grid place-items-center text-muted">{failed ? <p className="px-6 text-center text-[13px]">{t('share.cardFail')}</p> : <Spinner className="size-5" />}</div>
                )}
              </div>
              <p className="meta mt-3 text-center">{t('share.card')}</p>
            </div>}

            <div className="flex min-w-0 flex-col">
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-[24px] font-medium tracking-[-0.02em]">{t('share.title')}</h2>
                <button ref={closeRef} type="button" onClick={onClose} aria-label={t('share.close')} className="-mr-2 -mt-1 grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink">
                  <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.5" /></svg>
                </button>
              </div>

              <div className="mt-5 grid gap-2">
                {canShare && (
                  <button type="button" onClick={nativeShare} disabled={withCard && !blob && canShareFile} className="flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-medium text-canvas transition-opacity hover:opacity-90 disabled:opacity-50">
                    <ShareIcon className="size-4" />{t('share.native')}
                  </button>
                )}
                <div className={withCard ? 'grid grid-cols-2 gap-2' : 'grid'}>
                  {withCard && <a
                    href={preview ?? undefined}
                    download={fileName}
                    aria-disabled={!preview}
                    className={`flex h-12 items-center justify-center gap-2 rounded-full border border-line text-[14px] transition-colors hover:border-ink ${preview ? '' : 'pointer-events-none opacity-50'}`}
                  >
                    <svg viewBox="0 0 20 20" className="size-4" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M10 3v9.5M6.5 9 10 12.5 13.5 9M4 16h12" /></svg>
                    {t('share.save')}
                  </a>}
                  <button type="button" onClick={copy} className="flex h-12 items-center justify-center gap-2 rounded-full border border-line text-[14px] transition-colors hover:border-ink">
                    {copied === 'ok' ? <CheckIcon className="size-4 text-accent" /> : <LinkIcon className="size-4" />}
                    {copied === 'ok' ? t('share.copied') : t('share.copy')}
                  </button>
                </div>
                <input
                  readOnly
                  value={url}
                  onFocus={e => e.currentTarget.select()}
                  aria-label={t('share.copy')}
                  className="h-10 w-full truncate rounded-lg bg-surface-2 px-3 font-mono text-[12px] text-muted outline-none focus:text-ink"
                />
                {copied === 'fail' && <p className="text-[12.5px] text-muted">{t('sl.copyFail')}</p>}
              </div>

              <p className="meta mt-7">{t('share.preview')}</p>
              <div className="mt-3 overflow-hidden rounded-[12px] border border-line bg-canvas">
                <div className="relative aspect-[1.91/1] bg-surface-2" style={{ backgroundColor: card.tone }}>
                  <img src={card.image} alt="" className="absolute inset-0 size-full object-cover" />
                </div>
                <div className="grid gap-0.5 px-4 py-3">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted">{displayUrl(url).split('/')[0]}</span>
                  <span className="truncate text-[14.5px] font-medium">{card.title} · {card.line}</span>
                  {card.description && <span className="line-clamp-2 text-[13px] text-muted">{card.description}</span>}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
