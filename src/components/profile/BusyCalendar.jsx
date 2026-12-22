import { useMemo } from 'react';
import { useI18n } from '../../lib/i18n';
import Calendar, { CalendarLegend } from '../Calendar';

/** On a profile: which days are already booked. Picking a free day starts a request for it. */
export default function BusyCalendar({ creator, onPick }) {
  const { t } = useI18n();
  const busy = useMemo(() => new Set(creator.busy ?? []), [creator.busy]);
  return (
    <section id="calendar" className="mt-16 border-t border-line pt-10" aria-labelledby="calendar-title">
      <h2 id="calendar-title" className="text-[clamp(1.5rem,1.2rem+1vw,2rem)] font-medium tracking-[-0.03em]">{t('cal.publicTitle')}</h2>
      <p className="mt-2 max-w-xl text-[14px] text-muted">{t(onPick ? 'cal.publicSubPick' : 'cal.publicSub')}</p>
      <div className="mt-6 max-w-[760px] rounded-[18px] border border-line bg-surface p-4 md:p-6">
        <Calendar busy={busy} onPick={onPick ? day => !busy.has(day) && onPick(day) : null} labelFree={t('cal.free')} labelBusy={t('cal.busy')} />
        <CalendarLegend free={t('cal.free')} busy={t('cal.busy')} />
      </div>
    </section>
  );
}
