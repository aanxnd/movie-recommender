import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createSocialAuth, approvedSocialProviders } from './social-auth.js'
import { getBrowserSupabaseClient } from './supabase-client.js'
import { getSessionController } from './auth-session.js'
import { signingFixture, json, origin, projectUrl, code, subject, otherSubject } from './password-test-support.js'
import { deferred, tick } from './auth-test-support.js'

async function setup(t, { provider = 'google', method = 'oauth', failure, enrolled = false, aal = 'aal1', sub = subject, claims = {}, corrupt = false } = {}) {
  const dom = new JSDOM('', { url: origin }), redirects = [], calls = [], logs = []
  const keys = await signingFixture(), signed = await keys.sign({ sub, aal, ...claims }, method), waiting = deferred()
  if (corrupt) signed.access_token = signed.access_token.slice(0, -10) + 'dGFtcGVyZWQ'
  Object.assign(signed.user, { email_confirmed_at: '2026-01-01T00:00:00Z', is_anonymous: false,
    factors: enrolled ? [{ id: code, factor_type: 'totp', status: 'verified' }] : [] })
  const browser = { localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage,
    history: dom.window.history, location: { origin, get href() { return dom.window.location.href }, assign: url => redirects.push(url) } }
  t.mock.method(console, 'error', e => logs.push(String(e)))
  const config = { browser, projectUrl, appOrigin: origin, publishableKey: 'sb_publishable_offline',
    oauthProviders: ['google', 'discord', 'github'], fetcher: async (url, init) => {
      const target = new URL(url); calls.push({ path: target.pathname, body: init.body && JSON.parse(init.body) })
      if (target.pathname.endsWith('/logout')) return json({})
      if (failure === 'network') throw new Error('PRIVATE_PROVIDER_DETAIL')
      if (target.pathname.endsWith('/jwks.json')) return json(keys.jwks)
      if (target.pathname.endsWith('/token')) {
        if (failure === 'pending') await waiting.promise
        if (['expired', 'replay', 'rate'].includes(failure)) return json({ code: 'flow_state_expired', msg: 'PRIVATE_PROVIDER_DETAIL' }, failure === 'rate' ? 429 : 422)
        return json({ ...signed, provider_token: 'PRIVATE_UPSTREAM_TOKEN', provider_refresh_token: 'PRIVATE_UPSTREAM_REFRESH' })
      }
      if (target.pathname.endsWith('/user')) return failure === 'wrong-user' ? json({ ...signed.user, id: otherSubject }) :
        failure === 'factors' ? json({ ...signed.user, factors: null }) : json(keys.users.get(init.headers.Authorization?.slice(7)) ?? signed.user)
      return json({}, 401)
    } }
  const client = getBrowserSupabaseClient(config), session = getSessionController(client), stop = session.subscribe(() => {})
  t.after(async () => { stop(); await client.auth.stopAutoRefresh(); dom.window.close() })
  for (let n = 0; n < 30 && session.getSnapshot().status === 'restoring'; n++) await tick()
  const social = createSocialAuth(config)
  const begin = () => social.start(provider)
  const callback = () => { dom.window.history.replaceState(null, '', '/?code=' + code); return social.confirm() }
  return { dom, browser, config, client, session, social, calls, logs, signed, redirects, begin, callback, waiting, keys }
}

for (const provider of ['google', 'discord', 'github']) {
  test(provider + ' uses SDK PKCE, exact root callback and no extra scopes or provider tokens', async t => {
    const f = await setup(t, { provider })
    assert.equal((await f.begin()).status, 'redirecting')
    const target = new URL(f.redirects[0])
    assert.equal(target.origin, projectUrl); assert.equal(target.pathname, '/auth/v1/authorize')
    assert.equal(target.searchParams.get('provider'), provider)
    assert.equal(target.searchParams.get('redirect_to'), origin + '/')
    assert.equal(target.searchParams.get('code_challenge_method'), 's256')
    assert.ok(target.searchParams.get('code_challenge')); assert.equal(target.searchParams.has('scopes'), false)
    const result = f.callback()
    assert.equal(f.dom.window.location.href, origin + '/'); assert.equal(result, f.social.confirm())
    assert.equal((await result).status, 'signed-in')
    assert.equal(f.session.getSnapshot().userId, subject)
    assert.equal(f.calls.filter(c => c.path.endsWith('/token')).length, 1)
    assert.equal(f.social.pending(), false)
    assert.doesNotMatch(JSON.stringify({ ...f.dom.window.localStorage }), /PRIVATE_UPSTREAM/)
    assert.doesNotMatch(JSON.stringify({ result: await result, logs: f.logs }), /PRIVATE_|offline@|12345678|access_token/)
    await f.session.logout(); assert.equal(f.session.getSnapshot().userId, null)
  })
}

for (const options of [{ enrolled: true }, { enrolled: true, aal: 'aal2' }, { failure: 'factors' }, { failure: 'wrong-user' }]) {
  test('fresh MFA inventory remains authoritative after OAuth: ' + JSON.stringify(options), async t => {
    const f = await setup(t, options); await f.begin()
    assert.equal((await f.callback()).status, options.failure ? 'unavailable' : options.aal === 'aal2' ? 'signed-in' : 'mfa-required')
  })
}

for (const method of ['recovery', 'magiclink', 'email_change', 'email/signup', 'password']) {
  test('signed ' + method + ' does not qualify as an OAuth callback', async t => {
    const f = await setup(t, { method }); await f.begin()
    assert.notEqual((await f.callback()).status, 'signed-in')
  })
}

for (const failure of ['expired', 'replay', 'network', 'rate']) {
  test('provider ' + failure + ' gives only a safe failure and cannot redeem twice', async t => {
    const f = await setup(t, { failure }); await f.begin()
    const result = await f.callback()
    assert.ok(['expired', 'unavailable', 'rate-limited'].includes(result.status))
    assert.equal(f.session.getSnapshot().userId, null)
    assert.equal(await f.social.confirm(), result)
    assert.doesNotMatch(JSON.stringify({ result, logs: f.logs }), /PRIVATE_|offline@/)
  })
}

test('missing, expired, substituted and malformed attempts cannot borrow a verifier', async t => {
  for (const change of ['missing', 'expired', 'malformed', 'slot']) {
    const f = await setup(t); await f.begin()
    const marker = JSON.parse(f.browser.sessionStorage.getItem('movelle.social-attempt'))
    if (change === 'missing') f.browser.sessionStorage.removeItem('movelle.social-attempt')
    else f.browser.sessionStorage.setItem('movelle.social-attempt', change === 'malformed' ? '{}' : JSON.stringify({ ...marker,
      ...(change === 'expired' ? { started: Date.now() - 300001 } : { flowId: 'nonexistent_slot' }) }))
    // Recreate the consumer as a real redirect/reload would.
    f.dom.window.history.replaceState(null, '', '/?code=' + code)
    assert.notEqual((await createSocialAuth(f.config).confirm()).status, 'signed-in')
    assert.equal(f.calls.filter(c => c.path.endsWith('/token')).length, 0)
  }
})

test('cancelled/unsafe callbacks scrub descriptions and never contact the token endpoint', async t => {
  for (const query of ['?error=access_denied&error_description=PRIVATE_DETAIL', '?code=' + code + '&next=https://evil.test', '#access_token=PRIVATE_DETAIL']) {
    const f = await setup(t); await f.begin(); f.dom.window.history.replaceState(null, '', '/' + query)
    assert.equal((await f.social.confirm()).status, 'invalid')
    assert.equal(f.dom.window.location.href, origin + '/')
    assert.equal(f.calls.length, 0)
  }
})

test('duplicate initiation and account switching cannot overwrite another identity', async t => {
  const f = await setup(t); const first = f.begin()
  assert.equal((await f.begin()).status, 'busy'); await first
  assert.equal((await f.begin()).status, 'busy')
  await f.client.auth.setSession(await f.keys.sign({ sub: otherSubject }, 'oauth'))
  assert.equal((await f.callback()).status, 'unavailable')
  assert.equal(f.session.getSnapshot().userId, otherSubject)
  assert.equal(f.calls.filter(c => c.path.endsWith('/token')).length, 0)
})

test('logout fences a late OAuth credential before persistence', async t => {
  const f = await setup(t, { failure: 'pending' }); await f.begin()
  const operation = f.callback(); await tick(); await f.session.logout()
  f.waiting.resolve(); assert.notEqual((await operation).status, 'signed-in'); await tick()
  assert.equal((await f.client.auth.getSession()).data.session, null)
})

test('provider defaults are disabled and malformed allowlists fail closed', () => {
  assert.deepEqual(approvedSocialProviders(), [])
  for (const value of [null, 'google', ['google', 'google'], ['azure'], [true]]) assert.throws(() => approvedSocialProviders(value))
})

for (const options of [{ corrupt: true }, { claims: { iss: 'https://wrong.test' } }, { claims: { aud: 'anon' } },
  { claims: { exp: 1 } }, { claims: { sub: 'invalid' } }]) {
  test('OAuth UI does not report success for invalid signed evidence: ' + JSON.stringify(options), async t => {
    const f = await setup(t, options); await f.begin()
    assert.notEqual((await f.callback()).status, 'signed-in')
  })
}
