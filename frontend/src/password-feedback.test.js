import assert from 'node:assert/strict'
import test from 'node:test'
import { act } from 'react'
import { mountAccount } from './account-test-support.js'
import { passwordRequirements, passwordFeedback } from './password-feedback.js'

const policy = { minimumLength: 8, requiredCharacters: 'abcdefghijklmnopqrstuvwxyz:ABCDEFGHIJKLMNOPQRSTUVWXYZ:0123456789:!@#' }
test('local checks mirror reviewed Unicode length and exact provider character sets, with no guessed defaults', () => {
  assert.deepEqual(passwordRequirements().map(r => r.label), ['At least 6 characters'])
  assert.equal(passwordRequirements()[0].test('abcde'), false)
  for (const password of ['abcdef', '111111', '!!!!!!']) assert.equal(passwordRequirements()[0].test(password), true)
  for (const invalid of [null, {}, { minimumLength: 0, requiredCharacters: '' }, { minimumLength: 8, requiredCharacters: [] }]) {
    assert.throws(() => passwordRequirements(invalid), /Reviewed password display policy required/)
  }
  const rules = passwordRequirements(policy)
  const form = (password, confirmation) => ({ elements: { namedItem: name => ({ value: name === 'password' ? password : confirmation }) } })
  assert.deepEqual(passwordFeedback(form('Aa12345!', 'Aa12345!'), rules), { met: [true, true, true, true, true], matches: true, mismatch: false })
  assert.deepEqual(passwordFeedback(form('', ''), rules), { met: [false, false, false, false, false], matches: false, mismatch: false })
  assert.equal(passwordRequirements({ minimumLength: 2, requiredCharacters: '' })[0].test('\u{1f3ac}'), false)
  assert.equal(passwordFeedback(form('aaaaaaaa', 'different'), rules).mismatch, true)
})

test('signup feedback changes immediately, masks both inputs, blocks mismatch and clears check results before provider I/O', async t => {
  let calls = 0
  const f = await mountAccount(t, 'account-screens.jsx', 'SignupScreen', { passwordPolicy: policy,
    actions: { signUp: async () => { calls++; return { status: 'unavailable' } } } })
  async function type(name, value) {
    await act(async () => { f.input(name, value); document.querySelector(`[name="${name}"]`).dispatchEvent(new f.dom.window.Event('input', { bubbles: true })) })
  }
  const met = () => [...document.querySelectorAll('[aria-label="Password requirements"] li')].map(li => li.dataset.met)
  assert.deepEqual(met(), ['false', 'false', 'false', 'false', 'false'])
  for (const input of document.querySelectorAll('input[autocomplete="new-password"]')) assert.equal(input.type, 'password')
  await type('password', 'Aa12345!'); assert.deepEqual(met(), ['true', 'true', 'true', 'true', 'true'])
  assert.match(f.text(), /Passwords do not match yet/)
  await type('confirmation', 'different'); assert.equal(document.querySelector('[name="confirmation"]').getAttribute('aria-invalid'), 'true')
  f.input('email', 'offline@example.invalid'); await f.submit(); assert.equal(calls, 0)
  await type('confirmation', 'Aa12345!'); assert.match(f.text(), /Passwords match/)
  await f.click('[aria-label="Show password"]'); assert.equal(document.querySelector('[name="password"]').type, 'text')
  await f.click('[aria-label="Hide password"]'); assert.equal(document.querySelector('[name="password"]').type, 'password')
  await f.submit(); assert.equal(calls, 1); assert.deepEqual(met(), ['false', 'false', 'false', 'false', 'false'])
  assert.doesNotMatch(document.body.innerHTML, /Aa12345!|different/)
})
