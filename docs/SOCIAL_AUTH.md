# Milestone 8d: social authentication (review candidate)

Google, Discord and GitHub use the existing SDK2.119.0 PKCE client and session
controller. Providers default to disabled; only a reviewed build allowlist can
enable the buttons. No hosted settings, accounts or deployments change here.

The reviewed native targets file may include `oauth_providers: ["google",
"discord", "github"]`. Omission disables all providers; null, unknown/duplicate
entries and nonarrays reject the build. Only this compiled allowlist reaches the
native runtime, never a URL/browser-storage assertion. Do not add it to the live
targets or deploy until the corresponding console setup and rollout are approved.
The default public build and current protected preview are unchanged by these PRs.
Offline visual entries: `/browser/account-demo.html?screen=social-login` and
`?screen=social-signup`; these mock failures without contacting any provider.

## Identity decision approved November30,2026

The owner accepts Supabase's automatic linking under its documented verified-email
safeguards. Movelle never merges application users by email, name or provider ID:
only the cryptographically verified Supabase subject selects a numeric identity.
First-time subjects use existing authorized explicit provisioning; returning
subjects preserve their profile/ratings/groups. Provider metadata is not ownership
or confirmation evidence. Manual linkIdentity/unlinkIdentity are not exposed;
they require separate security review, explicit authorization and MFA acceptance.

## Session and callback boundary

`social-auth.js` calls supported signInWithOAuth with skipBrowserRedirect, then
navigates only to the pinned project's authorize endpoint. No extra scopes,
offline-access request, Google API access, popup or custom provider token exchange.
Supabase owns upstream state validation. SDK-owned S256 verifier storage and its
explicit flowId exchange bind the return to the correct attempt, including tabs.
The per-tab record holds only provider, flow ID and start time, never credentials;
it is scheduling metadata, not authentication evidence. Five-minute local bounds,
once-only redemption and synchronous URL scrubbing apply. Missing/expired/corrupt
records, absent verifier slots and callbacks with extra parameters/fragments deny.
Cancellation/failure uses fixed messages; automatic retries are forbidden.

The SDK's null redirectType is NOT OAuth proof. A locally verified ES256 token
must contain OAuth AMR and match the active session UUID/subject; fresh user/factor
evidence is required before reporting success. OAuth AAL1 with enrolled TOTP reports
mfa-required. Backend current-email, verified-factor AAL2, lifecycle, ownership and
group checks remain authoritative even when a valid SDK session has been stored.
Cross-flow callback rejection does not revoke an otherwise valid provider token.
Upstream provider API tokens are removed before SDK persistence. Standard SDK
Supabase session storage/refresh/logout and bounded post-logout JWT validity remain.

## Owner setup, only after separate approval

All three provider consoles must use this exact authorized callback:
`https://jsbulnrcxtvslvvxjizq.supabase.co/auth/v1/callback`.
Google: Web application OAuth client, consent branding/audience/test users,
openid/email/profile only. Discord: OAuth2 application, identify/email only.
GitHub: OAuth App (device flow off), basic profile/user:email only; no repo access.
These are provider defaults: review actual consent screens before acceptance.
Store client IDs/secrets only in the matching Supabase provider configuration,
never Vite/Vercel browser variables, repository files or logs.

The Supabase application redirects remain exact root URLs: development
`http://127.0.0.1:5173/` and the existing separately approved protected preview
root. No wildcard, arbitrary next/redirectTo, new callback path or public-domain
promotion is needed. Never use the provider-console callback as the app redirect.
Keep Confirm Email, secure email change, SMTP, recovery and TOTP settings intact.

## Acceptance still required

Offline fixtures model signed claims, user snapshots and failures; they cannot
prove the real providers' verified-email safeguards or consent/scopes. Approve a
new bounded campaign before real signup/mail/factor writes. For each provider:
first-time provisioning; returning same UUID/data; verified same-email linking;
unverified-provider rejection; distinct UUID isolation; cancellation/denial,
expired/replayed/incorrect-state callback, refresh/logout/account switch,
desktop/mobile and enrolled AAL1 denial then AAL2 success. OAuth-only accounts
cannot use current-password-sensitive actions until they establish a password
through supported recovery; never substitute email/OAuth for fresh password proof.
Protected preview/public aliases and existing live services remain unchanged.

Evidence: [linking](https://supabase.com/docs/guides/auth/auth-identity-linking),
[PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow),
[claims](https://supabase.com/docs/guides/auth/jwt-fields), pinned
`frontend/node_modules/@supabase/auth-js/src/GoTrueClient.ts` and `lib/helpers.ts`.
Milestone8d is incomplete until separately approved hosted acceptance passes.
