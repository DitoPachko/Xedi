import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import PhotoWall from '../components/PhotoWall';
import { ROLES, ROLE_CUSTOM_MAX, cleanRoleCustom } from '../lib/role';
import UsernameField from '../components/studio/UsernameField';
import { cleanUsername, usernameProblem } from '../lib/username';
import { cn } from '../lib/util';
import SpecularButton from '../components/motion/SpecularButton';
import { CheckIcon } from '../components/Icons';

// Facebook sign-in: switch on once the Facebook app is connected in Supabase (Authentication, Providers).
const FACEBOOK = false;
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
  const [mode, setMode] = useState(initial);         // login | signup | reset | newPassword
  const [confirmFor, setConfirmFor] = useState(null);

  useEffect(() => setMode(initial), [initial]);

  // Already signed in → straight to the Studio (or moderation).
  useEffect(() => {
    if (user && profile && mode !== 'newPassword') navigate(profile.is_admin ? '/admin' : '/studio');
  }, [user, profile, navigate, mode]);

  const switchMode = m => {
    setMode(m);
    try { history.replaceState(null, '', `#${m}`); } catch { /* sandboxed */ }
  };

  return (
    <div className="container-x grid min-h-[100svh] grid-cols-[minmax(0,1fr)] gap-8 pb-16 pt-[88px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start lg:gap-16 lg:pt-[88px]">
      <Showcase mode={mode} />

      {/* Top-aligned, not centred: the form grows when you switch to sign-up and nothing above it may move. */}
      <div className="flex flex-col">
        <div className="mx-auto w-full max-w-[460px]">
          <AnimatePresence mode="wait" initial={false}>
            {confirmFor ? (
              <Panel key="confirm">
                <h1 className="text-[clamp(1.6rem,1.2rem+1.1vw,2.1rem)] font-medium leading-[1.08] tracking-[-0.03em]">{t('auth.confirmTitle')}</h1>
                <p className="mt-4 text-[15px] leading-relaxed text-muted">{t('auth.confirmSub', { email: confirmFor })}</p>
                <SpecularButton className="mt-8" variant="ghost" onClick={() => { setConfirmFor(null); switchMode('login'); }}>{t('auth.tabLogin')}</SpecularButton>
              </Panel>
            ) : mode === 'newPassword' ? (
              <Panel key="new"><NewPasswordForm backend={backend} user={user} onDone={() => navigate(profile?.is_admin ? '/admin' : '/studio')} onRestart={() => navigate('/reset')} /></Panel>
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
                <div className="mt-6 grid">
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
                        <h1 className="text-[clamp(1.6rem,1.2rem+1.1vw,2.1rem)] font-medium leading-[1.08] tracking-[-0.03em]">{t(m === 'login' ? 'auth.loginTitle' : 'auth.signupTitle')}</h1>
                      ) : (
                        <p className="text-[clamp(1.6rem,1.2rem+1.1vw,2.1rem)] font-medium leading-[1.08] tracking-[-0.03em]">{t(m === 'login' ? 'auth.loginTitle' : 'auth.signupTitle')}</p>
                      )}
                      <p className="mt-2 text-[14px] leading-relaxed text-muted [@media(max-height:760px)]:hidden">{t(m === 'login' ? 'auth.loginSub' : 'auth.signupSub')}</p>
                    </motion.div>
                  ))}
                </div>
                <AuthForm
                  mode={mode}
                  backend={backend}
                  onForgot={() => switchMode('reset')}
                  onSignedUp={res => (res.needsConfirm ? setConfirmFor(res.email) : navigate('/studio'))}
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
  const [form, setForm] = useState({ name: '', username: '', role: 'wedding', roleCustom: '', email: '', password: '' });
  // The username follows the name until the person edits it.
  const [ownUsername, setOwnUsername] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState(false);
  const set = k => e => { setForm(f => ({ ...f, [k]: e.target.value })); setErrors(x => ({ ...x, [k]: null })); setError(null); };
  const setName = e => {
    const name = e.target.value;
    setForm(f => ({ ...f, name, username: ownUsername ? f.username : cleanUsername(name) }));
    setErrors(x => ({ ...x, name: null, username: null }));
    setError(null);
  };
  const setUsername = v => { setOwnUsername(true); setForm(f => ({ ...f, username: v })); setErrors(x => ({ ...x, username: null })); setError(null); };
  const usernameError = () => {
    const p = usernameProblem(cleanUsername(form.username));
    return p ? t(p === 'short' ? 'err.usernameShort' : 'err.username') : null;
  };
  const signup = mode === 'signup';

  // Google or Facebook: on the sign-up tab the chosen genre goes along and is saved once the account exists.
  const oauth = provider => async () => {
    if (signup && form.role === 'other' && !cleanRoleCustom(form.roleCustom)) { setErrors(x => ({ ...x, roleCustom: t('err.roleCustom') })); return; }
    // an empty username is fine here: the page gets one made from the Google name, and it can be changed later
    if (signup && form.username.trim() && usernameError()) { setErrors(x => ({ ...x, username: usernameError() })); return; }
    setBusy(true);
    setError(null);
    try {
      await backend.signInWithProvider(provider, signup ? { role: form.role, roleCustom: cleanRoleCustom(form.roleCustom), username: cleanUsername(form.username) } : {});
      // The browser now leaves for Google; keep the button busy until it does.
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const submit = async e => {
    e.preventDefault();
    const errs = {};
    if (signup && !form.name.trim()) errs.name = t('err.name');
    if (signup && form.role === 'other' && !cleanRoleCustom(form.roleCustom)) errs.roleCustom = t('err.roleCustom');
    if (signup && usernameError()) errs.username = usernameError();
    if (!EMAIL.test(form.email.trim())) errs.email = t('err.email');
    if (form.password.length < 8) errs.password = t('err.password');
    setErrors(errs);
    if (Object.keys(errs).length || !backend) return;
    setBusy(true);
    setError(null);
    try {
      if (signup) {
        const res = await backend.signUp({ ...form, username: cleanUsername(form.username), roleCustom: form.role === 'other' ? cleanRoleCustom(form.roleCustom) : '' });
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
    <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
      {/* Google first: the quickest way in, ringed in Google's four colours */}
      <span className="block rounded-full bg-[linear-gradient(90deg,#4285F4_0%,#4285F4_22%,#EA4335_40%,#FBBC05_60%,#34A853_78%,#34A853_100%)] p-[2px] shadow-card">
        <button
          type="button"
          onClick={oauth('google')}
          disabled={busy || !backend}
          className="flex h-12 w-full items-center justify-center gap-3 rounded-full bg-surface text-[15px] font-medium text-ink transition-transform active:scale-[0.98] disabled:opacity-50"
        >
          <GoogleMark />
          {t('auth.google')}
        </button>
      </span>
      {FACEBOOK && <button
        type="button"
        onClick={oauth('facebook')}
        disabled={busy || !backend}
        className="-mt-1 flex h-12 w-full items-center justify-center gap-3 rounded-full bg-[#1877F2] text-[15px] font-medium text-white shadow-card transition-transform active:scale-[0.98] disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden><path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></svg>
        {t('auth.facebook')}
      </button>}
      <div className="flex items-center gap-4 text-[12px] text-muted" aria-hidden>
        <span className="h-px flex-1 bg-line" />{t('auth.orEmail')}<span className="h-px flex-1 bg-line" />
      </div>

      <AnimatePresence initial={false}>
        {signup && (
          <motion.div
            key="signup-fields"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease }}
            className="-m-1 grid gap-4 overflow-hidden p-1"
          >
            {/* Name and genre side by side, so the Google button stays on screen without scrolling. */}
            <div className="grid gap-4 sm:grid-cols-2">
            <Input compact label={t('auth.name')} placeholder={t('auth.namePh')} autoComplete="name" value={form.name} onChange={setName} error={errors.name} />
            <Select compact label={t('auth.roleShort')} value={form.role} onChange={e => { setForm(f => ({ ...f, role: e.target.value })); setErrors(x => ({ ...x, roleCustom: null })); }} options={ROLES.map(r => [r, t(r === 'other' ? 'auth.roleOther' : `cat.${r}`)])} />
            </div>
            <AnimatePresence initial={false}>
              {form.role === 'other' && (
                <motion.div key="role-custom" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease }} className="-m-1 overflow-hidden p-1">
                  <Input compact label={t('auth.roleCustom')} hint={t('auth.roleCustomHint')} placeholder={t('auth.roleCustomPh')} maxLength={ROLE_CUSTOM_MAX} autoFocus value={form.roleCustom} onChange={set('roleCustom')} error={errors.roleCustom} />
                </motion.div>
              )}
            </AnimatePresence>
            <UsernameField compact backend={backend} value={form.username} onChange={setUsername} error={errors.username} />
          </motion.div>
        )}
      </AnimatePresence>
      <div className={cn('grid gap-4', signup && 'sm:grid-cols-2')}>
      <Input compact label={t('auth.email')} type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={set('email')} error={errors.email} />
      <div className="relative">
        <Input
          compact
          label={t('auth.password')}
          type={reveal ? 'text' : 'password'}
          autoComplete={signup ? 'new-password' : 'current-password'}
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          inputClassName="pr-20"
        />
        <button type="button" onClick={() => setReveal(r => !r)} className="absolute right-3 top-[36px] rounded-full px-2.5 py-1 text-[12px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">
          {t(reveal ? 'auth.hide' : 'auth.show')}
        </button>
        {!signup && (
          <button type="button" onClick={onForgot} className="absolute right-0 top-0 text-[12.5px] text-muted underline-offset-4 hover:text-ink hover:underline">{t('auth.forgot')}</button>
        )}
      </div>
      </div>

      <AnimatePresence>{error && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Notice tone="error">{error}</Notice></motion.div>}</AnimatePresence>

      <SpecularButton type="submit" dot={signup} disabled={busy || !backend} className="mt-1 h-12 w-full">
        {busy ? <Spinner /> : t(signup ? 'auth.submitSignup' : 'auth.submitLogin')}
      </SpecularButton>

      {signup && <p className="text-center text-[12px] text-muted">{t('auth.terms')}</p>}
    </form>
  );
}

/** Google's "G", in its own colours as their sign-in guidelines ask. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-[18px]" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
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
      <h1 className="mt-6 text-[clamp(1.6rem,1.2rem+1.1vw,2.1rem)] font-medium leading-[1.08] tracking-[-0.03em]">{t('auth.resetTitle')}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">{t('auth.resetSub')}</p>
      {state === 'sent' ? (
        <Notice className="mt-8">
          <span className="flex items-start gap-2"><CheckIcon className="mt-0.5 size-4 shrink-0 text-available" />{t('auth.resetSent')}</span>
          {backend.mode === 'demo' && <span className="mt-1 block text-muted">{t('auth.resetDemo')}</span>}
        </Notice>
      ) : (
        <div className="mt-8 grid gap-5">
          <Input compact label={t('auth.email')} type="email" autoComplete="email" value={email} onChange={e => { setEmail(e.target.value); setError(null); }} error={error} />
          <SpecularButton type="submit" size="lg" disabled={state === 'busy'} className="w-full">{state === 'busy' ? <Spinner /> : t('auth.resetSend')}</SpecularButton>
        </div>
      )}
    </form>
  );
}

/** After the email link: the reset session is open, so ask for the new password twice. */
function NewPasswordForm({ backend, user, onDone, onRestart }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle');        // idle | busy | done

  const submit = async e => {
    e.preventDefault();
    const errs = {};
    if (pw.length < 8) errs.pw = t('err.password');
    else if (pw !== again) errs.again = t('err.passwordMatch');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setState('busy');
    try {
      await backend.updatePassword(pw);
      setState('done');
      setTimeout(onDone, 1400);
    } catch (err) { setErrors({ pw: errorText(err) }); setState('idle'); }
  };

  // Opened without a valid link (expired, used, or typed by hand).
  if (!user) {
    return (
      <div>
        <h1 className="text-[clamp(1.6rem,1.2rem+1.1vw,2.1rem)] font-medium leading-[1.08] tracking-[-0.03em]">{t('auth.newTitle')}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">{t('auth.newExpired')}</p>
        <SpecularButton className="mt-8" onClick={onRestart}>{t('auth.resetSend')}</SpecularButton>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1 className="text-[clamp(1.6rem,1.2rem+1.1vw,2.1rem)] font-medium leading-[1.08] tracking-[-0.03em]">{t('auth.newTitle')}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">{t('auth.newSub')}</p>
      {state === 'done' ? (
        <Notice className="mt-8"><span className="flex items-start gap-2"><CheckIcon className="mt-0.5 size-4 shrink-0 text-available" />{t('auth.newDone')}</span></Notice>
      ) : (
        <div className="mt-8 grid gap-5">
          <Input compact label={t('auth.newPassword')} type="password" autoComplete="new-password" value={pw} onChange={e => { setPw(e.target.value); setErrors({}); }} error={errors.pw} />
          <Input compact label={t('auth.newAgain')} type="password" autoComplete="new-password" value={again} onChange={e => { setAgain(e.target.value); setErrors({}); }} error={errors.again} />
          <SpecularButton type="submit" size="lg" disabled={state === 'busy'} className="w-full">{state === 'busy' ? <Spinner /> : t('auth.newSave')}</SpecularButton>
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
  const perks = ['auth.perk1', 'auth.perk2', 'auth.perk3'];
  return (
    <>
      {/* Computers: a tall card with the wall of photos and the three promises. */}
      <div className="relative hidden h-[min(760px,calc(100svh-8rem))] min-h-[480px] overflow-hidden rounded-[22px] border border-line bg-[radial-gradient(70%_60%_at_70%_25%,rgba(214,80,58,.35),transparent_70%),#141414] shadow-lift lg:sticky lg:top-[88px] lg:block">
        <PhotoWall count={42} cols={6} className="animate-[wall-in_1.4s_ease-out]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/0" />
        <div aria-hidden className="absolute -bottom-1/3 left-0 h-2/3 w-full bg-[radial-gradient(60%_60%_at_30%_70%,rgba(214,80,58,.28),transparent)]" />
        <div className="absolute inset-x-0 bottom-0 p-8 text-on-photo">
          <p className="max-w-[18ch] text-[clamp(1.6rem,1rem+1.4vw,2.3rem)] font-medium leading-[1.05] tracking-[-0.03em]">{t('auth.showcaseTitle')}</p>
          <ul className="mt-6 grid gap-3 border-t border-white/15 pt-6">
            {perks.map((k, i) => (
              <motion.li
                key={k}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.3 + i * 0.08, ease }}
                className="flex items-center gap-3 text-[15px]"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/15"><CheckIcon className="size-3.5" /></span>
                {t(k)}
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
