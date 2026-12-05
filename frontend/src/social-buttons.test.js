import test from 'node:test'
import assert from 'node:assert/strict'
import { act } from 'react'
import { mountAccount } from './account-test-support.js'
import { deferred, tick, value } from './auth-test-support.js'

for (const screen of ['LoginScreen', 'SignupScreen']) {
  for (const provider of ['google', 'discord', 'github']) {
    test(screen + ' offers an accessible ' + provider + ' action without submitting credentials', async t => {
      const calls = [], pending = deferred()
      const social = { providers: ['google', 'discord', 'github'], start: p => { calls.push(p); return pending.promise } }
      const f = await mountAccount(t, 'account-screens.jsx', screen, { social,
        actions: { signUp() { throw new Error('Unexpected signup') }, signIn() { throw new Error('Unexpected login') } } })
      assert.equal(document.querySelector('[role=group]').getAttribute('aria-label'), 'Continue with a social account')
      const buttons = [...document.querySelectorAll('.social-button')]
      assert.equal(buttons.length, 3); assert.ok(buttons.every(b => b.type === 'button'))
      f.input('email', 'private@example.invalid'); f.input('password', 'PRIVATE_PASSWORD')
      const index = ['google', 'discord', 'github'].indexOf(provider)
      await act(async () => { buttons[index].click(); buttons[index].click(); await tick() })
      assert.deepEqual(calls, [provider]); assert.equal(document.querySelector('[name=password]').value, '')
      assert.equal(document.querySelector('[name=email]').value, '')
      assert.ok(buttons.every(b => b.disabled)); assert.equal(document.querySelector('[type=submit]').disabled, true)
      await act(async () => { pending.resolve({ status: 'unavailable', message: 'PRIVATE_TOKEN' }); await tick() })
      assert.match(f.text(), /could not reach the account service/)
      assert.doesNotMatch(f.text(), /PRIVATE_|private@/)
      assert.equal(document.activeElement.getAttribute('role'), 'alert')
      assert.ok(buttons.every(b => !b.disabled))
    })
  }
}

test('successful initiation keeps every credential control disabled until navigation', async t => {
  const f = await mountAccount(t, 'account-screens.jsx', 'LoginScreen', {
    actions: {}, social: { providers: ['google'], start: async () => ({ status: 'redirecting' }) } })
  await f.click('.social-button')
  assert.match(f.text(), /Opening your provider securely/)
  assert.equal(document.querySelector('[name=password]').disabled, true)
  assert.equal(document.querySelector('.social-button').disabled, true)
  assert.equal(document.activeElement.getAttribute('role'), 'status')
})

test('a session/account switch discards a late provider failure and hides provider controls', async t => {
  const request = deferred()
  const f = await mountAccount(t, 'account-screens.jsx', 'LoginScreen', {
    actions: {}, social: { providers: ['github'], start: () => request.promise } })
  await f.click('.social-button')
  await act(async () => { f.emit('SIGNED_IN', value('other')); await tick(); request.resolve({ status: 'unavailable' }); await tick() })
  assert.match(f.text(), /profile and account access are checked separately/)
  assert.equal(document.querySelector('.social-button'), null)
  assert.doesNotMatch(f.text(), /could not reach/)
})

test('providers are absent until reviewed configuration enables them', async t => {
  await mountAccount(t, 'account-screens.jsx', 'SignupScreen', { actions: {} })
  assert.equal(document.querySelector('.social-options'), null)
  assert.ok(document.querySelector('[name=password]'))
})
