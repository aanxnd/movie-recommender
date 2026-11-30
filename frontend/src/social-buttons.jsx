import './social-buttons.css'

const names = { google: 'Google', discord: 'Discord', github: 'GitHub' }
export function SocialButtons({ social, disabled, onContinue }) {
  if (!social?.providers?.length) return null
  return <><div className="social-options" role="group" aria-label="Continue with a social account">
    {social.providers.map(provider => <button key={provider} type="button" className="social-button"
      disabled={disabled} onClick={() => onContinue(provider)}>
      <span className="social-mark" aria-hidden="true">{provider === 'github' ? 'GH' : names[provider]?.[0]}</span>
      <span>Continue with {names[provider]}</span>
    </button>)}
  </div><p className="social-divider"><span>Or continue with email</span></p></>
}

export const socialCallbackMessage = status => ({
  'signed-in': 'Signed in with your provider. Your Movelle profile and account access are checked separately.',
  'mfa-required': 'Your account has an enrolled authenticator. Verify it before accessing your profile or personal features.',
  expired: 'This sign-in attempt expired or was already handled. Start again from Sign in.',
  'rate-limited': 'Too many attempts. Wait before starting another sign-in.',
}[status] ?? 'Social sign-in could not be completed. It may have been cancelled or rejected. Start again from Sign in.')
