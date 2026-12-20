import { useI18n } from '../lib/i18n';

export default function Status({ available, onPhoto = false }) {
  const { t } = useI18n();
  return (
    <span className={`inline-flex items-center gap-2 text-[12px] ${onPhoto ? 'text-on-photo/85' : 'text-muted'}`}>
      <span className={`status-dot ${available ? 'bg-available' : 'bg-muted/60'}`} aria-hidden />
      {t(available ? 'status.available' : 'status.busy')}
    </span>
  );
}
