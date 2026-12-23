import { useState } from 'react';
import { useI18n } from '../lib/i18n';
import { useCatalog } from '../data/store';
import AccordionGallery from '../components/motion/AccordionGallery';
import AmbientTint from '../components/motion/AmbientTint';
import Status from '../components/Status';
import { SectionHead } from '../components/Reveal';
import { useLightbox } from '../components/Lightbox';

export default function UpClose() {
  const { t, L } = useI18n();
  const open = useLightbox();
  const [active, setActive] = useState(0);
  const { upClose: UP_CLOSE } = useCatalog();
  if (UP_CLOSE.length < 3) return null;              // the strips need a few photos to read

  return (
    <section className="relative isolate overflow-hidden py-24 md:py-36">
      <AmbientTint tones={UP_CLOSE.map(w => w.tone)} active={active} strength={0.38} />
      <SectionHead index="02" title={t('close.title')} sub={t('close.sub')} />
      <div className="container-x">
        <AccordionGallery
          items={UP_CLOSE}
          onActiveChange={setActive}
          onOpen={i => open(UP_CLOSE, i)}
          renderLabel={w => L(w.creator.name)}
          renderMeta={w => (
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-xl">
                <p className="font-mono text-[11px] tracking-[0.06em] text-on-photo/70">
                  № {w.no} · {t(`city.${w.city}`)} · {w.categories.map(c => t(`cat.${c}`)).join(', ')}
                </p>
                <h3 className="font-display mt-3 text-[clamp(1.5rem,1rem+2vw,2.75rem)] font-medium leading-[1.05] tracking-[-0.03em]">{L(w.title) || t(`cat.${w.categories[0]}`)}</h3>
                <div className="mt-3 flex items-center gap-4">
                  <span className="text-[14px] text-on-photo/90">{L(w.creator.name)}</span>
                  <Status available={w.creator.available} onPhoto />
                </div>
              </div>
              <span className="hidden items-center gap-2 rounded-full border border-white/25 px-4 py-2 text-[12px] text-on-photo/90 md:inline-flex">
                {t('close.open')}
                <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d="M2 10L10 2M4 2h6v6" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
              </span>
            </div>
          )}
        />
      </div>
    </section>
  );
}
