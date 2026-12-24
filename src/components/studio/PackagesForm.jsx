import { useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { GEAR_MAX, blankPackage } from '../../lib/backend/shape';
import { limitsOf, planOf } from '../../lib/plans';
import { cn } from '../../lib/util';
import { Card, CardTitle, Input, SaveBar, Segmented, TextArea, useDraft, useErrorText } from './ui';

const ease = [0.16, 1, 0.3, 1];

/** Price packages (one to start, up to four) and one free-text equipment note. */
export default function PackagesForm({ backend, profile, onSaved, aside, part = 'packages' }) {
  const { t, lang } = useI18n();
  const errorText = useErrorText();
  const [textLang, setTextLang] = useState(lang);
  // each section keeps and saves only its own part (packages and gear are two sections of the dashboard)
  const source = part === 'gear' ? { gear: typeof profile.gear === 'string' ? profile.gear : '' } : {
    packages: profile.packages?.length ? profile.packages.map((p, i) => (p.id ? p : { ...p, id: `pkg-${i}` })) : [blankPackage('pkg-0')],
  };
  const form = useDraft(source, async d => {
    if (part === 'gear') { await onSaved(await backend.updateProfile({ gear: d.gear.trim().slice(0, GEAR_MAX) })); return; }
    const packages = d.packages
      .map(p => ({ ...p, price: Math.max(0, Math.round(Number(p.price) || 0)), items: p.items.filter(i => i.ka || i.en) }))
      .filter(p => p.price > 0 || p.name.ka || p.name.en);
    await onSaved(await backend.updateProfile({ packages }));
  });
  const { draft } = form;
  const many = draft.packages?.length > 1;
  const max = limitsOf(profile).packages;
  const free = planOf(profile).id === 'free';

  const setPkg = (i, patch) => form.setDraft(d => ({ ...d, packages: d.packages.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
  const setText = (i, key, value) => setPkg(i, { [key]: { ...draft.packages[i][key], [textLang]: value } });
  const setItems = (i, text) => {
    const lines = text.split('\n');
    const old = draft.packages[i].items;
    const n = Math.max(lines.length, textLang === 'ka' ? 0 : old.length);
    setPkg(i, { items: Array.from({ length: n }, (_, k) => ({ ...(old[k] ?? { ka: '', en: '' }), [textLang]: lines[k] ?? '' })).filter((x, k) => k < lines.length || x.ka || x.en) });
  };
  const feature = i => form.setDraft(d => ({ ...d, packages: d.packages.map((p, j) => ({ ...p, featured: j === i && !p.featured })) }));
  const add = () => form.setDraft(d => (d.packages.length >= max ? d : { ...d, packages: [...d.packages, blankPackage()] }));
  const remove = i => form.setDraft(d => ({ ...d, packages: d.packages.filter((_, j) => j !== i) }));

  const saveBar = <SaveBar dirty={form.dirty} saving={form.saving} saved={form.saved} error={form.error ? errorText(form.error) : null} onSave={form.save} onReset={form.reset} />;

  // the gear section: the equipment note and, beside it, the page's stats
  if (part === 'gear') {
    return (
      <div className="grid gap-5 pb-6">
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-0">
          <Card className="lg:mr-5">
            <CardTitle sub={t('studio.g.intro')}>{t('gear.title')}</CardTitle>
            <TextArea
              label={t('studio.g.label')}
              rows={5}
              maxLength={GEAR_MAX}
              placeholder={t('studio.g.ph')}
              value={draft.gear}
              onChange={e => form.setDraft(d => ({ ...d, gear: e.target.value }))}
            />
            <p className="meta mt-2 text-right">{draft.gear.length} / {GEAR_MAX}</p>
          </Card>
          {aside && <div className="border-t-2 border-ink/40 pt-5 lg:self-stretch lg:border-l-2 lg:border-t-0 lg:pl-5 lg:pt-0">{aside}</div>}
        </div>
        {saveBar}
      </div>
    );
  }

  return (
    <div className="grid gap-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[14px] text-muted">{t('studio.p.intro')}</p>
        <div className="flex items-center gap-3">
          <span className="meta">{t('studio.p.lang')}</span>
          <Segmented value={textLang} onChange={setTextLang} layoutId="pkg-lang" size="sm" options={[['ka', 'ქართ'], ['en', 'EN']]} />
        </div>
      </div>

      {draft.packages.length > max && (
        <p className="rounded-xl bg-accent/8 px-4 py-3 text-[13.5px] leading-relaxed text-ink/85">
          {t('studio.plan.pkgHidden', { n: max })} <a href="/pricing" className="underline decoration-line underline-offset-4">{t('studio.plan.renew')}</a>
        </p>
      )}

      <LayoutGroup>
        <motion.div layout className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false} mode="popLayout">
            {draft.packages.map((p, i) => (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, scale: 0.94, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.45, ease }}
              >
                <Card className={cn('grid h-full content-start gap-4 transition-[border-color,opacity]', p.featured && many && 'border-ink/40', i >= max && 'opacity-55')}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="meta">{t('studio.p.tier', { n: i + 1 })}</span>
                    <div className="flex items-center gap-1.5">
                      {many && (
                        <button type="button" onClick={() => feature(i)} aria-pressed={!!p.featured}
                          className={cn('rounded-full px-3 py-1 text-[12px] transition-colors', p.featured ? 'bg-ink text-canvas' : 'border border-line text-muted hover:text-ink')}>
                          {t('studio.p.featured')}
                        </button>
                      )}
                      {many && (
                        <button type="button" onClick={() => remove(i)} aria-label={t('studio.p.remove', { n: i + 1 })} title={t('studio.p.remove', { n: i + 1 })}
                          className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-accent/10 hover:text-accent">
                          <svg viewBox="0 0 14 14" className="size-3" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.5" /></svg>
                        </button>
                      )}
                    </div>
                  </div>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div key={textLang} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25, ease }} className="grid gap-4">
                      <Input label={t('studio.p.name')} lang={textLang} placeholder={t('studio.p.namePh')} value={p.name?.[textLang] ?? ''} onChange={e => setText(i, 'name', e.target.value)} maxLength={60} />
                      <div className="grid grid-cols-2 gap-3">
                        <Input label={t('studio.p.time')} lang={textLang} placeholder={t('studio.p.timePh')} value={p.time?.[textLang] ?? ''} onChange={e => setText(i, 'time', e.target.value)} maxLength={40} />
                        <Input label={t('studio.p.delivery')} lang={textLang} placeholder={t('studio.p.deliveryPh')} value={p.delivery?.[textLang] ?? ''} onChange={e => setText(i, 'delivery', e.target.value)} maxLength={40} />
                      </div>
                      <TextArea label={t('studio.p.items')} lang={textLang} rows={4} placeholder={t('studio.p.itemsPh')} value={p.items.map(x => x[textLang] ?? '').join('\n')} onChange={e => setItems(i, e.target.value)} />
                    </motion.div>
                  </AnimatePresence>
                  <Input label={t('studio.p.price')} inputMode="numeric" placeholder="0" value={p.price || ''} onChange={e => setPkg(i, { price: e.target.value.replace(/[^\d]/g, '') })} inputClassName="font-mono" />
                </Card>
              </motion.div>
            ))}
            {draft.packages.length < max ? (
              <motion.button
                key="add"
                layout
                type="button"
                onClick={add}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease }}
                className="group col-span-full inline-flex w-fit items-center gap-3 rounded-full py-1 pr-3 text-ink/85 transition-colors hover:text-ink"
              >
                {/* compact: a plus, the words and the count, no big empty card */}
                <span className="grid size-9 place-items-center rounded-full bg-[#E5A823] text-[#1a1406] transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:rotate-90">
                  <svg viewBox="0 0 16 16" className="size-4" aria-hidden><path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                </span>
                <span className="text-[14px] font-medium">{t('studio.p.add')}</span>
                <span className="meta">{draft.packages.length} / {max}</span>
              </motion.button>
            ) : free && (
              <motion.a
                key="upgrade"
                layout
                href="/pricing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease }}
                className="group col-span-full flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-dashed border-line-2 px-4 py-3 text-muted transition-colors hover:border-ink hover:text-ink"
              >
                <span className="contents">
                  <span className="text-[14px] leading-relaxed">{t('studio.plan.pkgFull')}</span>
                  <span className="meta transition-transform duration-300 group-hover:translate-x-0.5">{t('studio.plan.see')} →</span>
                </span>
              </motion.a>
            )}
          </AnimatePresence>
        </motion.div>
      </LayoutGroup>

      {saveBar}
    </div>
  );
}
