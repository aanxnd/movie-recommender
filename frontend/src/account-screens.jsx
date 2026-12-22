import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from './auth-context.js'
import { Brand } from './components/ui.jsx'
import { Palette } from 'lucide-react'
import ThemeDialog from './components/ThemeDialog.jsx'
import { useTheme } from './use-theme.js'
import './account-screens.css'
import { EmailCodeScreen } from './email-code-screen.jsx'
import { SocialButtons } from './social-buttons.jsx'
import { passwordRequirements, passwordFeedback } from './password-feedback.js'

export function AuthFrame({ title, description, children }) {
  const { theme, saved, changeTheme } = useTheme(), [themeOpen, setThemeOpen] = useState(false)
  return <div className="auth-page"><main className="auth-shell">
    <div className="auth-tools"><button type="button" className="theme-trigger" aria-haspopup="dialog"
      aria-label="Change website theme" onClick={() => setThemeOpen(true)}><Palette size={18} aria-hidden="true" /><span>Theme</span></button></div>
    <aside className="auth-editorial">
    <Brand /><p className="eyebrow">A LITTLE MORE YOU</p>
    <p className="auth-quote">Cinema done <em>your way.</em></p>
    <p className="auth-description">Find your next favorite. Keep the ones that stay with you.</p>
    <img className="auth-cinema" src="/cinema-studies.svg" alt="" width="720" height="360" />
  </aside><section className="auth-card" aria-label={title}>
    <p className="eyebrow">YOUR MOVELLE</p><h1>{title}</h1>{description && <p className="auth-intro">{description}</p>}
    {children}<p className="auth-footnote">Just looking? Movie browsing stays open to everyone.</p>
  </section></main><ThemeDialog open={themeOpen} onClose={() => setThemeOpen(false)}
    theme={theme} onChange={changeTheme} saved={saved} /></div>
}

export function AuthNotice({ children, error = false, focus = true }) {
  const ref = useRef(null)
  useEffect(() => { if (focus) ref.current?.focus() }, [children, focus])
  return <div className={'auth-notice' + (error ? ' auth-error' : '')} ref={ref} tabIndex={-1}
    role={error ? 'alert' : 'status'}>{children}</div>
}

export function Password({ label, name, autoComplete, disabled, describedBy, invalid }) {
  const id = useId(), [visible, setVisible] = useState(false)
  return <div className="auth-field"><label htmlFor={id}>{label}</label><div className="auth-password">
    <input id={id} name={name} type={visible ? 'text' : 'password'} required disabled={disabled}
      autoComplete={autoComplete} aria-describedby={describedBy} aria-invalid={invalid || undefined} />
    <button type="button" disabled={disabled} aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
      aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
  </div></div>
}

const errors = {
  invalid: 'Check your email and password, and complete any email confirmation. For signup, use a password accepted by the service.',
  mismatch: 'Your passwords do not match. Please enter them again.',
  'rate-limited': 'Too many attempts. Please wait before trying again.',
  unavailable: 'We could not reach the account service. Please try again later.',
  busy: 'An account request is already in progress. Please wait.',
  cancelled: 'Your session changed. Please start again.',
}

function CredentialScreen({ signup, actions, social, onSwitch, passwordPolicy }) {
  const auth = useAuth(), id = useId(), form = useRef(null), ticket = useRef(0), active = useRef(false)
  const pendingEmail = useRef('')
  const [busy, setBusy] = useState(false), [status, setStatus] = useState(null)
  const requirements = passwordRequirements(passwordPolicy)
  const [feedback, setFeedback] = useState({ met: [], matches: false, mismatch: false })
  function updateFeedback() { if (signup && form.current) setFeedback(passwordFeedback(form.current, requirements)) }
  useEffect(() => {
    ticket.current++; active.current = false; setBusy(false); setStatus(null); form.current?.reset()
    setFeedback({ met: [], matches: false, mismatch: false })
    return () => { ticket.current++; active.current = false; form.current?.reset() }
  }, [auth.generation])
  const disabled = busy || ['restoring', 'refreshing', 'logging-out', 'authenticated'].includes(auth.status)
  async function continueWithProvider(provider) {
    if (active.current || disabled) return
    active.current = true; const current = ++ticket.current; setBusy(true); setStatus(null); form.current?.reset()
    updateFeedback()
    let redirecting = false
    try {
      const result = await social.start(provider)
      if (ticket.current === current) {
        redirecting = result?.status === 'redirecting'
        setStatus(redirecting ? 'redirecting' : errors[result?.status] ? result.status : 'unavailable')
      }
    } catch { if (ticket.current === current) setStatus('unavailable') }
    finally { if (ticket.current === current) { active.current = redirecting; setBusy(redirecting) } }
  }
  async function submit(event) {
    event.preventDefault()
    if (active.current || disabled || !form.current.reportValidity()) return
    const fields = new FormData(form.current), email = fields.get('email'), password = fields.get('password')
    if (signup) pendingEmail.current = email
    if (signup && password !== fields.get('confirmation')) { setStatus('mismatch'); return }
    active.current = true; const current = ++ticket.current; setBusy(true); setStatus(null)
    // Uncontrolled fields only; passwords are never retained in React state.
    for (const input of form.current.querySelectorAll('input[name="password"], input[name="confirmation"]')) input.value = ''
    updateFeedback()
    try {
      const result = await (signup ? actions.signUp(email, password) : actions.signIn(email, password))
      if (ticket.current === current) setStatus(result?.status === 'check-email' && signup ? 'check-email' :
        result?.status === 'signed-in' && !signup ? 'signed-in' : errors[result?.status] ? result.status : 'unavailable')
    } catch { if (ticket.current === current) setStatus('unavailable') }
    finally { if (ticket.current === current) { active.current = false; setBusy(false) } }
  }
  if (signup && status === 'check-email') return <EmailCodeScreen actions={actions} initialEmail={pendingEmail.current} />
  return <AuthFrame title={signup ? 'Make yourself at home.' : 'Welcome back.'}
    description={signup ? 'A place for your ratings, discoveries and films worth sharing.' : undefined}>
    {auth.status === 'authenticated' || status === 'signed-in' ?
      <AuthNotice>Signed in on this device. Your profile and account access are checked separately.</AuthNotice> :
      <form ref={form} onSubmit={submit} onInput={updateFeedback} aria-busy={busy}>
        <SocialButtons social={social} disabled={disabled} onContinue={continueWithProvider} />
        <div className="auth-field"><label htmlFor={id}>Email address</label>
          <input id={id} name="email" type="email" autoComplete="username" required disabled={disabled} /></div>
        <Password key={'password-' + auth.generation} label="Password" name="password" autoComplete={signup ? 'new-password' : 'current-password'}
          disabled={disabled} describedBy={signup ? id + '-policy' : undefined} />
        {signup && <><ul id={id + '-policy'} className="password-checks" aria-label="Password requirements">
          {requirements.map((rule, index) => <PasswordCheck key={rule.label} met={feedback.met[index]}>{rule.label}</PasswordCheck>)}
        </ul><Password key={'confirmation-' + auth.generation} label="Confirm password" name="confirmation" autoComplete="new-password"
          disabled={disabled} describedBy={id + '-match'} invalid={feedback.mismatch} />
          <ul id={id + '-match'} className="password-checks" aria-live="polite" aria-atomic="true">
            <PasswordCheck met={feedback.matches}>Passwords {feedback.matches ? 'match' : 'do not match yet'}</PasswordCheck>
          </ul></>}
        {status && <AuthNotice error={status !== 'redirecting'}>{status === 'redirecting' ?
          'Opening your provider securely…' : errors[status] || errors.unavailable}</AuthNotice>}
        <button className="button-primary auth-submit" type="submit" disabled={disabled}>
          {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
      </form>}
    {onSwitch && <p className="auth-switch">{signup ? 'Already have an account?' : 'New to Movelle?'}{' '}
      <button className="text-link" type="button" onClick={onSwitch}>{signup ? 'Sign in' : 'Create an account'}</button></p>}
  </AuthFrame>
}

export const SignupScreen = props => <CredentialScreen {...props} signup />
export const LoginScreen = props => <CredentialScreen {...props} signup={false} />

function PasswordCheck({ met, children }) {
  return <li data-met={Boolean(met)}><span className="check-icon" aria-hidden="true">{met ? '\u2713' : '\u00d7'}</span>
    <span className="sr-only">{met ? 'Satisfied: ' : 'Not satisfied: '}</span><span>{children}</span></li>
}

const verification = {
  loading: ['Opening your link…', 'Please wait while the account service processes this link.'],
  'check-email': ['Check your email.', 'If signup can proceed, a confirmation link will arrive. Check your junk folder too.'],
  missing: ['No confirmation link here.', 'Open the complete link from your email in the browser where you started.'],
  invalid: ['We could not use this link.', 'It may be incomplete, unsupported or no longer usable. Return to sign in.'],
  expired: ['This link is no longer usable.', 'It may have expired or already been used. Return to sign in to continue.'],
  unavailable: ['A pause in the opening scene.', 'The account service is unavailable. Return to sign in later; this link may already have been processed.'],
  'rate-limited': ['A little breathing room.', 'Too many attempts. Wait before returning to sign in.'],
  unproven: ['Link processed. One more step.', 'This link does not establish signup confirmation. Sign in to continue; account access is checked separately.'],
}

export function VerificationScreen({ actions, onSignIn }) {
  const [status, setStatus] = useState('loading')
  useEffect(() => {
    let alive = true
    // Helper scrubs synchronously, before the first await; its per-document promise is once-only.
    try { Promise.resolve(actions.confirm()).then(result => {
      if (alive) setStatus(verification[result?.status] ? result.status : 'invalid')
    }, () => { if (alive) setStatus('unavailable') }) } catch { setStatus('unavailable') }
    return () => { alive = false }
  }, [actions])
  const [title, message] = verification[status]
  return <AuthFrame title={title} description="A secure start to your Movelle story.">
    <AuthNotice error={!['loading', 'check-email', 'unproven'].includes(status)}>{message}</AuthNotice>
    {onSignIn && status !== 'loading' && <button className="button-primary auth-submit" type="button" onClick={onSignIn}>Go to sign in</button>}
  </AuthFrame>
}
