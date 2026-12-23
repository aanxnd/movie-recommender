// Reviewed display metadata only. Supabase remains the password-policy authority.
// Character sets use GoTrue's colon-separated required-character configuration.
// Owner confirmed these existing hosted settings on 2026-12-22; no settings changed.
export const SIGNUP_PASSWORD_POLICY = Object.freeze({ minimumLength: 6, requiredCharacters: '' })
export function passwordRequirements(policy = SIGNUP_PASSWORD_POLICY) {
  if (!Number.isInteger(policy?.minimumLength) || policy.minimumLength < 1 || policy.minimumLength > 72 ||
      typeof policy.requiredCharacters !== 'string' || policy.requiredCharacters.length > 256) {
    throw new Error('Reviewed password display policy required')
  }
  const names = { abcdefghijklmnopqrstuvwxyz: 'A lowercase letter', ABCDEFGHIJKLMNOPQRSTUVWXYZ: 'An uppercase letter',
    '0123456789': 'A number' }
  return [{ label: `At least ${policy.minimumLength} characters`, test: value => [...value].length >= policy.minimumLength },
    ...policy.requiredCharacters.split(':').filter(Boolean).map(characters => ({
      label: names[characters] || `A character from ${characters}`, test: value => [...value].some(c => characters.includes(c)),
    }))]
}

// Values stay in uncontrolled inputs; only booleans leave this synchronous check.
export function passwordFeedback(form, requirements) {
  const password = form.elements.namedItem('password').value, confirmation = form.elements.namedItem('confirmation').value
  return { met: requirements.map(rule => rule.test(password)), matches: confirmation.length > 0 && password === confirmation,
    mismatch: confirmation.length > 0 && password !== confirmation }
}
