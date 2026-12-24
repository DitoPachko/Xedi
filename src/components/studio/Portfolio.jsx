import { useEffect, useRef, useState } from 'react';
import LinkCopy from '../LinkCopy';
import { albumUrl } from '../../lib/shareCard';
import { AnimatePresence, Reorder, motion, useDragControls } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { CATEGORIES } from '../../data/catalog';
import { ALBUMS_MAX, ALBUM_NOTE_MAX, ALBUM_PLACE_MAX, ALBUM_TITLE_MAX, albumCatPatches, cleanAlbums, newAlbumId } from '../../lib/backend/shape';
import { limitsOf, planOf } from '../../lib/plans';
import { exifLine, sortByTaken } from '../../lib/backend/exif';
import { cn, fmtMonth } from '../../lib/util';
import { CheckIcon } from '../Icons';
import { Card, Chip, Spinner, Toggle, useErrorText } from './ui';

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
  // The albums show as a grid of covers; tapping one opens it, to upload, rename, reorder and edit
  // its photos. "Without album" appears only while older photos still need one.
  const [albumPick, setAlbum] = useState(null);
  const album = albumIds.has(albumPick) || (albumPick === 'none' && loose.length) ? albumPick : null;
  const inAlbum = albumIds.has(album);
  const shown = album === 'none' ? loose : works.filter(w => w.album_id === album);
  const top = useRef(null);
  const openAlbum = id => {
    setAlbum(id);
    // keep the album's top in view when it opens or closes further down the page
    requestAnimationFrame(() => { const el = top.current; if (el && el.getBoundingClientRect().top < 120) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 160 }); });
  };
  // "+" makes an album at once ("Album 2"); its name field opens focused, to rename or leave.
  const [fresh, setFresh] = useState(null);
  const createAlbum = async () => {
    const taken = new Set(albums.map(a => a.title));
    let n = albums.length + 1;
    while (taken.has(t('album.untitled', { n }))) n += 1;
    const a = { id: newAlbumId(), title: t('album.untitled', { n }) };
    await saveAlbums([...albums, a]);
    openAlbum(a.id);
    setFresh(a.id);
  };
  const saveAlbums = async list => { await backend.updateProfile({ albums: list }); onChanged(); };
  // An album takes its photos with it: a photo can't live outside an album.
  const deleteAlbum = async id => {
    const gone = works.filter(w => w.album_id === id);
    for (const w of gone) await backend.deleteWork(w.id);
    setWorks(ws => ws.filter(w => w.album_id !== id));
    openAlbum(null);
    await saveAlbums(albums.filter(a => a.id !== id));
  };
  const reorderShown = sub => setWorks(ws => {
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

  const add = async files => {
    if (!inAlbum) return;
    // Upload in the order the photos were taken, not the order the phone hands them over.
    const all = await sortByTaken(files);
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

  // The open album's cover: the photo picked for it, else its first.
  const albumInfo = albums.find(a => a.id === album);
  const coverId = (albumInfo?.cover && shown.some(w => w.id === albumInfo.cover)) ? albumInfo.cover : shown[0]?.id;
  const setAlbumCover = id => saveAlbums(albums.map(a => (a.id === album ? { ...a, cover: id } : a)));
  const moveAlbum = (id, dir) => {
    const i = albums.findIndex(a => a.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= albums.length) return;
    const next = [...albums]; [next[i], next[j]] = [next[j], next[i]];
    saveAlbums(next);
  };

  // Several photos at once: tap "Select", tick photos, then move or delete them together.
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkConfirm, setBulkConfirm] = useState(false);
  useEffect(() => { setPicking(false); setPicked(new Set()); setBulkConfirm(false); }, [album]);
  const togglePick = id => setPicked(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const endPick = () => { setPicking(false); setPicked(new Set()); setBulkConfirm(false); };
  const bulkMove = async to => {
    if (!to) return;
    setBulkBusy(true);
    try {
      for (const id of picked) {
        const nw = await backend.updateWork(id, { album_id: to }).catch(() => null);
        if (nw) setWorks(ws => ws.map(x => (x.id === nw.id ? nw : x)));
      }
    } finally { setBulkBusy(false); endPick(); onChanged(); }
  };
  const bulkDelete = async () => {
    setBulkBusy(true);
    try {
      for (const id of picked) {
        await backend.deleteWork(id).then(() => setWorks(ws => ws.filter(x => x.id !== id))).catch(() => {});
      }
    } finally { setBulkBusy(false); endPick(); onChanged(); }
  };

  return (
    <div ref={top} className="grid grid-cols-[minmax(0,1fr)] gap-5 pb-24">
      {!albums.length && !loose.length ? (
        <FirstAlbum onCreate={createAlbum} />
      ) : !album ? (
        <AlbumGrid albums={albums} works={works} loose={loose} max={limitsOf(profile).albums} total={works.length} onOpen={openAlbum} onCreate={createAlbum} onMove={moveAlbum} onDelete={deleteAlbum} />
      ) : (
        <AlbumBar slug={profile.slug} albums={albums} works={works} loose={loose.length} active={album} onBack={() => openAlbum(null)} onSave={saveAlbums} fresh={fresh}
          canHide={!!limitsOf(profile).custom}
          onCat={async (id, cat) => {
            // the album's genre goes onto its photos too, so they show under that genre on the site
            await saveAlbums(albums.map(a => (a.id === id ? { ...a, cat: cat || undefined } : a)));
            for (const { id: wid, categories } of albumCatPatches(works, id, cat)) {
              const nw = await backend.updateWork(wid, { categories }).catch(() => null);
              if (nw) setWorks(ws => ws.map(x => (x.id === nw.id ? nw : x)));
            }
          }}
          onDelete={deleteAlbum} />
      )}
      {!album || !inAlbum ? null : full ? (
        <LimitCard limit={limit} free={free} />
      ) : (
      <motion.label
        onDragOver={e => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}
        animate={{ scale: over ? 1.01 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className={cn(
          'relative grid cursor-pointer place-items-center overflow-hidden rounded-[18px] border border-dashed px-6 py-14 text-center transition-colors duration-300',
          over ? 'border-accent bg-accent/5' : 'border-line-2 bg-surface hover:border-ink/40',
        )}
      >
        <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" onChange={e => { add([...e.target.files]); e.target.value = ''; }} />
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
            {t(free ? 'studio.plan.worksFull' : 'studio.plan.worksMax', { max: limit })} <a href="/pricing" className="text-ink underline decoration-line underline-offset-4">{t('studio.plan.see')}</a>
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
                    <span className={cn('block text-[12px]', q.stage === 'error' ? 'text-danger' : 'text-muted')}>{q.error ?? (q.stage === 'queued' ? '…' : t(`studio.stage.${q.stage}`))}</span>
                  </span>
                  <StageIcon stage={q.stage} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>

      {/* the open album's photos */}
      {album && (
      <Card className="!p-2 sm:!p-3 md:!p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-3 pt-2">
          <p className="meta">{t('album.count', { n: shown.length })}</p>
          {shown.length > 1 && (
            <button type="button" onClick={() => (picking ? endPick() : setPicking(true))}
              className={cn('h-9 rounded-full border px-4 text-[13px] transition-colors', picking ? 'border-ink bg-ink text-canvas' : 'border-line hover:border-ink/40')}>
              {t(picking ? 'album.pickDone' : 'album.pick')}
            </button>
          )}
          <p className="w-full text-[12.5px] text-muted">{picking ? t('album.pickHint') : album === 'none' ? t('album.looseHint') : !shown.length ? t('album.empty') : t('studio.works.hint')}</p>
        </div>
        {overLimit > 0 && (
          <p className="mx-2 mb-3 rounded-xl bg-accent/8 px-3 py-2.5 text-[13px] leading-relaxed text-ink/85">
            {t('studio.plan.worksHidden', { n: overLimit })} <a href="/pricing" className="underline decoration-line underline-offset-4">{t('studio.plan.renew')}</a>
          </p>
        )}
        <Reorder.Group axis="y" values={shown} onReorder={reorderShown} className="grid gap-2">
          {shown.map((w, i) => (
            <WorkRow key={w.id} work={w} index={i} albums={albums} offPlan={!w.hidden && !shownIds.has(w.id)} isCover={profile.cover_work_id === w.id} backend={backend}
              isAlbumCover={inAlbum && coverId === w.id} onAlbumCover={inAlbum ? () => setAlbumCover(w.id) : null}
              picking={picking} picked={picked.has(w.id)} onPick={() => togglePick(w.id)}
              onCommitOrder={commitOrder}
              onChange={nw => setWorks(ws => ws.map(x => (x.id === nw.id ? nw : x)))}
              onDelete={() => setWorks(ws => ws.filter(x => x.id !== w.id))}
              onCover={async () => { await backend.updateProfile({ cover_work_id: w.id }); onChanged(); }}
            />
          ))}
        </Reorder.Group>
        {/* What to do with the ticked photos: stays in view at the bottom while ticking. */}
        <AnimatePresence>
          {picking && picked.size > 0 && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.25, ease }}
              className="sticky bottom-24 z-10 mt-3 grid gap-2 rounded-2xl border border-line bg-surface p-3 shadow-lift md:bottom-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-medium">{t('album.picked', { n: picked.size })}</span>
                <button type="button" onClick={() => setPicked(picked.size === shown.length ? new Set() : new Set(shown.map(w => w.id)))} className="rounded-full px-3 py-1.5 text-[12.5px] text-muted hover:bg-surface-2 hover:text-ink">
                  {t(picked.size === shown.length ? 'album.pickNone' : 'album.pickAll')}
                </button>
              </div>
              {bulkConfirm ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 text-[13px]">{t('album.pickDeleteQ', { n: picked.size })}</span>
                  <button type="button" onClick={() => setBulkConfirm(false)} className="h-10 rounded-full px-4 text-[13px] hover:bg-surface-2">{t('studio.w.no')}</button>
                  <button type="button" disabled={bulkBusy} onClick={bulkDelete} className="inline-flex h-10 items-center gap-2 rounded-full bg-danger px-4 text-[13px] font-medium text-white">{bulkBusy && <Spinner className="size-3.5" />}{t('studio.w.yes')}</button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {albums.filter(a => a.id !== album).length > 0 && (
                    <select value="" disabled={bulkBusy} onChange={e => bulkMove(e.target.value)} aria-label={t('album.pickMove')}
                      className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-base outline-none focus:border-ink md:text-[13.5px]">
                      <option value="">{t('album.pickMove')}</option>
                      {albums.filter(a => a.id !== album).map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
                    </select>
                  )}
                  <button type="button" disabled={bulkBusy} onClick={() => setBulkConfirm(true)} className="h-10 rounded-full border border-line px-4 text-[13px] text-danger transition-colors hover:bg-danger/10">{t('album.pickDelete')}</button>
                  {bulkBusy && <Spinner className="size-4 text-muted" />}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
      )}
    </div>
  );
}

function WorkRow({ work: w, index, albums, offPlan, isCover, backend, onChange, onDelete, onCover, onCommitOrder, isAlbumCover, onAlbumCover, picking, picked, onPick }) {
  const { t } = useI18n();
  const controls = useDragControls();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [titles, setTitles] = useState({ title_ka: w.title_ka, title_en: w.title_en });
  const [saving, setSaving] = useState(false);

  const save = async patch => {
    setSaving(true);
    try { onChange(await backend.updateWork(w.id, patch)); } finally { setSaving(false); }
  };
  const blur = k => () => { if (titles[k] !== w[k]) save({ [k]: titles[k] }); };
  const toggleCat = c => save({ categories: w.categories.includes(c) ? w.categories.filter(x => x !== c) : [...w.categories, c] });
  const album = albums.find(a => a.id === w.album_id);
  const title = w.title_ka || w.title_en;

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
      className="relative overflow-hidden rounded-xl border border-line bg-surface"
    >
      <div className={cn('flex items-center gap-2 p-1.5 sm:gap-3 sm:p-2.5', picking && 'cursor-pointer', picked && 'bg-accent/8')} onClick={picking ? onPick : undefined}>
        {picking ? (
          <span role="checkbox" aria-checked={picked} aria-label={title || t('studio.w.untitled')} className={cn('grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors', picked ? 'border-accent bg-accent text-white' : 'border-line-2')}>
            {picked && <CheckIcon className="size-3.5" />}
          </span>
        ) : (
        <button
          type="button"
          aria-label={t('studio.w.drag')}
          onPointerDown={e => controls.start(e)}
          className="grid h-14 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink active:cursor-grabbing"
        >
          <svg viewBox="0 0 10 16" className="h-4 w-2.5" aria-hidden>{[3, 8, 13].flatMap(y => [2, 8].map(x => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="currentColor" />))}</svg>
        </button>
        )}

        <button type="button" onClick={picking ? undefined : () => setOpen(o => !o)} tabIndex={picking ? -1 : undefined} className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:size-16 md:size-20" style={{ backgroundColor: w.tone }} aria-label={t('studio.w.edit')}>
          {w.thumb_url && <img src={w.thumb_url} alt="" draggable="false" className={cn('size-full object-cover transition-[opacity,filter] duration-300', (w.hidden || offPlan) && 'opacity-40 grayscale')} />}
          <span className="absolute left-1 top-1 rounded-full bg-surface/90 px-1.5 font-mono text-[10px] text-ink">{String(index + 1).padStart(2, '0')}</span>
          {isAlbumCover && <span className="absolute inset-x-0 bottom-0 bg-ink/75 py-0.5 text-center text-[10px] text-canvas">{t('studio.w.coverShort')}</span>}
          {isCover && <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-surface/90 text-ink" title={t('studio.w.isCover')}><svg viewBox="0 0 20 20" className="size-2.5" aria-hidden><path d="M10 2.8l2.1 4.4 4.8.6-3.5 3.3.9 4.8L10 13.6l-4.3 2.3.9-4.8-3.5-3.3 4.8-.6z" fill="currentColor" /></svg></span>}
        </button>

        <button type="button" onClick={picking ? undefined : () => setOpen(o => !o)} tabIndex={picking ? -1 : undefined} className="min-w-0 flex-1 text-left">
          <span className={cn('block truncate text-[14px]', !title && 'text-muted')}>{title || t('studio.w.untitled')}</span>
          <span className="mt-0.5 block truncate text-[12px] text-muted">
            {[album?.title ?? t('album.none'), ...w.categories.slice(0, 2).map(c => t(`cat.${c}`))].join(' · ')}
          </span>
          {w.hidden && <span className="mt-0.5 block text-[12px] text-accent">{t('studio.w.hidden')}</span>}
          {offPlan && <span className="mt-0.5 block text-[12px] text-muted">{t('studio.w.offPlan')}</span>}
        </button>

        {!picking && (
        <div className="flex shrink-0 items-center gap-0.5">
          {saving && <Spinner className="mr-1 size-3.5 text-muted" />}
          {w.kind === 'photo' && (
            <IconBtn className="hidden sm:grid" label={t(isCover ? 'studio.w.isCover' : 'studio.w.cover')} active={isCover} onClick={isCover ? undefined : onCover}>
              <path d="M10 2.8l2.1 4.4 4.8.6-3.5 3.3.9 4.8L10 13.6l-4.3 2.3.9-4.8-3.5-3.3 4.8-.6z" fill={isCover ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            </IconBtn>
          )}
          <IconBtn label={t('studio.w.edit')} active={open} onClick={() => setOpen(o => !o)}>
            <path d="M12.8 4.2l3 3L7.5 15.5H4.5v-3z M11 6l3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
          </IconBtn>
          <IconBtn label={t('studio.w.delete')} danger onClick={() => setConfirm(true)}>
            <path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
          </IconBtn>
        </div>
        )}
      </div>

      {/* delete: its own line, so nothing squeezes on a phone */}
      <AnimatePresence initial={false}>
        {confirm && (
          <motion.div key="confirm" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease }} className="overflow-hidden">
            <div className="flex items-center gap-2 border-t border-line bg-accent/5 px-3 py-2.5">
              <span className="min-w-0 flex-1 text-[13px]">{t('studio.w.confirmLong')}</span>
              <button type="button" onClick={() => setConfirm(false)} className="h-9 rounded-full px-4 text-[13px] hover:bg-surface-2">{t('studio.w.no')}</button>
              <button type="button" onClick={async () => { await backend.deleteWork(w.id); onDelete(); }} className="h-9 rounded-full bg-danger px-4 text-[13px] font-medium text-white">{t('studio.w.yes')}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* details: opened on demand */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="edit" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
            <div className="grid gap-4 border-t border-line p-3 md:p-4">
              <div className="grid gap-2 md:grid-cols-2">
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
                    className="h-11 w-full rounded-lg border border-line bg-surface-2/50 px-3 text-base outline-none transition-colors placeholder:text-muted/70 focus:border-ink focus:bg-surface md:text-[14px]"
                  />
                ))}
              </div>
              {albums.length > 0 && (
                <label className="grid gap-1.5 text-[12.5px] text-muted">
                  {t('album.label')}
                  <select value={album ? w.album_id : ''} onChange={e => e.target.value && save({ album_id: e.target.value })}
                    className={cn('h-11 rounded-lg border bg-surface px-3 text-base text-ink outline-none focus:border-ink md:text-[14px]', album ? 'border-line' : 'border-accent')}>
                    {!album && <option value="">{t('album.choose')}</option>}
                    {albums.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
                  </select>
                </label>
              )}
              <div className="grid gap-1.5">
                <span className="text-[12.5px] text-muted">{t('studio.w.cats')}</span>
                <div className="flex flex-wrap gap-1.5">
                  {[...CATEGORIES, 'other'].map(c => <Chip key={c} active={w.categories.includes(c)} onClick={() => toggleCat(c)}>{t(`cat.${c}`)}</Chip>)}
                </div>
              </div>
              {w.kind === 'photo' && onAlbumCover && (
                <button type="button" onClick={isAlbumCover ? undefined : onAlbumCover} disabled={isAlbumCover}
                  className={cn('inline-flex h-10 items-center gap-2 justify-self-start rounded-full border px-4 text-[13px] transition-colors', isAlbumCover ? 'border-ink bg-ink text-canvas' : 'border-line hover:border-ink')}>
                  {isAlbumCover && <CheckIcon className="size-3.5" />}
                  {t(isAlbumCover ? 'studio.w.isAlbumCover' : 'studio.w.albumCover')}
                </button>
              )}
              {w.kind === 'photo' && (
                <button type="button" onClick={isCover ? undefined : onCover} disabled={isCover}
                  className={cn('inline-flex h-10 items-center gap-2 justify-self-start rounded-full border px-4 text-[13px] transition-colors sm:hidden', isCover ? 'border-ink bg-ink text-canvas' : 'border-line hover:border-ink')}>
                  <svg viewBox="0 0 20 20" className="size-4" aria-hidden><path d="M10 2.8l2.1 4.4 4.8.6-3.5 3.3.9 4.8L10 13.6l-4.3 2.3.9-4.8-3.5-3.3 4.8-.6z" fill={isCover ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
                  {t(isCover ? 'studio.w.isCover' : 'studio.w.cover')}
                </button>
              )}
              <p className="truncate font-mono text-[11px] text-muted" title={exifLine(w.exif) || undefined}>
                <span className="text-ink/70">{t('exif.title')}:</span> {exifLine(w.exif) || t('exif.none')}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}

function IconBtn({ label, onClick, active, danger, className, children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={active || undefined}
      className={cn('grid size-10 place-items-center rounded-full transition-colors', className,
        active ? 'text-ink' : 'text-muted', danger ? 'hover:bg-danger/10 hover:text-danger' : 'hover:bg-surface-2 hover:text-ink', !onClick && 'cursor-default')}>
      <svg viewBox="0 0 20 20" className="size-[18px]" aria-hidden>{children}</svg>
    </button>
  );
}

/** All · each album · + new album. With an album picked: rename or delete it. */
/** An open album: back to all albums, its name (edit in place), its link and delete. */
function AlbumBar({ albums, works, loose, active, onBack, onSave, onCat, onDelete, fresh, slug, canHide }) {
  const { t } = useI18n();
  const [confirm, setConfirm] = useState(false);
  const current = albums.find(a => a.id === active);
  // A just-made album: its name is selected, so typing replaces "Album 2".
  const nameRef = useRef(null);
  useEffect(() => {
    if (!fresh || current?.id !== fresh) return undefined;
    const id = setTimeout(() => { nameRef.current?.focus(); nameRef.current?.select(); }, 60);
    return () => clearTimeout(id);
  }, [fresh, current?.id]);
  const [title, setTitle] = useState(current?.title ?? '');
  useEffect(() => { setTitle(current?.title ?? ''); setConfirm(false); }, [current?.id, current?.title]);

  const rename = () => {
    const v = title.replace(/\s+/g, ' ').trim().slice(0, ALBUM_TITLE_MAX);
    if (!current || !v || v === current.title) { setTitle(current?.title ?? ''); return; }
    onSave(albums.map(a => (a.id === current.id ? { ...a, title: v } : a)));
  };
  const count = active === 'none' ? loose : works.filter(w => w.album_id === active).length;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="grid gap-3">
      <button type="button" onClick={onBack} className="inline-flex h-9 w-fit items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[13px] shadow-card transition-colors hover:border-ink/40">
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M10 3 5 8l5 5" /></svg>
        {t('album.allAlbums')}
      </button>
      {current ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[16px] border border-line bg-surface p-2.5 shadow-card">
          <input key={current.id} ref={nameRef} value={title} maxLength={ALBUM_TITLE_MAX} aria-label={t('album.rename')} onChange={e => setTitle(e.target.value)} onBlur={rename} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
            className="h-10 min-w-0 flex-1 basis-48 rounded-xl border border-transparent bg-surface-2/70 px-3 text-base font-medium outline-none hover:border-line focus:border-ink focus:bg-surface md:text-[15px]" />
          <AlbumCatSelect value={current.cat} onChange={v => onCat(current.id, v)} />
          <span className="font-mono text-[12px] text-muted">{t('album.count', { n: count })}</span>
          {slug && count > 0 && <LinkCopy url={albumUrl({ slug }, current.id)} text={t('album.copyLink')} />}
          <span className="ml-auto">
            {confirm ? (
              <span className="inline-flex flex-wrap items-center gap-1 text-[12px]">
                <span className="px-1 text-muted">{count ? t('album.deleteConfirmN', { n: count }) : t('album.deleteConfirm')}</span>
                <button type="button" onClick={() => onDelete(current.id)} className="rounded-full bg-danger px-3 py-1.5 text-white">{t('studio.w.yes')}</button>
                <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-3 py-1.5 hover:bg-surface-2">{t('studio.w.no')}</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirm(true)} className="rounded-full px-3 py-1.5 text-[12px] text-muted transition-colors hover:bg-danger/10 hover:text-danger">{t('album.delete')}</button>
            )}
          </span>
        </div>
      ) : (
        <p className="text-[17px] font-medium">{t('album.none')}</p>
      )}
      {current && <AlbumDetails key={current.id} album={current} canHide={canHide} slug={slug} hasPhotos={count > 0}
        onSave={patch => onSave(albums.map(a => (a.id === current.id ? { ...a, ...patch } : a)))} />}
    </motion.div>
  );
}

const YEARS = (() => { const y = new Date().getFullYear(); return Array.from({ length: 16 }, (_, i) => String(y - i)); })();

/** An album's optional line about the shoot (place, month, a few words) and its "link only" switch. */
function AlbumDetails({ album, canHide, slug, hasPhotos, onSave }) {
  const { t, lang } = useI18n();
  const [place, setPlace] = useState(album.place ?? '');
  const [note, setNote] = useState(album.note ?? '');
  const [y, m] = String(album.date ?? '').split('-');
  const commit = (k, v, max) => { const c = v.replace(/\s+/g, ' ').trim().slice(0, max); if (c !== (album[k] ?? '')) onSave({ [k]: c || undefined }); };
  const setDate = (ny, nm) => onSave({ date: ny ? (nm ? `${ny}-${nm}` : ny) : undefined });
  const field = 'h-10 rounded-xl border border-line bg-surface-2/50 px-3 text-base outline-none transition-colors placeholder:text-muted/70 focus:border-ink focus:bg-surface md:text-[14px]';
  return (
    <div className="grid gap-3 rounded-[16px] border border-line bg-surface p-3 shadow-card">
      <p className="text-[12.5px] text-muted">{t('album.details')}</p>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <input value={place} maxLength={ALBUM_PLACE_MAX} placeholder={t('album.placePh')} aria-label={t('album.place')}
          onChange={e => setPlace(e.target.value)} onBlur={() => commit('place', place, ALBUM_PLACE_MAX)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} className={field} />
        <div className="grid grid-cols-2 gap-2 sm:contents">
          <select value={m ?? ''} disabled={!y} onChange={e => setDate(y, e.target.value)} aria-label={t('album.month')} className={cn(field, !m && 'text-muted')}>
            <option value="">{t('album.month')}</option>
            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(mm => <option key={mm} value={mm}>{fmtMonth(`2000-${mm}`, lang).replace(' 2000', '')}</option>)}
          </select>
          <select value={y ?? ''} onChange={e => setDate(e.target.value, m)} aria-label={t('album.year')} className={cn(field, !y && 'text-muted')}>
            <option value="">{t('album.year')}</option>
            {YEARS.map(yy => <option key={yy} value={yy}>{yy}</option>)}
          </select>
        </div>
      </div>
      <textarea value={note} maxLength={ALBUM_NOTE_MAX} rows={2} placeholder={t('album.notePh')} aria-label={t('album.note')}
        onChange={e => setNote(e.target.value)} onBlur={() => commit('note', note, ALBUM_NOTE_MAX)}
        className={cn(field, 'h-auto resize-none py-2.5 leading-relaxed')} />
      <div className="grid gap-1.5 border-t border-line pt-3">
        {canHide ? (
          <Toggle checked={!!album.hidden} onChange={v => onSave({ hidden: v || undefined })} label={<span className="grid"><span>{t('album.hidden')}</span><span className="text-[12.5px] text-muted">{t('album.hiddenSub')}</span></span>} />
        ) : (
          <a href="/pricing" className="flex items-center gap-3 text-[14px] text-muted">
            <span className="grid h-7 w-12 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-[12px]">Pro</span>
            <span className="grid"><span className="text-ink/80">{t('album.hidden')}</span><span className="text-[12.5px]">{t('album.hiddenPro')}</span></span>
          </a>
        )}
        {album.hidden && canHide && slug && hasPhotos && <LinkCopy url={albumUrl({ slug }, album.id)} text={t('album.copyLink')} />}
      </div>
    </div>
  );
}

/** All albums as cover cards (first photo, name, count); one more card makes a new album. */
function AlbumGrid({ albums, works, loose, max, total, onOpen, onCreate, onMove, onDelete }) {
  const { t } = useI18n();
  const [creating, setCreating] = useState(false);
  // Deleting from the grid takes two taps: the bin asks first, on the card itself.
  const [asking, setAsking] = useState(null);
  const [deleting, setDeleting] = useState(null);
  // No photos anywhere yet: one empty album card next to "New album" says nothing. Show only
  // "New album", and let it open the empty album that is already there instead of making another.
  const blank = total === 0 && !loose.length && albums.length > 0 && albums.every(a => !works.some(w => w.album_id === a.id));
  const cards = blank ? [] : [...albums.map(a => ({ ...a, list: works.filter(w => w.album_id === a.id) })), ...(loose.length ? [{ id: 'none', title: t('album.none'), list: loose }] : [])];
  const atLimit = !blank && albums.length >= Math.min(max, ALBUMS_MAX);
  return (
    <div className="grid gap-3">
      <p className="meta">{t('album.title')} · {t('album.count', { n: total })}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((a, i) => {
          const cover = (a.list.find(w => w.id === a.cover && w.thumb_url) ?? a.list.find(w => w.thumb_url && !w.hidden) ?? a.list.find(w => w.thumb_url))?.thumb_url;
          const pos = albums.findIndex(x => x.id === a.id);
          const arrow = 'grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/75 disabled:opacity-0';
          return (
            <motion.div key={a.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.04, ease }} className="relative">
              <motion.button type="button" onClick={() => onOpen(a.id)} whileTap={{ scale: 0.97 }} className="group grid w-full gap-2 text-left">
                <span className="relative block aspect-[4/5] overflow-hidden rounded-[14px] border border-line bg-surface-2 shadow-card">
                  {cover && <img src={cover} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />}
                  {/* An album with no photos yet: say what to do next. */}
                  {!a.list.length && (
                    <span className="absolute inset-0 grid place-content-center justify-items-center gap-2.5 p-3 text-center">
                      <span className="grid size-10 place-items-center rounded-full bg-ink text-[20px] font-light leading-none text-canvas">+</span>
                      <span className="text-[13px] font-medium leading-snug">{t('album.continue')}</span>
                      <span className="text-[11.5px] leading-snug text-muted">{t('album.continueSub')}</span>
                    </span>
                  )}
                  <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 font-mono text-[11px] text-white backdrop-blur">{a.list.length}</span>
                </span>
                <span className="min-w-0 px-0.5">
                  <span className="block truncate text-[14px] font-medium">{a.title}</span>
                  {a.cat && <span className="block truncate text-[12px] text-muted">{t(`cat.${a.cat}`)}</span>}
                  {a.hidden && <span className="mt-0.5 inline-flex items-center gap-1 text-[12px] text-accent"><svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>{t('album.hiddenTag')}</span>}
                </span>
              </motion.button>
              {/* Delete: the bin asks once more on the card before anything goes. */}
              {pos >= 0 && (
                asking === a.id ? (
                  <span className="absolute inset-x-0 top-0 grid aspect-[4/5] place-content-center justify-items-center gap-2.5 rounded-[14px] bg-black/80 p-3 text-center text-white backdrop-blur-sm">
                    <span className="text-[13px] font-medium leading-snug">{a.list.length ? t('album.deleteConfirmN', { n: a.list.length }) : t('album.deleteConfirm')}</span>
                    <span className="flex flex-wrap justify-center gap-2">
                      <button type="button" disabled={deleting === a.id} onClick={async () => { setDeleting(a.id); try { await onDelete(a.id); } finally { setDeleting(null); setAsking(null); } }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-danger px-4 text-[13px] font-medium text-white">{deleting === a.id && <Spinner className="size-3.5" />}{t('album.deleteYes')}</button>
                      <button type="button" onClick={() => setAsking(null)} className="h-9 rounded-full border border-white/30 px-4 text-[13px]">{t('studio.w.no')}</button>
                    </span>
                  </span>
                ) : (
                  <button type="button" onClick={() => setAsking(a.id)} aria-label={t('album.delete')} title={t('album.delete')}
                    className="absolute left-2 top-2 grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-danger">
                    <svg viewBox="0 0 20 20" className="size-4" aria-hidden><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" /></svg>
                  </button>
                )
              )}
              {/* Order on the profile: move the album one place earlier or later. */}
              {pos >= 0 && albums.length > 1 && asking !== a.id && (
                <span className="absolute right-2 top-2 flex gap-1.5">
                  <button type="button" disabled={pos === 0} onClick={() => onMove(a.id, -1)} aria-label={t('album.moveEarlier')} title={t('album.moveEarlier')} className={arrow}>
                    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M10 3 5 8l5 5" /></svg>
                  </button>
                  <button type="button" disabled={pos === albums.length - 1} onClick={() => onMove(a.id, 1)} aria-label={t('album.moveLater')} title={t('album.moveLater')} className={arrow}>
                    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 3l5 5-5 5" /></svg>
                  </button>
                </span>
              )}
            </motion.div>
          );
        })}
        {atLimit ? (
          <a href="/pricing" className="grid aspect-[4/5] place-items-center rounded-[14px] border border-dashed border-line-2 p-4 text-center text-[12.5px] text-muted underline decoration-line underline-offset-4 hover:text-ink">{t('album.limit', { n: max })}</a>
        ) : (
          <motion.button type="button" disabled={creating} whileTap={{ scale: 0.97 }}
            onClick={async () => { if (blank) return onOpen(albums[0].id); setCreating(true); try { await onCreate(); } finally { setCreating(false); } }}
            className="grid aspect-[4/5] place-items-center content-center gap-3 rounded-[14px] border border-dashed border-line-2 text-[13.5px] text-muted transition-colors hover:border-ink hover:text-ink">
            <span className="grid size-11 place-items-center rounded-full bg-ink text-[22px] font-light leading-none text-canvas">{creating ? <Spinner className="size-4" /> : '+'}</span>
            {t('album.new')}
          </motion.button>
        )}
      </div>
    </div>
  );
}

/** No albums yet: one tap makes the first, and uploading opens up. */
function FirstAlbum({ onCreate }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <motion.button
      type="button"
      onClick={async () => { setBusy(true); try { await onCreate(); } finally { setBusy(false); } }}
      disabled={busy}
      whileTap={{ scale: 0.98 }}
      className="group grid grid-cols-[minmax(0,1fr)] justify-items-center gap-4 rounded-[18px] border border-dashed border-line-2 bg-surface px-5 py-14 text-center transition-colors hover:border-ink/50 sm:px-6"
    >
      <motion.span whileHover={{ rotate: 90 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }}
        className="grid size-16 place-items-center rounded-full bg-ink text-[30px] font-light leading-none text-canvas shadow-btn">
        {busy ? <Spinner className="size-5" /> : '+'}
      </motion.span>
      <span className="text-[clamp(1.15rem,1rem+0.6vw,1.5rem)] font-medium tracking-[-0.02em]">{t('album.firstTitle')}</span>
      <span className="w-full max-w-[44ch] text-[13px] text-muted">{t('album.firstSub')}</span>
    </motion.button>
  );
}

function StageIcon({ stage }) {
  if (stage === 'done') return <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="grid size-6 place-items-center rounded-full bg-available text-white"><CheckIcon className="size-3" /></motion.span>;
  if (stage === 'error') return <span className="grid size-6 place-items-center rounded-full bg-danger/15 font-mono text-[12px] text-danger">!</span>;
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
        <a href="/pricing" className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-[13.5px] font-medium text-canvas shadow-btn transition-transform active:scale-[0.97]">
          {t('studio.plan.see')} <span aria-hidden>→</span>
        </a>
      )}
    </motion.div>
  );
}

/** The album's genre: one of the site's categories, or none. */
export function AlbumCatSelect({ value, onChange, className }) {
  const { t } = useI18n();
  return (
    <select value={value ?? ''} onChange={e => onChange(e.target.value || null)} aria-label={t('album.cat')}
      className={cn('h-10 rounded-xl border border-line bg-surface px-3 text-[13.5px] outline-none focus:border-ink', !value && 'text-muted', className)}>
      <option value="">{t('album.catNone')}</option>
      {CATEGORIES.map(c => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
    </select>
  );
}
