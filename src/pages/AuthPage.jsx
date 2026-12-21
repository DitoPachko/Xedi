import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { img } from '../data/catalog';
import { ROLES, ROLE_CUSTOM_MAX, cleanRoleCustom } from '../lib/role';
import { cn, glow } from '../lib/util';
import SpecularButton from '../components/motion/SpecularButton';
import { CheckIcon } from '../components/Icons';
import { Input, Notice, Segmented, Select, Spinner, useErrorText } from '../components/studio/ui';

const ease = [0.16, 1, 0.3, 1];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * #login / #signup — one page, two modes; the form morphs between them.
 * Left: a photograph from the collection with the platform's three promises.
 */
export default function AuthPage({ mode: initial }) {
  const { t } = useI18n();
  const { backend, user, profile } = useAuth();
  const { navigate } = useRouter();
  const [mode, setMode] = useState(initial);         // login | signup | reset
  const [confirmFor, setConfirmFor] = useState(null);

  useEffect(() => setMode(initial), [initial]);

  // Already signed in → straight to the Studio (or moderation).
  useEffect(() => {
    if (user && profile) navigate(profile.is_admin ? '#admin' : '#studio');
  }, [user, profile, navigate]);

  const switchMode = m => {
    setMode(m);
    if (m !== 'reset') { try { history.replaceState(null, '', `#${m}`); } catch { /* sandboxed */ } }
  };

  return (
    <div className="container-x grid min-h-[100svh] gap-10 pb-20 pt-28 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-16 lg:pt-32">
      <Showcase mode={mode} />

      {/* Top-aligned, not centred: the form grows when you switch to sign-up and nothing above it may move. */}
      <div className="flex flex-col lg:pt-2">
        <div className="mx-auto w-full max-w-[460px]">
          <AnimatePresence mode="wait" initial={false}>
            {confirmFor ? (
              <Panel key="confirm">
                <h1 className="text-[clamp(1.9rem,1.4rem+1.6vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.035em]">{t('auth.confirmTitle')}</h1>
                <p className="mt-4 text-[15px] leading-relaxed text-muted">{t('auth.confirmSub', { email: confirmFor })}</p>
                <SpecularButton className="mt-8" variant="ghost" onClick={() => { setConfirmFor(null); switchMode('login'); }}>{t('auth.tabLogin')}</SpecularButton>
              </Panel>
            ) : mode === 'reset' ? (
              <Panel key="reset"><ResetForm backend={backend} onBack={() => switchMode('login')} /></Panel>
            ) : (
              <Panel key="main">
                <Segmented
                  value={mode}
                  onChange={switchMode}
                  layoutId="auth-mode"
                  options={[['login', t('auth.tabLogin')], ['signup', t('auth.tabSignup')]]}
                />
                {/* Both headings share one grid cell, so the block keeps the taller one's height and only cross-fades. */}
                <div className="mt-8 grid">
                  {['login', 'signup'].map(m => (
                    <motion.div
                      key={m}
                      aria-hidden={m !== mode}
                      initial={false}
                      animate={m === mode ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: m === 'login' ? -8 : 8, filter: 'blur(4px)' }}
                      transition={{ duration: 0.45, ease }}
                      className={cn('[grid-area:1/1]', m !== mode && 'pointer-events-none')}
                    >
                      {m === mode ? (
                        <h1 className="text-[clamp(1.9rem,1.4rem+1.6vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.035em]">{t(m === 'login' ? 'auth.loginTitle' : 'auth.signupTitle')}</h1>
                      ) : (
                        <p className="text-[clamp(1.9rem,1.4rem+1.6vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.035em]">{t(m === 'login' ? 'auth.loginTitle' : 'auth.signupTitle')}</p>
                      )}
                      <p className="mt-3 text-[15px] leading-relaxed text-muted">{t(m === 'login' ? 'auth.loginSub' : 'auth.signupSub')}</p>
                    </motion.div>
                  ))}
                </div>
                <AuthForm
                  mode={mode}
                  backend={backend}
                  onForgot={() => switchMode('reset')}
                  onSignedUp={res => (res.needsConfirm ? setConfirmFor(res.email) : navigate('#studio'))}
                  onSignedIn={() => {}}
                />
                <p className="mt-6 text-[13.5px] text-muted">
                  {t(mode === 'login' ? 'auth.noAccount' : 'auth.haveAccount')}{' '}
                  <button type="button" className="font-medium text-ink underline-offset-4 hover:underline" onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}>
                    {t(mode === 'login' ? 'auth.tabSignup' : 'auth.tabLogin')}
                  </button>
                </p>
              </Panel>
            )}
          </AnimatePresence>

          {backend?.mode === 'demo' && <DemoNote admin={backend.demoAdmin} />}
        </div>
      </div>
    </div>
  );
}

function Panel({ children }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.45, ease }}>
      {children}
    </motion.div>
  );
}

function AuthForm({ mode, backend, onForgot, onSignedUp }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [form, setForm] = useState({ name: '', role: 'wedding', roleCustom: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState(false);
  const set = k => e => { setForm(f => ({ ...f, [k]: e.target.value })); setErrors(x => ({ ...x, [k]: null })); setError(null); };
  const signup = mode === 'signup';

  const submit = async e => {
    e.preventDefault();
    const errs = {};
    if (signup && !form.name.trim()) errs.name = t('err.name');
    if (signup && form.role === 'other' && !cleanRoleCustom(form.roleCustom)) errs.roleCustom = t('err.roleCustom');
    if (!EMAIL.test(form.email.trim())) errs.email = t('err.email');
    if (form.password.length < 8) errs.password = t('err.password');
    setErrors(errs);
    if (Object.keys(errs).length || !backend) return;
    setBusy(true);
    setError(null);
    try {
      if (signup) {
        const res = await backend.signUp({ ...form, roleCustom: form.role === 'other' ? cleanRoleCustom(form.roleCustom) : '' });
        onSignedUp({ ...res, email: form.email.trim() });
      } else {
        await backend.signIn(form);
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
      <AnimatePresence initial={false}>
        {signup && (
          <motion.div
            key="signup-fields"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease }}
            className="-m-1 grid gap-5 overflow-hidden p-1"
          >
            <Input label={t('auth.name')} placeholder={t('auth.namePh')} autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
            <Select label={t('auth.role')} value={form.role} onChange={e => { setForm(f => ({ ...f, role: e.target.value })); setErrors(x => ({ ...x, roleCustom: null })); }} options={ROLES.map(r => [r, t(r === 'other' ? 'auth.roleOther' : `role.${r}`)])} />
            <AnimatePresence initial={false}>
              {form.role === 'other' && (
                <motion.div key="role-custom" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease }} className="-m-1 overflow-hidden p-1">
                  <Input label={t('auth.roleCustom')} hint={t('auth.roleCustomHint')} placeholder={t('auth.roleCustomPh')} maxLength={ROLE_CUSTOM_MAX} autoFocus value={form.roleCustom} onChange={set('roleCustom')} error={errors.roleCustom} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
      <Input label={t('auth.email')} type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={set('email')} error={errors.email} />
      <div className="relative">
        <Input
          label={t('auth.password')}
          type={reveal ? 'text' : 'password'}
          autoComplete={signup ? 'new-password' : 'current-password'}
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          hint={signup ? t('auth.passwordHint') : null}
          inputClassName="pr-20"
        />
        <button type="button" onClick={() => setReveal(r => !r)} className="absolute right-3 top-[38px] rounded-full px-2.5 py-1 text-[12px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">
          {t(reveal ? 'auth.hide' : 'auth.show')}
        </button>
      </div>

      {!signup && (
        <button type="button" onClick={onForgot} className="-mt-2 w-fit text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline">{t('auth.forgot')}</button>
      )}

      <AnimatePresence>{error && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Notice tone="error">{error}</Notice></motion.div>}</AnimatePresence>

      <SpecularButton type="submit" size="lg" dot={signup} disabled={busy || !backend} className="mt-1 w-full">
        {busy ? <Spinner /> : t(signup ? 'auth.submitSignup' : 'auth.submitLogin')}
      </SpecularButton>
      {signup && <p className="text-center text-[12px] text-muted">{t('auth.terms')}</p>}
    </form>
  );
}

function ResetForm({ backend, onBack }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');        // idle | busy | sent
  const [error, setError] = useState(null);

  const submit = async e => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) { setError(t('err.email')); return; }
    setState('busy');
    try { await backend.resetPassword(email); setState('sent'); } catch (err) { setError(errorText(err)); setState('idle'); }
  };

  return (
    <form onSubmit={submit} noValidate>
      <button type="button" onClick={onBack} className="text-[13px] text-muted hover:text-ink">← {t('auth.back')}</button>
      <h1 className="mt-6 text-[clamp(1.9rem,1.4rem+1.6vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.035em]">{t('auth.resetTitle')}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">{t('auth.resetSub')}</p>
      {state === 'sent' ? (
        <Notice className="mt-8">
          <span className="flex items-start gap-2"><CheckIcon className="mt-0.5 size-4 shrink-0 text-available" />{t('auth.resetSent')}</span>
          {backend.mode === 'demo' && <span className="mt-1 block text-muted">{t('auth.resetDemo')}</span>}
        </Notice>
      ) : (
        <div className="mt-8 grid gap-5">
          <Input label={t('auth.email')} type="email" autoComplete="email" value={email} onChange={e => { setEmail(e.target.value); setError(null); }} error={error} />
          <SpecularButton type="submit" size="lg" disabled={state === 'busy'} className="w-full">{state === 'busy' ? <Spinner /> : t('auth.resetSend')}</SpecularButton>
        </div>
      )}
    </form>
  );
}

function DemoNote({ admin }) {
  const { t } = useI18n();
  return (
    <motion.aside initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-10 border-t border-line pt-5 text-[12.5px] leading-relaxed text-muted">
      <p><span className="meta mr-2 text-ink">{t('auth.demoTitle')}</span>{t('auth.demoBody')}</p>
      <p className="mt-2">{t('auth.demoAdmin')} <span className="font-mono text-ink">{admin.email}</span> · <span className="font-mono text-ink">{admin.password}</span></p>
    </motion.aside>
  );
}

/** The photograph and three promises beside the form. */
function Showcase({ mode }) {
  const { t } = useI18n();
  const shot = mode === 'signup' ? { id: 'w25', tone: '#ceccd1' } : { id: 'w01', tone: '#505346' };
  const perks = ['auth.perk1', 'auth.perk2', 'auth.perk3'];
  return (
    <div className="relative hidden h-[min(780px,calc(100svh-10rem))] min-h-[520px] overflow-hidden rounded-[22px] border border-line shadow-lift lg:sticky lg:top-28 lg:block">
      <AnimatePresence initial={false}>
        <motion.img
          key={shot.id}
          src={img(shot.id)}
          alt=""
          initial={{ opacity: 0, scale: 1.06 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, ease }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
      <div aria-hidden className="absolute -bottom-1/3 left-0 h-2/3 w-full" style={{ background: `radial-gradient(60% 60% at 30% 70%, ${glow(shot.tone, 0.35)}, transparent)` }} />
      <ul className="absolute inset-x-0 bottom-0 grid gap-3 p-8 text-on-photo">
        {perks.map((k, i) => (
          <motion.li
            key={k}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 + i * 0.08, ease }}
            className="flex items-center gap-3 text-[15px]"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/15 backdrop-blur"><CheckIcon className="size-3.5" /></span>
            {t(k)}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
