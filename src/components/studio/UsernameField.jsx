import { useEffect, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { USERNAME_MAX, cleanUsername, usernameProblem } from '../../lib/username';
import { Input, Spinner } from './ui';

/** Keeps a trailing hyphen while typing ("nino-" on the way to "nino-b"). */
export const typedUsername = v => {
  const c = cleanUsername(v);
  return c && /[-\s_.]$/.test(v) && c.length < USERNAME_MAX ? `${c}-` : c;
};

/**
 * Asks the backend whether a username is free, a moment after typing stops.
 * `current` is the user's own username, which counts as free.
 * → 'idle' | 'checking' | 'free' | 'taken' | 'short' | 'reserved'
 */
export function useUsernameStatus(backend, value, current) {
  const u = cleanUsername(value);
  const problem = u ? usernameProblem(u) : null;
  const [state, setState] = useState({ u: '', status: 'idle' });
  const skip = !u || !!problem || u === current || !backend?.usernameAvailable;
  useEffect(() => {
    if (skip) return;
    let alive = true;
    const id = setTimeout(() => {
      backend.usernameAvailable(u)
        .then(ok => alive && setState({ u, status: ok ? 'free' : 'taken' }))
        .catch(() => alive && setState({ u, status: 'idle' }));
    }, 350);
    return () => { alive = false; clearTimeout(id); };
  }, [u, skip, backend]);
  if (!u || u === current) return 'idle';
  if (problem) return problem;
  return state.u === u ? state.status : 'checking';
}

export default function UsernameField({ backend, value, onChange, current, error, compact, className }) {
  const { t } = useI18n();
  const status = useUsernameStatus(backend, value, current);
  const bad = status === 'taken' || ((status === 'reserved') && value);
  const note = error || (bad ? t(`err.${status === 'taken' ? 'usernameTaken' : 'username'}`) : null);
  return (
    <Input
      compact={compact}
      className={className}
      label={t('auth.username')}
      prefix="photohub.ge/"
      autoComplete="username"
      autoCapitalize="none"
      spellCheck={false}
      maxLength={USERNAME_MAX + 1}
      placeholder={t('auth.usernamePh')}
      value={value}
      onChange={e => onChange(typedUsername(e.target.value))}
      error={note}
      suffix={status === 'checking' ? <Spinner className="size-3.5 text-muted" />
        : status === 'free' ? <span className="size-2 rounded-full bg-available" role="img" aria-label={t('auth.usernameFree')} title={t('auth.usernameFree')} /> : null}
    />
  );
}
