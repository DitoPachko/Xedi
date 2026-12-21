import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useI18n } from '../../lib/i18n';
import { CITIES } from '../../data/catalog';
import { ROLES, ROLE_CUSTOM_MAX, cleanRoleCustom } from '../../lib/role';
import { LANGS, THIS_YEAR, cleanInstagram, normalizePhone, slugify, validPhone } from '../../lib/backend/shape';
import { initials } from '../../lib/util';
import { Card, CardTitle, Chip, Input, SaveBar, Segmented, Select, Spinner, TextArea, Toggle, useDraft, useErrorText } from './ui';

const FIELDS = ['name_ka', 'name_en', 'role', 'role_custom', 'city', 'bio_ka', 'bio_en', 'since', 'rate', 'response_hours', 'languages', 'available', 'phone', 'instagram', 'contact_email', 'slug'];
const BIO_MAX = 600;

export default function ProfileForm({ backend, profile, onSaved }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const source = Object.fromEntries(FIELDS.map(k => [k, profile[k]]));
  const [phoneError, setPhoneError] = useState(null);

  const form = useDraft(source, async d => {
    if (!validPhone(d.phone)) { setPhoneError(t('err.phone')); throw Object.assign(new Error('phone'), { code: 'phone' }); }
    const patch = {};
    for (const k of FIELDS) if (JSON.stringify(d[k]) !== JSON.stringify(source[k])) patch[k] = d[k];
    if (d.role === 'other' && !cleanRoleCustom(d.role_custom)) throw Object.assign(new Error('roleCustom'), { code: 'roleCustom' });
    if ('role_custom' in patch || 'role' in patch) patch.role_custom = d.role === 'other' ? cleanRoleCustom(d.role_custom) : '';
    if ('phone' in patch) patch.phone = normalizePhone(patch.phone);
    if ('instagram' in patch) patch.instagram = cleanInstagram(patch.instagram);
    for (const k of ['since', 'rate', 'response_hours']) if (k in patch) patch[k] = Math.max(0, Math.round(Number(patch[k]) || 0));
    await onSaved(await backend.updateProfile(patch));
  });
  const { draft: d, set } = form;
  const num = k => e => set(k, e.target.value.replace(/[^\d]/g, ''));

  return (
    <div className="grid gap-5 pb-24">
      <AvatarCard backend={backend} profile={profile} onSaved={onSaved} />

      <Card>
        <CardTitle>{t('studio.f.identity')}</CardTitle>
        <div className="grid gap-5 md:grid-cols-2">
          <Input label={t('studio.f.nameKa')} value={d.name_ka} onChange={e => set('name_ka', e.target.value)} lang="ka" maxLength={80} />
          <Input label={t('studio.f.nameEn')} value={d.name_en} onChange={e => set('name_en', e.target.value)} lang="en" maxLength={80} />
          <div className="grid gap-3">
            <Select label={t('studio.f.role')} value={d.role} onChange={e => set('role', e.target.value)} options={ROLES.map(r => [r, t(r === 'other' ? 'auth.roleOther' : `role.${r}`)])} />
            {d.role === 'other' && (
              <Input aria-label={t('auth.roleCustom')} placeholder={t('auth.roleCustomPh')} maxLength={ROLE_CUSTOM_MAX} value={d.role_custom ?? ''} onChange={e => set('role_custom', e.target.value)} error={!cleanRoleCustom(d.role_custom) ? t('err.roleCustom') : null} />
            )}
          </div>
          <Select label={t('studio.f.city')} value={d.city} onChange={e => set('city', e.target.value)} options={CITIES.map(c => [c, t(`city.${c}`)])} />
          <BioField label={t('studio.f.bioKa')} value={d.bio_ka} onChange={v => set('bio_ka', v)} lang="ka" />
          <BioField label={t('studio.f.bioEn')} value={d.bio_en} onChange={v => set('bio_en', v)} lang="en" />
        </div>
      </Card>

      <Card>
        <CardTitle>{t('studio.f.work')}</CardTitle>
        <div className="grid gap-5 sm:grid-cols-3">
          <Input label={t('studio.f.since')} inputMode="numeric" value={d.since} onChange={num('since')} hint={d.since ? t('profile.yearsN', { n: Math.max(0, THIS_YEAR - Number(d.since)) }) : null} />
          <Input label={t('studio.f.rate')} inputMode="numeric" value={d.rate} onChange={num('rate')} />
          <Input label={t('studio.f.response')} inputMode="numeric" value={d.response_hours} onChange={num('response_hours')} />
        </div>
        <div className="mt-6 grid gap-2">
          <span className="text-[13px] font-medium text-ink/90">{t('studio.f.languages')}</span>
          <div className="flex flex-wrap gap-2">
            {LANGS.map(l => (
              <Chip key={l} active={d.languages.includes(l)} onClick={() => set('languages', d.languages.includes(l) ? d.languages.filter(x => x !== l) : [...d.languages, l])}>
                {t(`lang.${l}`)}
              </Chip>
            ))}
          </div>
        </div>
        <div className="mt-7 border-t border-line pt-6">
          <Toggle checked={d.available} onChange={v => set('available', v)} label={t('studio.f.available')} />
        </div>
      </Card>

      <Card>
        <CardTitle>{t('studio.f.contacts')}</CardTitle>
        <div className="grid gap-5 md:grid-cols-3">
          <Input label={t('studio.f.phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="+995 5XX XX XX XX" value={d.phone}
            onChange={e => { set('phone', e.target.value); setPhoneError(null); }} error={phoneError} hint={t('studio.f.phoneHint')} />
          <Input label={t('studio.f.instagram')} placeholder="@username" value={d.instagram} onChange={e => set('instagram', e.target.value)} />
          <Input label={t('studio.f.email')} type="email" value={d.contact_email} onChange={e => set('contact_email', e.target.value)} />
        </div>
        <div className="mt-6 border-t border-line pt-6">
          <Input
            label={t('studio.f.slug')}
            value={d.slug ?? ''}
            onChange={e => set('slug', slugify(e.target.value.replace(/\s/g, '-')) + (e.target.value.endsWith('-') ? '-' : ''))}
            hint={<span className="font-mono">photohub.ge/#creator-{slugify(d.slug ?? '') || '…'}</span>}
            className="max-w-md"
          />
        </div>
      </Card>

      <SaveBar dirty={form.dirty} saving={form.saving} saved={form.saved} error={form.error && form.error.code !== 'phone' ? errorText(form.error) : null} onSave={form.save} onReset={form.reset} />
    </div>
  );
}

function BioField({ label, value, onChange, lang }) {
  const { t } = useI18n();
  return (
    <div className="relative">
      <TextArea label={label} value={value} lang={lang} rows={4} maxLength={BIO_MAX} onChange={e => onChange(e.target.value)} hint={t('studio.f.bioHint')} />
      <span className="pointer-events-none absolute right-3 top-0 font-mono text-[11px] text-muted">{value.length}/{BIO_MAX}</span>
    </div>
  );
}

function AvatarCard({ backend, profile, onSaved }) {
  const { t, L } = useI18n();
  const errorText = useErrorText();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const name = L({ ka: profile.name_ka || profile.name_en, en: profile.name_en || profile.name_ka }) || '?';

  const onFile = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    try { await onSaved(await backend.uploadAvatar(file)); } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  };

  return (
    <Card className="flex flex-wrap items-center gap-6">
      <motion.div layout className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface-2 text-[26px] font-medium tracking-[-0.03em] shadow-card">
        {profile.avatar_url ? <motion.img key={profile.avatar_url} src={profile.avatar_url} alt="" initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1, scale: 1 }} className="size-full object-cover" /> : initials(name)}
        {busy && <span className="absolute inset-0 grid place-items-center bg-surface/70"><Spinner className="size-5" /></span>}
      </motion.div>
      <div className="min-w-0 flex-1">
        <h2 className="text-[17px] font-medium">{t('studio.f.avatar')}</h2>
        <p className="mt-1 text-[13.5px] text-muted">{t('studio.f.avatarHint')}</p>
        {error && <p className="mt-2 text-[13px] text-accent" role="alert">{error}</p>}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className="h-10 rounded-full border border-line bg-surface px-5 text-[13.5px] font-medium shadow-card transition-colors hover:border-ink">
        {t(profile.avatar_url ? 'studio.f.change' : 'studio.f.upload')}
      </button>
    </Card>
  );
}
