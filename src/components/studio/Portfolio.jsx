import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { looksSexual } from '../../lib/check/nsfw';
import LinkCopy from '../LinkCopy';
import { albumUrl } from '../../lib/shareCard';
import { AnimatePresence, Reorder, motion, useDragControls, useMotionValue, useSpring } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { CATEGORIES } from '../../data/catalog';
import { ALBUMS_MAX, ALBUM_CAT_MAX, ALBUM_NOTE_MAX, ALBUM_PLACE_MAX, ALBUM_TITLE_MAX, albumCatPatches, cleanAlbums, newAlbumId } from '../../lib/backend/shape';
import { limitsOf, planOf } from '../../lib/plans';
import { exifLine, sortByTaken } from '../../lib/backend/exif';
import { cn, fmtMonth } from '../../lib/util';
import { CheckIcon } from '../Icons';
import { Card, Chip, Spinner, Toggle, useErrorText } from './ui';

const ACCEPT = 'image/jpeg,image/png,image/webp';
const ease = [0.16, 1, 0.3, 1];

/** From tablet width up the photos show as a compact grid; on a phone, as the list. */
const WIDE = '(min-width: 768px)';
const subscribeWide = cb => { const m = matchMedia(WIDE); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
const useWide = () => useSyncExternalStore(subscribeWide, () => matchMedia(WIDE).matches, () => false);

/**
 * Upload + arrange. Files are processed one at a time (decode, resize,
 * measure tone) so a phone with 30 photos selected doesn't run out of memory.
 */
export default function Portfolio({ backend, profile, works, setWorks, onChanged, onFocus, closeKey }) {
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
  const shownIds = new Set(works.filter(w => !w.hidden && !w.review).slice(0, limit).map(w => w.id));
  const overLimit = works.filter(w => !w.hidden && !w.review && !shownIds.has(w.id)).length;
  // Photos the check flagged: uploaded, but off the site until an admin looks.
  const inReview = works.filter(w => w.review && !w.hidden).length;
  const wide = useWide();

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
  // Tells the dashboard whether an album is open (a tab tap closes it first).
  useEffect(() => { onFocus?.(!!album); }, [album]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (closeKey) setAlbum(null); }, [closeKey]);
  const shown = album === 'none' ? loose : works.filter(w => w.album_id === album);
  const top = useRef(null);
  const openAlbum = id => {
    setAlbum(id);
    // closing: keep the album grid's top in view (opening is a pop-up of its own, the page stays put)
    if (!id) requestAnimationFrame(() => { const el = top.current; if (el && el.getBoundingClientRect().top < 120) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 160 }); });
  };
  // The open album is a pop-up over the blurred page: nothing else to look at while adding photos.
  // The page underneath holds still, Escape closes it.
  const sheet = useRef(null);
  useEffect(() => {
    if (!album) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const onKey = e => { if (e.key === 'Escape' && !document.activeElement?.matches('input, textarea, select')) setAlbum(null); };
    addEventListener('keydown', onKey);
    sheet.current?.scrollTo(0, 0);
    return () => { document.documentElement.style.overflow = prev; removeEventListener('keydown', onKey); };
  }, [album]);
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
        // The look for sexual content runs alongside processing; the row is saved with its answer.
        const review = looksSexual(file);
        const w = await backend.addWork(file, { ...(albumId ? { album_id: albumId } : {}), review }, stage => update(key, { stage }));
        setWorks(ws => [...ws, w]);
        update(key, { stage: w.review ? 'review' : 'done' });
        setTimeout(() => setQueue(q => q.filter(x => x.key !== key)), w.review ? 5000 : 1600);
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
  // The grid on wide screens: the new order of the shown photos, kept in place among the rest and saved.
  const orderShown = sub => {
    const ids = new Set(sub.map(w => w.id));
    let i = 0;
    const next = works.map(w => (ids.has(w.id) ? sub[i++] : w));
    setWorks(next);
    backend.reorderWorks(next.map(w => w.id)).catch(() => {});
  };

  // The open album's cover: the photo picked for it, else its first.
  const albumInfo = albums.find(a => a.id === album);
  const coverId = (albumInfo?.cover && shown.some(w => w.id === albumInfo.cover)) ? albumInfo.cover : shown[0]?.id;
  const setAlbumCover = id => saveAlbums(albums.map(a => (a.id === album ? { ...a, cover: id } : a)));
  const orderAlbums = ids => {
    const next = ids.map(id => albums.find(a => a.id === id)).filter(Boolean);
    if (next.length === albums.length && next.some((a, i) => a.id !== albums[i].id)) saveAlbums(next);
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

  const upDone = queue.filter(q => ['done', 'review', 'error'].includes(q.stage)).length;
  const upBusy = queue.length > upDone;
  const body = (
    <div ref={album ? undefined : top} className={cn('grid grid-cols-[minmax(0,1fr)] gap-5', album ? 'pb-10' : 'pb-24')}>
      {inReview > 0 && (
        <div className="flex items-start gap-3 rounded-[16px] border border-accent/30 bg-accent/8 px-4 py-3.5 text-[13.5px] leading-relaxed">
          <ClockIcon className="mt-0.5 size-4 shrink-0 text-accent" />
          <p><span className="font-medium">{t(inReview === works.filter(w => !w.hidden).length ? 'studio.review.all' : 'studio.review.some', { n: inReview })}</span> {t('studio.review.sub')}</p>
        </div>
      )}
      {!albums.length && !loose.length ? (
        <FirstAlbum onCreate={createAlbum} />
      ) : !album ? (
        <AlbumGrid albums={albums} works={works} loose={loose} max={limitsOf(profile).albums} total={works.length} onOpen={openAlbum} onCreate={createAlbum} onOrder={orderAlbums} onDelete={deleteAlbum}
          slug={profile.slug} onRename={(id, title) => saveAlbums(albums.map(a => (a.id === id ? { ...a, title } : a)))} />
      ) : (
        <AlbumBar slug={profile.slug} albums={albums} works={works} loose={loose.length} active={album} onBack={() => openAlbum(null)} onSave={saveAlbums} fresh={fresh}
          canHide={!!limitsOf(profile).custom}
          onCatText={(id, text) => saveAlbums(albums.map(a => (a.id === id ? { ...a, catText: text || undefined, ...(text ? { cat: undefined } : {}) } : a)))}
          onCat={async (id, cat) => {
            // the album's genre goes onto its photos too, so they show under that genre on the site
            await saveAlbums(albums.map(a => (a.id === id ? { ...a, cat: cat || undefined } : a)));
            for (const { id: wid, categories } of albumCatPatches(works, id, cat)) {
              const nw = await backend.updateWork(wid, { categories }).catch(() => null);
              if (nw) setWorks(ws => ws.map(x => (x.id === nw.id ? nw : x)));
            }
          }}
          onDelete={deleteAlbum}
          upload={!inAlbum ? null : full ? (
        <LimitCard limit={limit} free={free} />
      ) : (
      <motion.label
        aria-busy={upBusy}
        onDragOver={e => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}
        animate={{ scale: over ? 1.01 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className={cn(
          'relative grid cursor-pointer place-content-center justify-items-center overflow-hidden rounded-[18px] border border-dashed px-5 py-5 text-center md:py-7 transition-colors duration-300',
          over ? 'border-accent bg-accent/5' : 'border-line-2 bg-surface hover:border-ink/40',
        )}
      >
        <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" onChange={e => { add([...e.target.files]); e.target.value = ''; }} />
        {/* while photos go up, the box itself says so: a spinner and how many are ready */}
        {upBusy ? (
          <>
            <Spinner className="size-7 text-accent" />
            <p className="mt-3 text-[16px] font-medium tracking-[-0.01em] md:text-[18px]">{t('studio.drop.busy', { n: upDone, total: queue.length })}</p>
            <p className="mt-1 text-[12.5px] text-muted">{t('studio.drop.busySub')}</p>
          </>
        ) : (
          <>
            <UploadGlyph active={over} />
            <p className="mt-3 text-[16px] font-medium tracking-[-0.01em] md:text-[18px]">{t('studio.drop.title')}</p>
            <p className="mt-1 text-[12.5px] text-muted">{t('album.uploadInto', { name: albums.find(a => a.id === album)?.title })}</p>
            <span className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 text-[13.5px] font-medium text-canvas shadow-btn">{t('studio.drop.choose')}</span>
            <Usage n={works.length} max={limit} className="mt-4 w-40" />
          </>
        )}
      </motion.label>
      )} />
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
                    <span className={cn('block text-[12px]', q.stage === 'error' ? 'text-danger' : q.stage === 'review' ? 'text-accent' : 'text-muted')}>{q.error ?? (q.stage === 'queued' ? '…' : t(`studio.stage.${q.stage}`))}</span>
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
        {wide ? (
          <WorkGrid works={shown} albums={albums} backend={backend} shownIds={shownIds} coverWorkId={profile.cover_work_id}
            albumCoverId={inAlbum ? coverId : null} onAlbumCover={inAlbum ? setAlbumCover : null}
            picking={picking} picked={picked} onPick={togglePick} onOrder={orderShown}
            onChange={nw => setWorks(ws => ws.map(x => (x.id === nw.id ? nw : x)))}
            onDelete={id => setWorks(ws => ws.filter(x => x.id !== id))}
            onCover={async id => { await backend.updateProfile({ cover_work_id: id }); onChanged(); }} />
        ) : (
        <Reorder.Group axis="y" values={shown} onReorder={reorderShown} className="grid gap-2">
          {shown.map((w, i) => (
            <WorkRow key={w.id} work={w} index={i} albums={albums} offPlan={!w.hidden && !w.review && !shownIds.has(w.id)} isCover={profile.cover_work_id === w.id} backend={backend}
              isAlbumCover={inAlbum && coverId === w.id} onAlbumCover={inAlbum ? () => setAlbumCover(w.id) : null}
              picking={picking} picked={picked.has(w.id)} onPick={() => togglePick(w.id)}
              onCommitOrder={commitOrder}
              onChange={nw => setWorks(ws => ws.map(x => (x.id === nw.id ? nw : x)))}
              onDelete={() => setWorks(ws => ws.filter(x => x.id !== w.id))}
              onCover={async () => { await backend.updateProfile({ cover_work_id: w.id }); onChanged(); }}
            />
          ))}
        </Reorder.Group>
        )}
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
  if (!album) return <div ref={top}>{body}</div>;
  return (
    <>
      <div ref={top} />
      {createPortal(
        <motion.div
          ref={sheet}
          data-lenis-prevent
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[85] overflow-y-auto overscroll-contain bg-canvas/60 backdrop-blur-xl"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.4, ease }}
            className="container-x mx-auto max-w-[1180px] py-4 md:py-8"
          >
            {body}
          </motion.div>
        </motion.div>,
        document.body,
      )}
    </>
  );
}

function WorkRow({ work: w, index, albums, offPlan, isCover, backend, onChange, onDelete, onCover, onCommitOrder, isAlbumCover, onAlbumCover, picking, picked, onPick }) {
  const { t } = useI18n();
  const controls = useDragControls();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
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
          {w.thumb_url && <img src={w.thumb_url} alt="" draggable="false" className={cn('size-full object-cover transition-[opacity,filter] duration-300', (w.hidden || offPlan || w.review) && 'opacity-40 grayscale')} />}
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
          {w.review && !w.hidden && <span className="mt-0.5 flex items-center gap-1 text-[12px] text-accent"><ClockIcon className="size-3" />{t('studio.w.review')}</span>}
          {offPlan && <span className="mt-0.5 block text-[12px] text-muted">{t('studio.w.offPlan')}</span>}
        </button>

        {!picking && (
        <div className="flex shrink-0 items-center gap-0.5">
          {saving && <Spinner className="mr-1 size-3.5 text-muted" />}
          {/* the star: inside an album it picks the album's cover, else the profile's */}
          {w.kind === 'photo' && (() => {
            const al = !!onAlbumCover; const on = al ? isAlbumCover : isCover;
            return (
              <IconBtn className="hidden sm:grid" label={t(al ? (on ? 'studio.w.isAlbumCover' : 'studio.w.albumCover') : (on ? 'studio.w.isCover' : 'studio.w.cover'))} active={on} onClick={on ? undefined : (al ? onAlbumCover : onCover)}>
                <rect x="3" y="4" width="14" height="12" rx="2" fill={on ? 'currentColor' : 'none'} fillOpacity={on ? 0.25 : 0} stroke="currentColor" strokeWidth="1.4" /><path d="M3.5 14l4-4 3 3 2-2 4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              </IconBtn>
            );
          })()}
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
            <WorkDetails work={w} albums={albums} backend={backend} onChange={onChange} onSaving={setSaving}
              isCover={isCover} onCover={onCover} isAlbumCover={isAlbumCover} onAlbumCover={onAlbumCover} className="border-t border-line p-3 md:p-4" />
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}

/** Wide screens: the album's photos as a compact grid. Drag a tile by the dots on top to change
 *  the order; tap a photo to edit it below the grid. */
function WorkGrid({ works: saved, albums, backend, shownIds, coverWorkId, albumCoverId, onAlbumCover, picking, picked, onPick, onOrder, onChange, onDelete, onCover }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving] = useState(false);
  const box = useRef(null);
  const { order, dragging, lifted, x, y, grab } = useSlotDrag(box, saved.map(w => w.id), ids => onOrder(ids.map(id => saved.find(w => w.id === id))));
  const works = order ? order.map(id => saved.find(w => w.id === id)).filter(Boolean) : saved;
  const panel = useRef(null);
  const current = works.find(w => w.id === editing);
  useEffect(() => { if (editing && !current) setEditing(null); }, [editing, current]);
  useEffect(() => { if (picking) setEditing(null); }, [picking]);
  const open = id => {
    setEditing(e => (e === id ? null : id));
    requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };
  const ball = 'pointer-events-auto grid size-8 place-items-center rounded-full bg-black/55 text-white shadow-card backdrop-blur transition-colors hover:bg-black/75';

  return (
    <div className="grid gap-3">
      <ul ref={box} className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2">
        {works.map((w, i) => {
          const off = !w.hidden && !w.review && !shownIds.has(w.id);
          const title = w.title_ka || w.title_en;
          // the star: inside an album it picks the album's cover, else the profile's
          const isCover = onAlbumCover ? albumCoverId === w.id : coverWorkId === w.id;
          const coverKey = onAlbumCover ? (isCover ? 'studio.w.isAlbumCover' : 'studio.w.albumCover') : (isCover ? 'studio.w.isCover' : 'studio.w.cover');
          const on = picked.has(w.id);
          return (
            <motion.li key={w.id} data-slot={w.id} layout={lifted !== w.id}
              animate={{ scale: dragging === w.id ? 1.05 : 1, opacity: dragging && dragging !== w.id ? 0.8 : 1 }}
              style={lifted === w.id ? { x, y } : undefined}
              transition={{ duration: 0.25, ease, layout: { duration: 0.3, ease } }}
              className={cn('group relative overflow-hidden rounded-xl border bg-surface transition-colors', lifted === w.id && 'z-20 shadow-lift', editing === w.id || dragging === w.id ? 'border-ink' : on ? 'border-accent' : 'border-line')}>
              {/* the handle: drag from here to change the order */}
              <div onPointerDown={picking ? undefined : grab(w.id)}
                title={t('studio.w.drag')} aria-label={t('studio.w.drag')}
                className={cn('flex h-7 touch-none select-none items-center justify-center text-muted', picking ? 'cursor-default opacity-30' : dragging === w.id ? 'cursor-grabbing text-ink' : 'cursor-grab hover:text-ink')}>
                <svg viewBox="0 0 16 10" className="h-2.5 w-4" aria-hidden>{[2, 8, 14].flatMap(x => [2.5, 7.5].map(y => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="currentColor" />))}</svg>
              </div>
              <button type="button" onClick={() => (picking ? onPick(w.id) : open(w.id))} aria-label={title || t('studio.w.edit')}
                className="relative block aspect-square w-full overflow-hidden bg-surface-2" style={{ backgroundColor: w.tone }}>
                {w.thumb_url && <img src={w.thumb_url} alt="" draggable="false" loading="lazy" className={cn('size-full object-cover transition-[opacity,filter,transform] duration-300', (w.hidden || off || w.review) && 'opacity-40 grayscale', on && 'scale-[0.94]')} />}
                <span className="absolute left-1.5 top-1.5 rounded-full bg-surface/90 px-1.5 font-mono text-[10px] text-ink">{String(i + 1).padStart(2, '0')}</span>
                {picking && (
                  <span className={cn('absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full border-2 transition-colors', on ? 'border-accent bg-accent text-white' : 'border-white/80 bg-black/30')}>
                    {on && <CheckIcon className="size-3.5" />}
                  </span>
                )}
                {w.review && !w.hidden && <span className="absolute inset-x-1.5 top-1/2 flex -translate-y-1/2 items-center justify-center gap-1 rounded-full bg-black/70 px-2 py-1 text-[11px] text-white"><ClockIcon className="size-3" />{t('studio.w.review')}</span>}
                {w.hidden && <span className="absolute inset-x-1.5 top-1/2 -translate-y-1/2 rounded-full bg-black/70 px-2 py-1 text-center text-[11px] text-white">{t('studio.w.hidden')}</span>}
              </button>
              {/* on the photo, bottom right: make it the profile's cover, delete */}
              {!picking && (
                <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                  {w.kind === 'photo' && (
                    // a worded pill, not an icon: "set as cover", or a white "cover" on the chosen one
                    <button type="button" onClick={isCover ? undefined : () => (onAlbumCover ? onAlbumCover(w.id) : onCover(w.id))} aria-label={t(coverKey)} title={t(coverKey)}
                      className={cn('pointer-events-auto inline-flex h-8 min-w-0 items-center truncate rounded-full px-2.5 text-[11.5px] font-medium shadow-card backdrop-blur transition-colors', isCover ? 'bg-white text-black' : 'bg-black/55 text-white hover:bg-black/75')}>
                      {t(isCover ? 'studio.w.coverOn' : 'studio.w.makeCover')}
                    </button>
                  )}
                  <button type="button" onClick={() => setConfirm(w.id)} aria-label={t('studio.w.delete')} title={t('studio.w.delete')} className={cn(ball, 'bg-danger/90 hover:bg-danger')}>
                    <svg viewBox="0 0 20 20" className="size-3.5" aria-hidden><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" /></svg>
                  </button>
                </div>
              )}
              {confirm === w.id && (
                <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 bg-black/80 p-2 text-center text-white backdrop-blur-sm">
                  <span className="text-[12.5px] leading-snug">{t('studio.w.confirmLong')}</span>
                  <span className="flex gap-1.5">
                    <button type="button" onClick={async () => { await backend.deleteWork(w.id); setConfirm(null); onDelete(w.id); }} className="h-8 rounded-full bg-danger px-3 text-[12px] font-medium">{t('studio.w.yes')}</button>
                    <button type="button" onClick={() => setConfirm(null)} className="h-8 rounded-full border border-white/30 px-3 text-[12px]">{t('studio.w.no')}</button>
                  </span>
                </div>
              )}
            </motion.li>
          );
        })}
      </ul>
      <div ref={panel}>
        <AnimatePresence initial={false}>
          {current && (
            <motion.div key={current.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.25, ease }}
              className="rounded-xl border border-line bg-surface">
              <div className="flex items-center gap-3 border-b border-line p-2.5">
                {current.thumb_url && <img src={current.thumb_url} alt="" className="size-12 rounded-lg object-cover" />}
                <span className="min-w-0 flex-1 truncate text-[14px]">{current.title_ka || current.title_en || t('studio.w.untitled')}</span>
                {saving && <Spinner className="size-3.5 text-muted" />}
                <button type="button" onClick={() => setEditing(null)} className="h-9 rounded-full px-4 text-[13px] text-muted hover:bg-surface-2 hover:text-ink">{t('album.pickDone')}</button>
              </div>
              <WorkDetails key={current.id} work={current} albums={albums} backend={backend} onChange={onChange} onSaving={setSaving}
                isCover={coverWorkId === current.id} onCover={() => onCover(current.id)}
                isAlbumCover={albumCoverId === current.id} onAlbumCover={onAlbumCover ? () => onAlbumCover(current.id) : null} className="p-3 md:p-4" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function ClockIcon({ className }) {
  return <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><circle cx="8" cy="8" r="6.2" /><path d="M8 4.6V8l2.3 1.5" /></svg>;
}

/** A photo's titles, album and cover buttons (its category comes from the album): under its row on a phone, under the grid on a wide screen. */
function WorkDetails({ work: w, albums, backend, onChange, onSaving, isCover, onCover, isAlbumCover, onAlbumCover, className }) {
  const { t } = useI18n();
  const [titles, setTitles] = useState({ title_ka: w.title_ka, title_en: w.title_en });
  const save = async patch => {
    onSaving?.(true);
    try { onChange(await backend.updateWork(w.id, patch)); } finally { onSaving?.(false); }
  };
  const blur = k => () => { if (titles[k] !== w[k]) save({ [k]: titles[k] }); };
  const album = albums.find(a => a.id === w.album_id);
  return (
    <div className={cn('grid gap-4', className)}>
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
      {w.kind === 'photo' && onAlbumCover && (
        <button type="button" onClick={isAlbumCover ? undefined : onAlbumCover} disabled={isAlbumCover}
          className={cn('inline-flex h-10 items-center gap-2 justify-self-start rounded-full border px-4 text-[13px] transition-colors sm:hidden', isAlbumCover ? 'border-ink bg-ink text-canvas' : 'border-line hover:border-ink')}>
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
      {/* computers, inside an album: the star picks the album's cover, so the profile's cover is a quiet link here */}
      {w.kind === 'photo' && onAlbumCover && (
        isCover
          ? <p className="hidden items-center gap-1.5 text-[12.5px] text-muted sm:flex"><CheckIcon className="size-3.5" />{t('studio.w.isCover')}</p>
          : <button type="button" onClick={onCover} className="hidden justify-self-start text-[12.5px] text-muted underline decoration-line underline-offset-4 hover:text-ink sm:block">{t('studio.w.cover')}</button>
      )}
      <p className="truncate font-mono text-[11px] text-muted" title={exifLine(w.exif) || undefined}>
        <span className="text-ink/70">{t('exif.title')}:</span> {exifLine(w.exif) || t('exif.none')}
      </p>
    </div>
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
function AlbumBar({ albums, works, loose, active, onBack, onSave, onCat, onCatText, onDelete, fresh, slug, canHide, upload }) {
  const { t } = useI18n();
  const [savedNote, setSavedNote] = useState(false);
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
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="inline-flex h-9 w-fit items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[13px] shadow-card transition-colors hover:border-ink/40">
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M10 3 5 8l5 5" /></svg>
          {t('album.allAlbums')}
        </button>
        {/* changes save by themselves; this button makes it plain: saves what is being typed and goes back to the albums */}
        <button type="button" disabled={savedNote} onClick={() => { document.activeElement?.blur?.(); setSavedNote(true); setTimeout(() => { setSavedNote(false); onBack(); }, 700); }}
          className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] shadow-card transition-colors', savedNote ? 'border-available bg-available text-white' : 'border-line bg-surface hover:border-ink/40')}>
          {savedNote && <CheckIcon className="size-3.5" />}{t(savedNote ? 'album.saved' : 'album.save')}
        </button>
      </div>
      {current ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[16px] border border-line bg-surface p-2.5 shadow-card">
          <label className="relative min-w-0 flex-1 basis-48">
            <input key={current.id} ref={nameRef} value={title} maxLength={ALBUM_TITLE_MAX} aria-label={t('album.rename')} onChange={e => setTitle(e.target.value)} onBlur={rename} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
              className="h-10 w-full rounded-xl border border-transparent bg-surface-2/70 pl-3 pr-9 text-base font-medium outline-none hover:border-line focus:border-ink focus:bg-surface md:text-[15px]" />
            <PencilIcon className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          </label>
          <AlbumCatSelect value={current.cat} text={current.catText} onChange={v => onCat(current.id, v)} onText={v => onCatText(current.id, v)} />
          <span className="font-mono text-[12px] text-muted">{t('album.count', { n: count })}</span>
          {slug && count > 0 && <LinkCopy url={albumUrl({ slug }, current.id, albums)} text={t('album.copyLink')} />}
          <span className="ml-auto">
            {confirm ? (
              <span className="inline-flex flex-wrap items-center gap-1 text-[12px]">
                <span className="px-1 text-muted">{count ? t('album.deleteConfirmN', { n: count }) : t('album.deleteConfirm')}</span>
                <button type="button" onClick={() => onDelete(current.id)} className="rounded-full bg-danger px-3 py-1.5 text-white">{t('studio.w.yes')}</button>
                <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-3 py-1.5 hover:bg-surface-2">{t('studio.w.no')}</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirm(true)} className="inline-flex items-center gap-1.5 rounded-full border border-danger/40 bg-danger/10 px-3 py-1.5 text-[12px] font-medium text-danger transition-colors hover:bg-danger hover:text-white">
                <svg viewBox="0 0 20 20" className="size-3.5" aria-hidden><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
                {t('album.delete')}
              </button>
            )}
          </span>
        </div>
      ) : (
        <p className="text-[17px] font-medium">{t('album.none')}</p>
      )}
      {/* wide screens: the album's details and the upload area side by side */}
      <div className="grid gap-3 lg:grid-cols-2 lg:items-stretch">
        {current && <AlbumDetails key={current.id} album={current} albums={albums} canHide={canHide} slug={slug} hasPhotos={count > 0}
          onSave={patch => onSave(albums.map(a => (a.id === current.id ? { ...a, ...patch } : a)))} />}
        {/* the details first, then the upload area right above the photos */}
        {upload}
      </div>
    </motion.div>
  );
}

const YEARS = (() => { const y = new Date().getFullYear(); return Array.from({ length: 16 }, (_, i) => String(y - i)); })();

/** An album's optional line about the shoot (place, month, a few words) and its "link only" switch. */
function AlbumDetails({ album, albums, canHide, slug, hasPhotos, onSave }) {
  const { t, lang } = useI18n();
  const [place, setPlace] = useState(album.place ?? '');
  const [note, setNote] = useState(album.note ?? '');
  const [y, m] = String(album.date ?? '').split('-');
  const commit = (k, v, max) => { const c = v.replace(/\s+/g, ' ').trim().slice(0, max); if (c !== (album[k] ?? '')) onSave({ [k]: c || undefined }); };
  // A month alone means this year: picking it first should not do nothing.
  const setDate = (ny, nm) => { const yy = ny || (nm ? String(new Date().getFullYear()) : ''); onSave({ date: yy ? (nm ? `${yy}-${nm}` : yy) : undefined }); };
  const field = 'h-10 rounded-xl border border-line bg-surface-2/50 px-3 text-base outline-none transition-colors placeholder:text-muted/70 focus:border-ink focus:bg-surface md:text-[14px]';
  return (
    <div className="grid content-start gap-3 rounded-[16px] border border-line bg-surface p-3 shadow-card">
      {/* "(optional)" a touch brighter than the rest, so it is noticed */}
      <p className="text-[12.5px] text-muted">{t('album.details').replace(/\s*\(.*\)\s*$/, '')} <span className="text-ink/85">{t('album.details').match(/\(.*\)/)?.[0]}</span></p>
      <div className="grid gap-3">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <input value={place} maxLength={ALBUM_PLACE_MAX} placeholder={t('album.placePh')} aria-label={t('album.place')}
            onChange={e => setPlace(e.target.value)} onBlur={() => commit('place', place, ALBUM_PLACE_MAX)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} className={field} />
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <select value={m ?? ''} onChange={e => setDate(y, e.target.value)} aria-label={t('album.month')} className={cn(field, !m && 'text-muted')}>
              <option value="">{t('album.month')}</option>
              {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(mm => <option key={mm} value={mm}>{fmtMonth(`2000-${mm}`, lang).replace(' 2000', '')}</option>)}
            </select>
            <select value={y ?? ''} onChange={e => (e.target.value ? setDate(e.target.value, m) : onSave({ date: undefined }))} aria-label={t('album.year')} className={cn(field, !y && 'text-muted')}>
              <option value="">{t('album.year')}</option>
              {YEARS.map(yy => <option key={yy} value={yy}>{yy}</option>)}
            </select>
          </div>
        </div>
        <textarea value={note} maxLength={ALBUM_NOTE_MAX} rows={3} placeholder={t('album.notePh')} aria-label={t('album.note')}
          onChange={e => setNote(e.target.value)} onBlur={() => commit('note', note, ALBUM_NOTE_MAX)}
          className={cn(field, 'h-auto resize-none py-2.5 leading-relaxed')} />
        <div className="grid content-start gap-2 border-t border-line pt-3">
          {canHide ? (
            <Toggle checked={!!album.hidden} onChange={v => onSave({ hidden: v || undefined })} label={<span className="grid"><span>{t('album.hidden')}</span><span className="text-[12.5px] leading-snug text-muted">{t('album.hiddenSub')}</span></span>} />
          ) : (
            <a href="/pricing" className="flex items-center gap-3 text-[14px] text-muted">
              <span className="grid h-7 w-12 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-[12px]">Pro</span>
              <span className="grid"><span className="text-ink/80">{t('album.hidden')}</span><span className="text-[12.5px] leading-snug">{t('album.hiddenPro')}</span></span>
            </a>
          )}
          {album.hidden && canHide && slug && hasPhotos && <LinkCopy url={albumUrl({ slug }, album.id, albums)} text={t('album.copyLink')} />}
        </div>
      </div>
    </div>
  );
}

/**
 * Drag to reorder, by a handle, with mouse or finger. The picked-up item follows the pointer on a
 * firm spring (no floating), the others glide out of its way, and letting go saves the order.
 * Items mark themselves with data-slot; the places are measured once, so nothing jitters.
 */
function useSlotDrag(box, ids, onOrder) {
  const [order, setOrder] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [lifted, setLifted] = useState(null);           // the dragged item, until it has settled back
  const tx = useMotionValue(0), ty = useMotionValue(0);
  const spring = { stiffness: 900, damping: 55, mass: 0.5 };
  const x = useSpring(tx, spring), y = useSpring(ty, spring);
  const shift = useRef(null);                            // the slot moved: keep the item where it is on screen
  useLayoutEffect(() => {
    if (!shift.current) return;
    const { dx, dy } = shift.current; shift.current = null;
    x.jump(x.get() - dx); y.jump(y.get() - dy);
  }, [order, x, y]);
  const settle = useRef(0);
  useEffect(() => () => clearTimeout(settle.current), []);
  const grab = id => e => {
    if (e.button > 0 || !box.current) return;
    e.preventDefault();
    clearTimeout(settle.current);
    const slots = [...box.current.querySelectorAll('[data-slot]')].map(el => el.getBoundingClientRect());
    const home = ids.indexOf(id);
    if (home < 0 || slots.length !== ids.length) return;
    const start = { x: e.clientX, y: e.clientY, scroll: scrollY };
    let now = ids;
    let at = home;
    x.jump(0); y.jump(0); tx.set(0); ty.set(0);
    setDragging(id); setLifted(id); setOrder(ids);
    const move = ev => {
      const sy = scrollY - start.scroll;
      const i = slots.findIndex(r => ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY + sy >= r.top && ev.clientY + sy <= r.bottom);
      if (i >= 0 && i !== at) {
        shift.current = { dx: slots[i].left - slots[at].left, dy: slots[i].top - slots[at].top };
        at = i;
        now = now.filter(v => v !== id);
        now.splice(i, 0, id);
        setOrder(now);
      }
      tx.set(ev.clientX - start.x - (slots[at].left - slots[home].left));
      ty.set(ev.clientY - start.y + sy - (slots[at].top - slots[home].top));
      // near the screen's edge, the page scrolls along
      if (ev.clientY < 70) scrollBy(0, -12); else if (ev.clientY > innerHeight - 70) scrollBy(0, 12);
    };
    const end = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      if (now.some((v, k) => v !== ids[k])) onOrder(now);
      tx.set(0); ty.set(0);                              // glide into its new place
      setDragging(null);
      settle.current = setTimeout(() => { setLifted(null); setOrder(null); }, 260);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  };
  return { order, dragging, lifted, x, y, grab };
}

/** All albums as cover cards (first photo, name, count); one more card makes a new album. */
function AlbumGrid({ albums: saved, works, loose, max, total, onOpen, onCreate, onOrder, onDelete, onRename, slug }) {
  const { t } = useI18n();
  // Order: hold the dots at the top of a cover and drag it anywhere; letting go saves.
  const box = useRef(null);
  const { order, dragging, lifted, x, y, grab } = useSlotDrag(box, saved.map(a => a.id), onOrder);
  const albums = order ? order.map(id => saved.find(a => a.id === id)).filter(Boolean) : saved;
  // Rename in place: the pencil turns the name into a field.
  const [naming, setNaming] = useState(null);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(null);
  const finishName = id => {
    const v = draft.replace(/\s+/g, ' ').trim().slice(0, ALBUM_TITLE_MAX);
    const a = albums.find(x => x.id === id);
    setNaming(null);
    if (a && v && v !== a.title) onRename(id, v);
  };
  const copy = async id => {
    try { await navigator.clipboard.writeText(albumUrl({ slug }, id, albums)); setCopied(id); setTimeout(() => setCopied(c => (c === id ? null : c)), 1800); } catch { /* no clipboard: nothing to do */ }
  };
  const mini = 'pointer-events-auto grid size-9 shrink-0 place-items-center rounded-full bg-black/55 text-white shadow-card backdrop-blur transition-colors hover:bg-black/75';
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
      <div ref={box} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((a, i) => {
          const cover = (a.list.find(w => w.id === a.cover && w.thumb_url) ?? a.list.find(w => w.thumb_url && !w.hidden) ?? a.list.find(w => w.thumb_url))?.thumb_url;
          const pos = albums.findIndex(x => x.id === a.id);
          return (
            <motion.div key={a.id} data-slot={pos >= 0 ? a.id : undefined} layout={lifted !== a.id} initial={{ opacity: 0 }}
              animate={{ opacity: dragging && dragging !== a.id ? 0.75 : 1, scale: dragging === a.id ? 1.04 : 1 }}
              style={lifted === a.id ? { x, y } : undefined}
              transition={{ duration: 0.3, delay: lifted ? 0 : i * 0.04, ease, layout: { duration: 0.3, ease } }}
              className={cn('relative', lifted === a.id && 'z-20 [&_img]:!scale-100')}>
              <motion.button type="button" onClick={() => onOpen(a.id)} whileTap={{ scale: 0.97 }} className="group grid w-full gap-2 text-left">
                <span className={cn('relative block aspect-[4/5] overflow-hidden rounded-[14px] border bg-surface-2 shadow-card', dragging === a.id ? 'border-ink shadow-lift' : 'border-line')}>
                  {cover && <img src={cover} alt="" loading="lazy" draggable={false} className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />}
                  {/* An album with no photos yet: say what to do next. */}
                  {!a.list.length && (
                    <span className="absolute inset-0 grid place-content-center justify-items-center gap-2.5 p-3 text-center">
                      <span className="grid size-10 place-items-center rounded-full bg-ink text-[20px] font-light leading-none text-canvas">+</span>
                      <span className="text-[13px] font-medium leading-snug">{t('album.continue')}</span>
                      <span className="text-[11.5px] leading-snug text-muted">{t('album.continueSub')}</span>
                    </span>
                  )}
                  <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 font-mono text-[11px] text-white backdrop-blur">{a.list.length}</span>
                </span>
                <span className="min-w-0 px-0.5">
                  <span className="block truncate text-[14px] font-medium">{a.title}</span>
                  {(a.catText || a.cat) && <span className="block truncate text-[12px] text-muted">{a.catText || t(`cat.${a.cat}`)}</span>}
                  {a.hidden && <span className="mt-0.5 inline-flex items-center gap-1 text-[12px] text-accent"><svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>{t('album.hiddenTag')}</span>}
                </span>
              </motion.button>
              {/* Under the cover, next to the name: rename and copy the album's link. */}
              {pos >= 0 && naming === a.id && (
                <input autoFocus value={draft} maxLength={ALBUM_TITLE_MAX} aria-label={t('album.rename')}
                  onChange={e => setDraft(e.target.value)} onBlur={() => finishName(a.id)}
                  onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setNaming(null); }}
                  className="absolute inset-x-0 bottom-0 h-9 rounded-lg border border-ink bg-surface px-2.5 text-base font-medium outline-none md:text-[14px]" />
              )}
              {/* On the cover, bottom right: rename and copy the album's link. */}
              {pos >= 0 && naming !== a.id && asking !== a.id && (
                <span className="pointer-events-none absolute inset-x-0 top-0 flex aspect-[4/5] items-end justify-end gap-1.5 p-2">
                  <button type="button" onClick={() => { setDraft(a.title); setNaming(a.id); }} aria-label={t('album.rename')} title={t('album.rename')} className={mini}>
                    <PencilIcon className="size-4" />
                  </button>
                  {slug && a.list.length > 0 && (
                    <button type="button" onClick={() => copy(a.id)} aria-label={t('album.copyLink')} title={t(copied === a.id ? 'album.linkCopied' : 'album.copyLink')} className={cn(mini, copied === a.id && 'bg-available hover:bg-available')}>
                      {copied === a.id ? <CheckIcon className="size-4" /> : <LinkIcon className="size-4" />}
                    </button>
                  )}
                </span>
              )}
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
                    className="absolute left-2 top-2 grid size-8 place-items-center rounded-full bg-danger/90 text-white shadow-card transition-colors hover:bg-danger">
                    <svg viewBox="0 0 20 20" className="size-4" aria-hidden><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" /></svg>
                  </button>
                )
              )}
              {/* Order on the profile: the dots at the top centre pick the album up. */}
              {pos >= 0 && saved.length > 1 && asking !== a.id && naming !== a.id && (
                <button type="button" onPointerDown={grab(a.id)}
                  aria-label={t('album.drag')} title={t('album.drag')}
                  className={cn('absolute left-1/2 top-2 grid h-8 w-12 -translate-x-1/2 touch-none select-none place-items-center rounded-full bg-black/55 text-white shadow-card backdrop-blur transition-colors hover:bg-black/75',
                    dragging === a.id ? 'cursor-grabbing bg-ink' : 'cursor-grab')}>
                  <svg viewBox="0 0 20 12" className="h-3 w-5" fill="currentColor" aria-hidden>{[3, 10, 17].flatMap(x => [3, 9].map(y => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" />))}</svg>
                </button>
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
  if (stage === 'review') return <span className="grid size-6 place-items-center rounded-full bg-accent/15 text-accent"><ClockIcon className="size-3.5" /></span>;
  if (stage === 'error') return <span className="grid size-6 place-items-center rounded-full bg-danger/15 font-mono text-[12px] text-danger">!</span>;
  return <Spinner className="size-4 text-muted" />;
}

function UploadGlyph({ active }) {
  return (
    <motion.span animate={{ y: active ? -4 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} className="grid size-11 place-items-center rounded-full border border-line bg-surface-2 shadow-card">
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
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

function PencilIcon({ className }) {
  return <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M12.8 4.2l3 3L7.5 15.5H4.5v-3z M11 6l3 3" /></svg>;
}
function LinkIcon({ className }) {
  return <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1" /><path d="M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1" /></svg>;
}

/** The album's category: one of the site's, none, or (with onText) one the photographer writes. */
export function AlbumCatSelect({ value, text, onChange, onText, className }) {
  const { t } = useI18n();
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState(text ?? '');
  useEffect(() => { setDraft(text ?? ''); }, [text]);
  const custom = !!onText && (typing || !!text);
  const commit = () => {
    const v = draft.replace(/\s+/g, ' ').trim().slice(0, ALBUM_CAT_MAX);
    if (v !== (text ?? '')) onText(v);
    if (!v) setTyping(false);
  };
  return (
    <>
      <select value={custom ? '__own' : value ?? ''} aria-label={t('album.cat')}
        onChange={e => {
          const v = e.target.value;
          if (v === '__own') { setTyping(true); return; }
          setTyping(false);
          if (text) onText('');
          onChange(v || null);
        }}
        className={cn('h-10 rounded-xl border border-line bg-surface px-3 text-[13.5px] outline-none focus:border-ink', !value && !custom && 'text-muted', className)}>
        <option value="">{t('album.catNone')}</option>
        {CATEGORIES.map(c => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
        {onText && <option value="__own">{t('album.catOwn')}</option>}
      </select>
      {custom && (
        <input autoFocus={typing && !text} value={draft} maxLength={ALBUM_CAT_MAX} placeholder={t('album.catOwnPh')} aria-label={t('album.catOwn')}
          onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
          className="h-10 min-w-0 basis-40 rounded-xl border border-line bg-surface-2/50 px-3 text-base outline-none placeholder:text-muted/70 focus:border-ink focus:bg-surface md:text-[13.5px]" />
      )}
    </>
  );
}
