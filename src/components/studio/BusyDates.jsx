import { useI18n } from '../../lib/i18n';
import { PLANS, planOf } from '../../lib/plans';
import { futureDates } from '../../lib/backend/shape';
import Calendar, { CalendarLegend } from '../Calendar';
import { Card, CardTitle, SaveBar, Toggle, useDraft, useErrorText } from './ui';
import { PauseCard } from './PauseCard';
import { IS_APP } from '../../lib/native';

/** The photographer's booked days: tap a day to cross it out, tap again to free it. */
export default function BusyDates({ backend, profile, onSaved }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const source = { busy_dates: futureDates(profile.busy_dates), available: profile.available !== false };
  const form = useDraft(source, async d => { await onSaved(await backend.updateProfile(d)); });
  const busy = new Set(form.draft.busy_dates);
  const toggle = day => form.setDraft(d => ({
    ...d,
    busy_dates: busy.has(day) ? d.busy_dates.filter(x => x !== day) : [...d.busy_dates, day].sort(),
  }));

  const open = !!PLANS[planOf(profile).id]?.calendar;
  return (
    <div className="grid gap-5 pb-2 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
      {/* the phone app says nothing about plans */}
      {!open && !IS_APP && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2/50 px-5 py-4 text-[14px] lg:col-span-2">
          <span className="text-muted">{t('cal.locked')}</span>
          <a href="/pricing" className="inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-[13px] text-canvas">{t('studio.plan.see')} <span aria-hidden>→</span></a>
        </div>
      )}
      <Card>
        <CardTitle sub={t('cal.studioSub')}>{t('cal.title')}</CardTitle>
        <Calendar busy={busy} onPick={toggle} months={1} labelFree={t('cal.free')} labelBusy={t('cal.busy')} className="mt-5" />
        <CalendarLegend free={t('cal.free')} busy={t('cal.busy')} />
      </Card>
      <div className="grid content-start gap-5 md:grid-cols-2">
        <Card>
          <Toggle checked={form.draft.available} onChange={v => form.set('available', v)} label={t('studio.f.available')} />
          <p className="mt-3 text-[13px] leading-relaxed text-muted">{t('cal.availableHint')}</p>
        </Card>
        <PauseCard backend={backend} profile={profile} onSaved={onSaved} />
        <Card>
          <p className="meta">{t('cal.count')}</p>
          <p className="mt-2 text-[32px] font-medium leading-none tracking-[-0.03em]">{form.draft.busy_dates.length}</p>
          {form.draft.busy_dates.length > 0 && (
            <button type="button" onClick={() => form.set('busy_dates', [])} className="mt-4 text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline">{t('cal.clear')}</button>
          )}
        </Card>
      </div>
      <SaveBar dirty={form.dirty} saving={form.saving} saved={form.saved} onSave={form.save} onReset={form.reset} error={form.error && errorText(form.error)} />
    </div>
  );
}
