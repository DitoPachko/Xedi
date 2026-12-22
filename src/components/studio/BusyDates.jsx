import { useI18n } from '../../lib/i18n';
import { futureDates } from '../../lib/backend/shape';
import Calendar, { CalendarLegend } from '../Calendar';
import { Card, CardTitle, SaveBar, Toggle, useDraft, useErrorText } from './ui';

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

  return (
    <div className="grid gap-5 pb-24 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card>
        <CardTitle sub={t('cal.studioSub')}>{t('cal.title')}</CardTitle>
        <Calendar busy={busy} onPick={toggle} labelFree={t('cal.free')} labelBusy={t('cal.busy')} className="mt-6" />
        <CalendarLegend free={t('cal.free')} busy={t('cal.busy')} />
      </Card>
      <div className="grid content-start gap-5">
        <Card>
          <Toggle checked={form.draft.available} onChange={v => form.set('available', v)} label={t('studio.f.available')} />
          <p className="mt-3 text-[13px] leading-relaxed text-muted">{t('cal.availableHint')}</p>
        </Card>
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
