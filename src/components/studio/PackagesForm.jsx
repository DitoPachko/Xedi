import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { GEAR_TYPES, defaultGear, defaultPackages } from '../../lib/backend/shape';
import { cn } from '../../lib/util';
import { Card, CardTitle, Input, SaveBar, Segmented, TextArea, useDraft, useErrorText } from './ui';

const ease = [0.16, 1, 0.3, 1];

/** Up to three price tiers + an equipment list, written in KA and EN. */
export default function PackagesForm({ backend, profile, onSaved }) {
  const { t, lang } = useI18n();
  const errorText = useErrorText();
  const [textLang, setTextLang] = useState(lang);
  const source = {
    packages: profile.packages?.length ? profile.packages : defaultPackages(profile.role, profile.rate),
    gear: toGearMap(profile.gear?.length ? profile.gear : defaultGear(profile.role)),
  };
  const form = useDraft(source, async d => {
    const packages = d.packages.map(p => ({ ...p, price: Math.max(0, Math.round(Number(p.price) || 0)), items: p.items.filter(i => i.ka || i.en) }));
    const gear = GEAR_TYPES.map(type => [type, (d.gear[type] ?? []).map(x => x.trim()).filter(Boolean)]).filter(([, items]) => items.length);
    await onSaved(await backend.updateProfile({ packages, gear }));
  });
  const { draft } = form;

  const setPkg = (i, patch) => form.setDraft(d => ({ ...d, packages: d.packages.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
  const setText = (i, key, value) => setPkg(i, { [key]: { ...draft.packages[i][key], [textLang]: value } });
  const setItems = (i, text) => {
    const lines = text.split('\n');
    const old = draft.packages[i].items;
    const n = Math.max(lines.length, textLang === 'ka' ? 0 : old.length);
    setPkg(i, { items: Array.from({ length: n }, (_, k) => ({ ...(old[k] ?? { ka: '', en: '' }), [textLang]: lines[k] ?? '' })).filter((x, k) => k < lines.length || x.ka || x.en) });
  };
  const feature = i => form.setDraft(d => ({ ...d, packages: d.packages.map((p, j) => ({ ...p, featured: j === i })) }));

  return (
    <div className="grid gap-5 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[14px] text-muted">{t('studio.p.intro')}</p>
        <div className="flex items-center gap-3">
          <span className="meta">{t('studio.p.lang')}</span>
          <Segmented value={textLang} onChange={setTextLang} layoutId="pkg-lang" size="sm" options={[['ka', 'ქართ'], ['en', 'EN']]} />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {draft.packages.map((p, i) => (
          <Card key={p.id ?? i} className={cn('grid content-start gap-4 transition-colors', p.featured && 'border-ink/40')}>
            <div className="flex items-center justify-between gap-3">
              <span className="meta">{t('studio.p.tier', { n: i + 1 })}</span>
              <button type="button" onClick={() => feature(i)} aria-pressed={!!p.featured}
                className={cn('rounded-full px-3 py-1 text-[12px] transition-colors', p.featured ? 'bg-ink text-canvas' : 'border border-line text-muted hover:text-ink')}>
                {t('studio.p.featured')}
              </button>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={textLang} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25, ease }} className="grid gap-4">
                <Input label={t('studio.p.name')} lang={textLang} value={p.name?.[textLang] ?? ''} onChange={e => setText(i, 'name', e.target.value)} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label={t('studio.p.time')} lang={textLang} value={p.time?.[textLang] ?? ''} onChange={e => setText(i, 'time', e.target.value)} />
                  <Input label={t('studio.p.delivery')} lang={textLang} value={p.delivery?.[textLang] ?? ''} onChange={e => setText(i, 'delivery', e.target.value)} />
                </div>
                <TextArea label={t('studio.p.items')} lang={textLang} rows={4} value={p.items.map(x => x[textLang] ?? '').join('\n')} onChange={e => setItems(i, e.target.value)} />
              </motion.div>
            </AnimatePresence>
            <Input label={t('studio.p.price')} inputMode="numeric" value={p.price} onChange={e => setPkg(i, { price: e.target.value.replace(/[^\d]/g, '') })} inputClassName="font-mono" />
          </Card>
        ))}
      </div>

      <Card>
        <CardTitle sub={t('studio.g.intro')}>{t('gear.title')}</CardTitle>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {GEAR_TYPES.map(type => (
            <TextArea key={type} label={t(`gear.${type}`)} rows={3}
              value={(draft.gear[type] ?? []).join('\n')}
              onChange={e => form.setDraft(d => ({ ...d, gear: { ...d.gear, [type]: e.target.value.split('\n').map(s => s.replace(/^\s+/, '')).filter((s, k, arr) => s || k === arr.length - 1) } }))}
            />
          ))}
        </div>
      </Card>

      <SaveBar dirty={form.dirty} saving={form.saving} saved={form.saved} error={form.error ? errorText(form.error) : null} onSave={form.save} onReset={form.reset} />
    </div>
  );
}

function toGearMap(gear) {
  const m = Object.fromEntries(GEAR_TYPES.map(type => [type, []]));
  gear.forEach(([type, items]) => { m[type] = items; });
  return m;
}
