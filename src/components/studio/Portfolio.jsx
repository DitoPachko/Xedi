import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, Reorder, motion, useDragControls } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { CATEGORIES } from '../../data/catalog';
import { ALBUMS_MAX, ALBUM_TITLE_MAX, MIN_WORKS, cleanAlbums, newAlbumId } from '../../lib/backend/shape';
import { limitsOf, planOf } from '../../lib/plans';
import { exifLine } from '../../lib/backend/exif';
import { cn } from '../../lib/util';
import { CheckIcon } from '../Icons';
import { Card, Chip, Spinner, useErrorText } from './ui';

const ACCEPT = 'image/jpeg,image/png,image/webp';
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

  const limit = limitsOf(profile).works;
  const free = planOf(profile).id === 'free';
  const inFlight = queue.filter(q => q.stage !== 'done' && q.stage !== 'error').length;
  const room = Math.max(0, limit - works.length - inFlight);
  const full = room === 0 && !inFlight;
  const [trimmed, setTrimmed] = useState(false);
  // Photos past the limit (counting only those not hidden by a moderator) stay saved but aren't shown.
  const shownIds = new Set(works.filter(w => !w.hidden).slice(0, limit).map(w => w.id));
  const overLimit = works.filter(w => !w.hidden && !shownIds.has(w.id)).length;

  // Every photo lives in an album: uploads go into the album that is picked, and
  // "All photos" is only an overview. Photos from before this rule show up under
  // "Without album" until they're moved.
  const albums = cleanAlbums(profile.albums);
  const albumIds = new Set(albums.map(a => a.id));
  const loose = works.filter(w => !albumIds.has(w.album_id));
  const [albumPick, setAlbum] = useState(() => albums[0]?.id ?? 'all');
  const album = albumIds.has(albumPick) || (albumPick === 'none' && loose.length) ? albumPick : 'all';
  const inAlbum = albumIds.has(album);
  const shown = album === 'all' ? works : album === 'none' ? loose : works.filter(w => w.album_id === album);
  const createAlbum = async raw => {
    const title = raw.replace(/\s+/g, ' ').trim().slice(0, ALBUM_TITLE_MAX);
    if (!title) return;
    const a = { id: newAlbumId(), title };
    await saveAlbums([...albums, a]);
    setAlbum(a.id);
  };
  const saveAlbums = async list => { await backend.updateProfile({ albums: list }); onChanged(); };
  const reorderShown = sub => setWorks(ws => {
    if (album === 'all') return sub;
    const ids = new Set(sub.map(w => w.id));
    let i = 0;
    return ws.map(w => (ids.has(w.id) ? sub[i++] : w));
  });

  const update = (key, patch) => setQueue(q => q.map(x => (x.key === key ? { ...x, ...patch } : x)));

  const pump = async () => {
    if (running.current) return;
    running.current = true;
    while (pending.current.length) {
      const { key, file, albumId } = pending.current.shift();
      try {
        const w = await backend.addWork(file, albumId ? { album_id: albumId } : {}, stage => update(key, { stage }));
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
    if (!inAlbum) return;
    const all = [...files];
    setTrimmed(all.length > room);
    const items = all.slice(0, room).map(file => ({
      key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      name: file.name,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      stage: 'queued',
    }));
    if (!items.length) return;
    setQueue(q => [...q, ...items.map(({ file, ...rest }) => rest)]);
    pending.current.push(...items.map(({ key, file }) => ({ key, file, albumId: album })));
    pump();
  };

  useEffect(() => () => queue.forEach(q => q.preview && URL.revokeObjectURL(q.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const commitOrder = () => backend.reorderWorks(works.map(w => w.id)).catch(() => {});

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 pb-24">
      <AlbumBar albums={albums} max={limitsOf(profile).albums} works={works} loose={loose.length} active={album} onPick={setAlbum} onSave={saveAlbums} onCreate={createAlbum}
        onDelete={async id => {
          // An album takes its photos with it: a photo can't live outside an album.
          const gone = works.filter(w => w.album_id === id);
          for (const w of gone) await backend.deleteWork(w.id);
          setWorks(ws => ws.filter(w => w.album_id !== id));
          const rest = albums.filter(a => a.id !== id);
          setAlbum(rest[0]?.id ?? 'all');
          await saveAlbums(rest);
        }} />
      {!albums.length ? (
        <FirstAlbum onCreate={createAlbum} />
      ) : !inAlbum ? (
        <PickAlbum albums={albums} works={works} onPick={setAlbum} loose={album === 'none'} />
      ) : full ? (
        <LimitCard limit={limit} free={free} />
      ) : (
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
        <p className="mt-2 text-[13px] text-muted">{t('album.uploadInto', { name: albums.find(a => a.id === album)?.title })}</p>
        <span className="mt-6 inline-flex h-10 items-center rounded-full bg-ink px-5 text-[13.5px] font-medium text-canvas shadow-btn">{t('studio.drop.choose')}</span>
        <Usage n={works.length} max={limit} className="mt-6 w-48" />
      </motion.label>
      )}

      <AnimatePresence initial={false}>
        {trimmed && !full && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden text-[13px] text-muted">
            {t(free ? 'studio.plan.worksFull' : 'studio.plan.worksMax', { max: limit })} <a href="#pricing" className="text-ink underline decoration-line underline-offset-4">{t('studio.plan.see')}</a>
          </motion.p>
        )}
      </AnimatePresence>

      {/* upload queue */}
      <AnimatePresence initial={false}>
        {queue.length > 0 && (
          <motion.ul initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="grid gap-2 overflow-hidden">
            <AnimatePresence initial={false}>
              {queue.map(q => (
                <motion.li key={q.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }}
                  className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
                  <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-2">
                    {q.preview ? <img src={q.preview} alt="" className="size-full object-cover" /> : null}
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
          <p className="meta">{t('creators.works', { n: shown.length })}</p>
          <p className="text-[12.5px] text-muted">{album === 'none' ? t('album.looseHint') : inAlbum && !shown.length ? t('album.empty') : works.length ? t('studio.works.hint') : t('studio.works.empty', { n: MIN_WORKS })}</p>
        </div>
        {overLimit > 0 && (
          <p className="mx-2 mb-3 rounded-xl bg-accent/8 px-3 py-2.5 text-[13px] leading-relaxed text-ink/85">
            {t('studio.plan.worksHidden', { n: overLimit })} <a href="#pricing" className="underline decoration-line underline-offset-4">{t('studio.plan.renew')}</a>
          </p>
        )}
        <Reorder.Group axis="y" values={shown} onReorder={reorderShown} className="grid gap-2">
          {shown.map((w, i) => (
            <WorkRow key={w.id} work={w} index={i} albums={albums} offPlan={!w.hidden && !shownIds.has(w.id)} isCover={profile.cover_work_id === w.id} backend={backend}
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

function WorkRow({ work: w, index, albums, offPlan, isCover, backend, onChange, onDelete, onCover, onCommitOrder }) {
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
        {w.thumb_url && <img src={w.thumb_url} alt="" draggable="false" className={cn('size-full object-cover transition-[opacity,filter] duration-300', (w.hidden || offPlan) && 'opacity-40 grayscale')} />}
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
          {[...CATEGORIES, 'other'].map(c => <Chip key={c} active={w.categories.includes(c)} onClick={() => toggleCat(c)}>{t(`cat.${c}`)}</Chip>)}
          {saving && <Spinner className="ml-1 size-3.5 text-muted" />}
        </div>
        {albums.length > 0 && (
          <label className="flex items-center gap-2 text-[12.5px] text-muted">
            {t('album.label')}:
            <select value={albums.some(a => a.id === w.album_id) ? w.album_id : ''} onChange={e => e.target.value && save({ album_id: e.target.value })}
              className={cn('h-8 max-w-[220px] rounded-lg border bg-surface px-2 text-[13px] text-ink outline-none focus:border-ink', albums.some(a => a.id === w.album_id) ? 'border-line' : 'border-accent')}>
              {!albums.some(a => a.id === w.album_id) && <option value="">{t('album.choose')}</option>}
              {albums.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
            </select>
          </label>
        )}
        <p className="truncate font-mono text-[11px] text-muted" title={exifLine(w.exif) || undefined}>
          <span className="text-ink/70">{t('exif.title')}:</span> {exifLine(w.exif) || t('exif.none')}
        </p>
        {w.hidden && <p className="text-[12px] text-accent">{t('studio.w.hidden')}</p>}
        {offPlan && <p className="text-[12px] text-muted">{t('studio.w.offPlan')}</p>}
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

/** All · each album · + new album. With an album picked: rename or delete it. */
function AlbumBar({ albums, max, works, loose, active, onPick, onSave, onCreate, onDelete }) {
  const { t } = useI18n();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState(false);
  const current = albums.find(a => a.id === active);
  const [title, setTitle] = useState(current?.title ?? '');
  useEffect(() => { setTitle(current?.title ?? ''); setConfirm(false); }, [current?.id, current?.title]);

  const create = async e => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(false);
    setName('');
    await onCreate(name);
  };
  const rename = () => {
    const v = title.replace(/\s+/g, ' ').trim().slice(0, ALBUM_TITLE_MAX);
    if (!current || !v || v === current.title) { setTitle(current?.title ?? ''); return; }
    onSave(albums.map(a => (a.id === current.id ? { ...a, title: v } : a)));
  };
  const count = id => (id === 'none' ? loose : works.filter(w => (id === 'all' ? true : w.album_id === id)).length);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="meta mr-1">{t('album.title')}</span>
        {[...(albums.length ? [{ id: 'all', title: t('album.all') }] : []), ...albums, ...(loose ? [{ id: 'none', title: t('album.none') }] : [])].map(a => (
          <Chip key={a.id} active={active === a.id} onClick={() => onPick(a.id)}>
            {a.title} <span className="ml-1 font-mono text-[10.5px] opacity-60">{count(a.id)}</span>
          </Chip>
        ))}
        {adding ? (
          <form onSubmit={create} className="flex items-center gap-1.5">
            <input autoFocus value={name} maxLength={ALBUM_TITLE_MAX} placeholder={t('album.newPh')} onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Escape' && setAdding(false)}
              className="h-8 w-44 rounded-full border border-ink bg-surface px-3 text-base outline-none md:text-[13px]" />
            <button type="submit" className="h-8 rounded-full bg-ink px-3 text-[12.5px] text-canvas">{t('album.create')}</button>
            <button type="button" onClick={() => setAdding(false)} className="h-8 rounded-full px-2 text-[12.5px] text-muted hover:text-ink">✕</button>
          </form>
        ) : albums.length >= Math.min(max, ALBUMS_MAX) ? (
          <a href="#pricing" className="text-[12.5px] text-muted underline decoration-line underline-offset-4 hover:text-ink">{t('album.limit', { n: max })}</a>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="h-8 rounded-full border border-dashed border-line-2 px-3 text-[12.5px] text-muted transition-colors hover:border-ink hover:text-ink">
            + {t('album.new')}
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {current && (
          <motion.div key="edit" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
              <span className="text-[12.5px] text-muted">{t('album.rename')}:</span>
              <input value={title} maxLength={ALBUM_TITLE_MAX} onChange={e => setTitle(e.target.value)} onBlur={rename} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                className="h-8 min-w-0 flex-1 rounded-lg border border-transparent bg-surface-2/70 px-2.5 text-base outline-none hover:border-line focus:border-ink focus:bg-surface md:text-[13.5px] sm:max-w-xs" />
              <span className="ml-auto">
                {confirm ? (
                  <span className="inline-flex items-center gap-1 text-[12px]">
                    <span className="px-1 text-muted">{count(current.id) ? t('album.deleteConfirmN', { n: count(current.id) }) : t('album.deleteConfirm')}</span>
                    <button type="button" onClick={() => onDelete(current.id)} className="rounded-full bg-accent px-3 py-1.5 text-white">{t('studio.w.yes')}</button>
                    <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-3 py-1.5 hover:bg-surface-2">{t('studio.w.no')}</button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirm(true)} className="rounded-full px-3 py-1.5 text-[12px] text-muted transition-colors hover:bg-accent/10 hover:text-accent">{t('album.delete')}</button>
                )}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** No albums yet: the first one is made right here, and uploading opens up. */
function FirstAlbum({ onCreate }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async e => { e.preventDefault(); if (!name.trim()) return; setBusy(true); try { await onCreate(name); } finally { setBusy(false); } }}
      className="grid grid-cols-[minmax(0,1fr)] justify-items-center gap-4 rounded-[18px] border border-dashed border-line-2 bg-surface px-5 py-14 text-center sm:px-6"
    >
      <UploadGlyph active={false} />
      <p className="text-[clamp(1.15rem,1rem+0.6vw,1.5rem)] font-medium tracking-[-0.02em]">{t('album.firstTitle')}</p>
      <p className="w-full max-w-[44ch] text-[13px] text-muted [overflow-wrap:anywhere]">{t('album.firstSub')}</p>
      <div className="flex w-full max-w-sm gap-2">
        <input value={name} maxLength={ALBUM_TITLE_MAX} placeholder={t('album.firstPh')} onChange={e => setName(e.target.value)}
          className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-base outline-none focus:border-ink md:text-[14px]" />
        <button type="submit" disabled={busy || !name.trim()} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] font-medium text-canvas shadow-btn disabled:opacity-40">
          {busy && <Spinner className="size-3.5" />}{t('album.create')}
        </button>
      </div>
    </form>
  );
}

/** "All photos" (or the loose ones) is picked: uploading needs an album first. */
function PickAlbum({ albums, works, onPick, loose }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] justify-items-center gap-4 rounded-[18px] border border-dashed border-line-2 bg-surface px-5 py-12 text-center sm:px-6">
      <UploadGlyph active={false} />
      <p className="text-[clamp(1.1rem,1rem+0.5vw,1.35rem)] font-medium tracking-[-0.02em]">{t('album.pickTitle')}</p>
      {loose && <p className="max-w-[46ch] text-[13px] text-muted">{t('album.looseHint')}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {albums.map(a => (
          <Chip key={a.id} onClick={() => onPick(a.id)}>
            {a.title} <span className="ml-1 font-mono text-[10.5px] opacity-60">{works.filter(w => w.album_id === a.id).length}</span>
          </Chip>
        ))}
      </div>
    </div>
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

/** "6 / 8" with a thin bar that fills as the plan's photo limit approaches. */
export function Usage({ n, max, className }) {
  const { t } = useI18n();
  const pct = Math.min(100, (n / max) * 100);
  return (
    <span className={cn('grid gap-1.5', className)}>
      <span className="relative h-1 overflow-hidden rounded-full bg-line">
        <motion.span className={cn('absolute inset-y-0 left-0 rounded-full', pct >= 100 ? 'bg-accent' : 'bg-ink')} initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease }} />
      </span>
      <span className="meta">{t('studio.plan.usage', { n, max })}</span>
    </span>
  );
}

function LimitCard({ limit, free }) {
  const { t } = useI18n();
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}
      className="grid justify-items-center gap-4 rounded-[18px] border border-line bg-surface px-6 py-12 text-center">
      <Usage n={limit} max={limit} className="w-48" />
      <p className="max-w-md text-[15px] leading-relaxed">{t(free ? 'studio.plan.worksFull' : 'studio.plan.worksMax', { max: limit })}</p>
      {free && (
        <a href="#pricing" className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] font-medium text-canvas shadow-btn transition-transform active:scale-[0.97]">
          {t('studio.plan.see')} <span aria-hidden>→</span>
        </a>
      )}
    </motion.div>
  );
}
