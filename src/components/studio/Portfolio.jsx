import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, Reorder, motion, useDragControls } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { CATEGORIES } from '../../data/catalog';
import { MIN_WORKS } from '../../lib/backend/shape';
import { fmtDuration } from '../../lib/backend/media';
import { cn } from '../../lib/util';
import { CheckIcon, PlayIcon } from '../Icons';
import { Card, Chip, Spinner, useErrorText } from './ui';

const ACCEPT = 'image/jpeg,image/png,image/webp,video/mp4,video/webm';
const ease = [0.16, 1, 0.3, 1];

/**
 * Upload + arrange. Files are processed one at a time (decode, resize,
 * measure tone) so a phone with 30 photos selected doesn't run out of memory.
 */
export default function Portfolio({ backend, profile, works, setWorks, onChanged }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [queue, setQueue] = useState([]);           // { key, name, preview, stage, error }
  const [over, setOver] = useState(false);
  const input = useRef(null);
  const running = useRef(false);
  const pending = useRef([]);

  const update = (key, patch) => setQueue(q => q.map(x => (x.key === key ? { ...x, ...patch } : x)));

  const pump = async () => {
    if (running.current) return;
    running.current = true;
    while (pending.current.length) {
      const { key, file } = pending.current.shift();
      try {
        const w = await backend.addWork(file, {}, stage => update(key, { stage }));
        setWorks(ws => [...ws, w]);
        update(key, { stage: 'done' });
        setTimeout(() => setQueue(q => q.filter(x => x.key !== key)), 1600);
      } catch (err) {
        update(key, { stage: 'error', error: errorText(err) });
      }
    }
    running.current = false;
    onChanged();
  };

  const add = files => {
    const items = [...files].map(file => ({
      key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      name: file.name,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      stage: 'queued',
    }));
    if (!items.length) return;
    setQueue(q => [...q, ...items.map(({ file, ...rest }) => rest)]);
    pending.current.push(...items.map(({ key, file }) => ({ key, file })));
    pump();
  };

  useEffect(() => () => queue.forEach(q => q.preview && URL.revokeObjectURL(q.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const commitOrder = () => backend.reorderWorks(works.map(w => w.id)).catch(() => {});

  return (
    <div className="grid gap-5 pb-24">
      {/* drop zone */}
      <motion.label
        onDragOver={e => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        animate={{ scale: over ? 1.01 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className={cn(
          'relative grid cursor-pointer place-items-center overflow-hidden rounded-[18px] border border-dashed px-6 py-14 text-center transition-colors duration-300',
          over ? 'border-accent bg-accent/5' : 'border-line-2 bg-surface hover:border-ink/40',
        )}
      >
        <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" onChange={e => { add(e.target.files); e.target.value = ''; }} />
        <UploadGlyph active={over} />
        <p className="mt-5 text-[clamp(1.15rem,1rem+0.6vw,1.5rem)] font-medium tracking-[-0.02em]">{t('studio.drop.title')}</p>
        <p className="mt-2 text-[13px] text-muted">{t('studio.drop.sub')}</p>
        <span className="mt-6 inline-flex h-10 items-center rounded-full bg-ink px-5 text-[13.5px] font-medium text-canvas shadow-btn">{t('studio.drop.choose')}</span>
      </motion.label>

      {/* upload queue */}
      <AnimatePresence initial={false}>
        {queue.length > 0 && (
          <motion.ul initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="grid gap-2 overflow-hidden">
            <AnimatePresence initial={false}>
              {queue.map(q => (
                <motion.li key={q.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }}
                  className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
                  <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-2">
                    {q.preview ? <img src={q.preview} alt="" className="size-full object-cover" /> : <PlayIcon className="size-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px]">{q.name}</span>
                    <span className={cn('block text-[12px]', q.stage === 'error' ? 'text-accent' : 'text-muted')}>{q.error ?? (q.stage === 'queued' ? '…' : t(`studio.stage.${q.stage}`))}</span>
                  </span>
                  <StageIcon stage={q.stage} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>

      {/* works */}
      <Card className="p-3 md:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-2 pb-3 pt-2">
          <p className="meta">{t('creators.works', { n: works.length })}</p>
          <p className="text-[12.5px] text-muted">{works.length ? t('studio.works.hint') : t('studio.works.empty', { n: MIN_WORKS })}</p>
        </div>
        <Reorder.Group axis="y" values={works} onReorder={setWorks} className="grid gap-2">
          {works.map((w, i) => (
            <WorkRow key={w.id} work={w} index={i} isCover={profile.cover_work_id === w.id} backend={backend}
              onCommitOrder={commitOrder}
              onChange={nw => setWorks(ws => ws.map(x => (x.id === nw.id ? nw : x)))}
              onDelete={() => setWorks(ws => ws.filter(x => x.id !== w.id))}
              onCover={async () => { await backend.updateProfile({ cover_work_id: w.id }); onChanged(); }}
            />
          ))}
        </Reorder.Group>
      </Card>
    </div>
  );
}

function WorkRow({ work: w, index, isCover, backend, onChange, onDelete, onCover, onCommitOrder }) {
  const { t, lang } = useI18n();
  const controls = useDragControls();
  const [confirm, setConfirm] = useState(false);
  const [titles, setTitles] = useState({ title_ka: w.title_ka, title_en: w.title_en });
  const [saving, setSaving] = useState(false);

  const save = async patch => {
    setSaving(true);
    try { onChange(await backend.updateWork(w.id, patch)); } finally { setSaving(false); }
  };
  const blur = k => () => { if (titles[k] !== w[k]) save({ [k]: titles[k] }); };
  const toggleCat = c => save({ categories: w.categories.includes(c) ? w.categories.filter(x => x !== c) : [...w.categories, c] });

  return (
    <Reorder.Item
      value={w}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onCommitOrder}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.4, ease }}
      whileDrag={{ scale: 1.015, boxShadow: 'var(--shadow-lift)', zIndex: 5 }}
      className="relative grid grid-cols-[auto_76px_minmax(0,1fr)] items-start gap-3 rounded-xl border border-line bg-surface p-2.5 md:grid-cols-[auto_120px_minmax(0,1fr)_160px] md:gap-4"
    >
      <button
        type="button"
        aria-label={t('studio.w.drag')}
        onPointerDown={e => controls.start(e)}
        className="grid h-full w-7 cursor-grab touch-none place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink active:cursor-grabbing"
      >
        <svg viewBox="0 0 10 16" className="h-4 w-2.5" aria-hidden>{[3, 8, 13].flatMap(y => [2, 8].map(x => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="currentColor" />))}</svg>
      </button>

      <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-2" style={{ backgroundColor: w.tone }}>
        {w.thumb_url && <img src={w.thumb_url} alt="" draggable="false" className={cn('size-full object-cover', w.hidden && 'opacity-40 grayscale')} />}
        {w.kind === 'video' && (
          <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 font-mono text-[10px] text-white">
            <PlayIcon className="size-2" />{fmtDuration(w.duration_s)}
          </span>
        )}
        <span className="absolute left-1.5 top-1.5 rounded-full bg-surface/90 px-1.5 font-mono text-[10px] text-ink">{String(index + 1).padStart(2, '0')}</span>
      </div>

      <div className="order-last col-span-3 grid min-w-0 gap-2 md:order-none md:col-span-1">
        <div className="grid gap-2 lg:grid-cols-2">
          {['title_ka', 'title_en'].map(k => (
            <input
              key={k}
              lang={k.slice(-2)}
              value={titles[k]}
              placeholder={t(k === 'title_ka' ? 'studio.w.titleKa' : 'studio.w.titleEn')}
              maxLength={120}
              onChange={e => setTitles(s => ({ ...s, [k]: e.target.value }))}
              onBlur={blur(k)}
              onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
              className="h-10 w-full rounded-lg border border-transparent bg-surface-2/70 px-3 text-base outline-none transition-colors placeholder:text-muted/70 hover:border-line focus:border-ink focus:bg-surface md:text-[14px]"
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map(c => <Chip key={c} active={w.categories.includes(c)} onClick={() => toggleCat(c)}>{t(`cat.${c}`)}</Chip>)}
          {saving && <Spinner className="ml-1 size-3.5 text-muted" />}
        </div>
        {w.hidden && <p className="text-[12px] text-accent">{t('studio.w.hidden')}</p>}
      </div>

      <div className="flex flex-col items-end gap-1 self-start">
        {isCover ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-[12px]"><CheckIcon className="size-3" />{t('studio.w.isCover')}</span>
        ) : w.kind === 'photo' && (
          <button type="button" onClick={onCover} className="rounded-full px-3 py-1.5 text-[12px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">{t('studio.w.cover')}</button>
        )}
        <AnimatePresence mode="wait" initial={false}>
          {confirm ? (
            <motion.span key="c" initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-1 text-[12px]">
              <span className="px-1 text-muted">{t('studio.w.confirm')}</span>
              <button type="button" onClick={async () => { await backend.deleteWork(w.id); onDelete(); }} className="rounded-full bg-accent px-3 py-1.5 text-white">{t('studio.w.yes')}</button>
              <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-3 py-1.5 hover:bg-surface-2">{t('studio.w.no')}</button>
            </motion.span>
          ) : (
            <motion.button key="d" type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setConfirm(true)} className="rounded-full px-3 py-1.5 text-[12px] text-muted transition-colors hover:bg-accent/10 hover:text-accent" lang={lang}>
              {t('studio.w.delete')}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </Reorder.Item>
  );
}

function StageIcon({ stage }) {
  if (stage === 'done') return <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="grid size-6 place-items-center rounded-full bg-available text-white"><CheckIcon className="size-3" /></motion.span>;
  if (stage === 'error') return <span className="grid size-6 place-items-center rounded-full bg-accent/15 font-mono text-[12px] text-accent">!</span>;
  return <Spinner className="size-4 text-muted" />;
}

function UploadGlyph({ active }) {
  return (
    <motion.span animate={{ y: active ? -4 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} className="grid size-14 place-items-center rounded-full border border-line bg-surface-2 shadow-card">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <path d="M12 16V4m0 0l-4.5 4.5M12 4l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </motion.span>
  );
}
