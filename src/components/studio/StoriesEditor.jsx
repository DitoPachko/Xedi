import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { storyHref } from '../../lib/router';
import { cn } from '../../lib/util';
import SpecularButton from '../motion/SpecularButton';
import { Card, CardTitle, Input, Notice, Spinner, TextArea, useErrorText } from './ui';

const ease = [0.16, 1, 0.3, 1];
const MIN = 3;
const MAX = 20;
const blank = { title_ka: '', title_en: '', text_ka: '', text_en: '', work_ids: [] };

/** Studio → Stories: series of 3–20 photos with a title and a short intro. */
export default function StoriesEditor({ backend, works, onChanged }) {
  const { t, L } = useI18n();
  const errText = useErrorText();
  const [stories, setStories] = useState(null);
  const [draft, setDraft] = useState(null);     // null = list view
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    try { setStories(await backend.listMyStories()); } catch { setStories([]); }
  }, [backend]);
  useEffect(() => { load(); }, [load]);

  const byId = new Map(works.map(w => [w.id, w]));
  const usable = works.filter(w => !w.hidden);

  const pick = id => {
    setError(null);
    setDraft(d => {
    const has = d.work_ids.includes(id);
    if (!has && d.work_ids.length >= MAX) return d;
    return { ...d, work_ids: has ? d.work_ids.filter(x => x !== id) : [...d.work_ids, id] };
    });
  };

  const save = async () => {
    setError(null);
    if (!draft.title_ka.trim() && !draft.title_en.trim()) return setError(t('studio.s.needTitle'));
    if (draft.work_ids.length < MIN) return setError(t('studio.s.min'));
    setBusy(true);
    try {
      await backend.saveStory(draft);
      await load();
      setDraft(null);
      onChanged?.();
    } catch (e) { setError(errText(e)); }
    setBusy(false);
  };

  const remove = async id => {
    setBusy(true);
    try { await backend.deleteStory(id); await load(); onChanged?.(); } catch (e) { setError(errText(e)); }
    setConfirm(null);
    setBusy(false);
  };

  if (!stories) return <div className="grid place-items-center py-20"><Spinner className="size-5 text-muted" /></div>;

  if (draft) {
    const set = k => e => setDraft(d => ({ ...d, [k]: e.target.value }));
    return (
      <Card>
        <CardTitle sub={t('studio.s.intro')}>{draft.id ? t('studio.s.edit') : t('studio.s.new')}</CardTitle>
        <div className="grid gap-5 md:grid-cols-2">
          <Input label={t('studio.s.titleKa')} lang="ka" maxLength={120} value={draft.title_ka} onChange={set('title_ka')} />
          <Input label={t('studio.s.titleEn')} lang="en" maxLength={120} value={draft.title_en} onChange={set('title_en')} />
          <TextArea label={t('studio.s.textKa')} lang="ka" maxLength={1200} rows={4} value={draft.text_ka} onChange={set('text_ka')} />
          <TextArea label={t('studio.s.textEn')} lang="en" maxLength={1200} rows={4} value={draft.text_en} onChange={set('text_en')} />
        </div>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
          <p className="max-w-[52ch] text-[13.5px] text-muted">{t('studio.s.pick')}</p>
          <span className="font-mono text-[12px] text-muted">{t('studio.s.selected', { n: draft.work_ids.length })} · {MIN}–{MAX}</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {usable.map(w => {
            const n = draft.work_ids.indexOf(w.id);
            const on = n >= 0;
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={on}
                onClick={() => pick(w.id)}
                className={cn('relative aspect-square overflow-hidden rounded-lg bg-surface-2 outline-offset-2 transition-[box-shadow,transform] duration-300', on ? 'ring-2 ring-accent' : 'hover:scale-[0.98]')}
                style={{ backgroundColor: w.tone }}
              >
                {w.thumb_url && <img src={w.thumb_url} alt={w.title_ka || w.title_en || ''} draggable="false" className={cn('size-full object-cover transition-opacity', !on && draft.work_ids.length >= MAX && 'opacity-40')} />}
                <AnimatePresence>
                  {on && (
                    <motion.span
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                      className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent font-mono text-[11px] text-white shadow"
                    >
                      {n + 1}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </div>

        {error && <Notice tone="error" className="mt-6">{error}</Notice>}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <SpecularButton type="button" onClick={save} disabled={busy}>{busy ? <Spinner className="size-4" /> : t('studio.s.save')}</SpecularButton>
          <button type="button" onClick={() => { setDraft(null); setError(null); }} className="rounded-full px-4 py-2 text-[14px] text-muted transition-colors hover:text-ink">{t('admin.cancel')}</button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <CardTitle sub={t('studio.s.intro')}>{t('studio.tab.stories')}</CardTitle>
        {usable.length >= MIN && <SpecularButton type="button" size="sm" dot onClick={() => { setError(null); setDraft({ ...blank }); }}>{t('studio.s.new')}</SpecularButton>}
      </div>
      {usable.length < MIN && <Notice>{t('studio.s.needWorks')}</Notice>}
      {usable.length >= MIN && !stories.length && <Notice>{t('studio.s.empty')}</Notice>}
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}

      <LayoutGroup>
        <ul className="grid gap-3">
          <AnimatePresence initial={false}>
            {stories.map(s => {
              const thumbs = s.work_ids.map(id => byId.get(id)).filter(Boolean);
              return (
                <motion.li
                  key={s.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.4, ease }}
                  className="flex flex-wrap items-center gap-4 rounded-xl border border-line p-3"
                >
                  <div className="flex -space-x-5">
                    {thumbs.slice(0, 4).map((w, i) => (
                      <img key={w.id} src={w.thumb_url} alt="" className="size-14 rounded-lg border-2 border-surface object-cover" style={{ zIndex: 4 - i }} />
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{L({ ka: s.title_ka || s.title_en, en: s.title_en || s.title_ka })}</p>
                    <p className="font-mono text-[11.5px] text-muted">{t('stories.frames', { n: thumbs.length })}</p>
                  </div>
                  <div className="flex items-center gap-1 text-[13px]">
                    {confirm === s.id ? (
                      <>
                        <span className="px-2 text-muted">{t('studio.w.confirm')}</span>
                        <button type="button" disabled={busy} onClick={() => remove(s.id)} className="rounded-full px-3 py-1.5 text-accent hover:bg-accent/10">{t('studio.w.yes')}</button>
                        <button type="button" onClick={() => setConfirm(null)} className="rounded-full px-3 py-1.5 text-muted hover:bg-surface-2">{t('studio.w.no')}</button>
                      </>
                    ) : (
                      <>
                        <a href={storyHref(s.id)} className="rounded-full px-3 py-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink">{t('studio.s.view')}</a>
                        <button type="button" onClick={() => { setError(null); setDraft({ ...blank, ...s, work_ids: s.work_ids.filter(id => byId.has(id)) }); }} className="rounded-full px-3 py-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink">{t('studio.s.edit')}</button>
                        <button type="button" onClick={() => setConfirm(s.id)} className="rounded-full px-3 py-1.5 text-muted transition-colors hover:bg-accent/10 hover:text-accent">{t('studio.w.delete')}</button>
                      </>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </LayoutGroup>
    </Card>
  );
}
