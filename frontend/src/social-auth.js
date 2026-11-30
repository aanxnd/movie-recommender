// Supported SDK PKCE only. This authenticates a session, never a Movelle resource.
import { getBrowserSupabaseClient, runCredentialRequest, captureCredentialFence } from './supabase-client.js'
import { getSessionController } from './auth-session.js'
import { consumePkceCallback, callbackResult } from './pkce-callback.js'
import { prepareAccountCallback } from './staging-callback.js'
import { passwordEvidence } from './password-evidence.js'
import { observeMfa } from './mfa-evidence.js'

const key = 'movelle.social-attempt', busy = new WeakSet()
const providers = ['google', 'discord', 'github']
const flowIdPattern = /^[a-zA-Z0-9_-]{8,64}$/ // Pinned auth-js validatePKCEFlowId.
const result = status => Object.freeze({ status })

export function approvedSocialProviders(value = []) {
  if (!Array.isArray(value) || value.length > 3 || new Set(value).size !== value.length ||
      value.some(p => !providers.includes(p))) throw new Error('Social authentication configuration unavailable')
  return Object.freeze([...value])
}

export function createSocialAuth(config) {
  const enabled = approvedSocialProviders(config.oauthProviders), browser = config.browser ?? globalThis.window
  let completion
  const pending = () => { if (!enabled.length) return false
    try { return browser.sessionStorage.getItem(key) !== null } catch { return true } }
  return Object.freeze({ providers: enabled, pending,
    async start(provider) {
      let client, acquired = false
      try {
        if (!enabled.includes(provider)) return result('unavailable')
        client = getBrowserSupabaseClient(config)
        const session = getSessionController(client)
        if (busy.has(client) || session.getSnapshot().status !== 'unauthenticated' || pending()) return result('busy')
        busy.add(client); acquired = true
        const assertCurrent = captureCredentialFence(client)
        const { data, error } = await runCredentialRequest(client, () => client.auth.signInWithOAuth({ provider,
          options: { redirectTo: config.appOrigin + '/', skipBrowserRedirect: true } }))
        assertCurrent()
        if (error || !flowIdPattern.test(data?.flowId ?? '')) return result('unavailable')
        const target = new URL(data.url)
        if (target.origin !== config.projectUrl || target.pathname !== '/auth/v1/authorize' || target.hash ||
            target.username || target.password || data.provider !== provider ||
            target.searchParams.get('provider') !== provider || target.searchParams.get('redirect_to') !== config.appOrigin + '/' ||
            target.searchParams.get('code_challenge_method') !== 's256') return result('unavailable')
        // Nonsecret routing metadata only; PKCE secrets and state remain SDK/provider-owned.
        browser.sessionStorage.setItem(key, JSON.stringify({ provider, flowId: data.flowId, started: Date.now() }))
        browser.location.assign(target.href)
        return result('redirecting')
      } catch { try { browser.sessionStorage.removeItem(key) } catch { /* Fixed error below. */ }
        return result('unavailable') }
      finally { if (acquired) busy.delete(client) }
    },
    confirm() {
      if (completion) return completion
      let attempt
      try { attempt = JSON.parse(browser.sessionStorage.getItem(key)); browser.sessionStorage.removeItem(key) } catch { /* Reject below. */ }
      completion = consumePkceCallback(config, 'social', async (client, data) => {
        if (data.redirectType !== null || !data.session || data.user?.id !== data.session.user?.id) return callbackResult('invalid')
        const session = getSessionController(client)
        try {
          return await session.withAccess(async lease => {
            const proof = await passwordEvidence(client, config, lease, 'oauth', data.session.access_token)
            const observation = await observeMfa(client, config, lease)
            proof.assertCurrent()
            return callbackResult(observation.status === 'challenge-required' ? 'mfa-required' :
              ['verified', 'pending', 'not-enrolled'].includes(observation.status) ? 'signed-in' : 'unavailable')
          })
        } catch { return callbackResult('unavailable') }
      }, async client => {
        if (!attempt || !enabled.includes(attempt.provider) || !flowIdPattern.test(attempt.flowId) ||
            !Number.isSafeInteger(attempt.started) || attempt.started > Date.now() || Date.now() - attempt.started > 300000)
          throw new Error('Social callback unavailable')
        const release = await prepareAccountCallback(client)
        if (getSessionController(client).getSnapshot().status !== 'unauthenticated') {
          release(); throw new Error('Social callback unavailable')
        }
        return release
      }, { flowId: attempt?.flowId }).then(value => Object.freeze({ ...value, flow: 'social' }))
      return completion
    },
  })
}
