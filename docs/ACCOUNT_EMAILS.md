# Milestone 8d: branded account-email candidates

Review-only repository artifacts. No template was applied, provider setting
changed, email sent or live deployment performed. `subjects.json` records exact
subjects. Templates match the existing six-digit signup email, use one heading,
readable inline styles and no remote assets, tracking, user metadata or scripts.

| Supabase template | Candidate | Required variable | Current application path |
|---|---|---|---|
| Confirm signup | `confirmation.html` (unchanged) | `.Token` | Explicit six-digit email verification. |
| Reset password | `recovery.html` | `.ConfirmationURL` | Existing SDK recovery request, same-browser PKCE callback, signed recovery AMR, guarded password update. |
| Change email address | `email-change.html` | `.ConfirmationURL` | Existing fresh-password/AAL2 request, secure native confirmation, fresh current-email read. |
| Reauthentication | `reauthentication.html` | `.Token` | Prepared only; native `reauthenticate()`/nonce entry is not exposed. Existing sensitive actions use fresh password proof, plus AAL2 when enrolled. |

Magic Link and Invite User are not exposed by Movelle. No customizations or
activation are proposed. Do not replace reset/change URLs with signup codes or
feed reauthentication nonces to `verifyOtp(type: email)`. A nonce belongs to the
supported password-update flow; it never establishes OAuth, fresh password or AAL2.

## Scanner review and release decision

Signup/reauthentication code-only bodies contain no consumable URL; GET scanners
cannot submit those codes. Recovery and secure email change currently require
their existing supported links. **The two link templates remain vulnerable to
prefetch consumption and are not approved for hosted rollout by this PR.**
PKCE prevents a scanner without the verifier from completing an application
session, but does not guarantee that Supabase's initial verification link remains
unconsumed or that an email change waits for a human. Branding cannot fix this.

Supported `verifyOtp(type: recovery)`/`verifyOtp(type: email_change)` and `.Token`
are candidates for a separately reviewed code-entry transition. They are not
interchangeable with signup verification. Establish actual signed AMR/session
semantics and both secure-change inbox/token bindings before replacing these
working flows. An alternative is Supabase's documented explicit intermediary
page pattern; it also requires frontend work and exact origin review. Do not add
an untested tokenHash URL or automatic-redemption page just to relabel this safe.
No new ledger, privileged key, email-only MFA bypass or Auth DB is needed.

## Preserved security and evidence

Existing password-recovery, email-change, sensitive-password and MFA tests remain
mandatory. Signed recovery does not remove factors, satisfy AAL2, prove immediate
revocation or authorize backend resources. Current-address evidence is read from
the provider; one secure-change link never locally promotes a pending address.
Subject/session/credential-generation fences, generic failures, fixed redirects,
URL scrubbing and one-use continuations remain unchanged. OAuth-only accounts
must establish a password through supported recovery before current-password
sensitive operations become usable. Deletion/removal operational gates remain.

Offline template checks verify syntax, exact variables, branding and absence of
tracking; existing mocked/signed callback tests do not prove hosted mail handling.
Gmail/Waterloo signup delivery and owner code submission passed before8d; OTP replay
before expiry and unused-code expiry remain outstanding. They do not establish
recovery/change-mail delivery, scanner resistance or this milestone's acceptance.

## One owner approval batch before any hosted changes

1. Review/merge the dependent PRs only after all required checks pass.
2. Complete the [three provider-console registrations](SOCIAL_AUTH.md), approve
   exact consent/scopes, and enter secrets privately in Supabase only. Keep
   automatic linking within the approved provider contract; no manual link/unlink.
3. Review native `oauth_providers`, exact existing preview redirect and protected
   rollout. Do not alter the public production domain or restart Azure.
4. Choose and approve the recovery/email-change scanner mitigation implementation
   before applying those templates. Do not enable a reauthentication nonce UI or
   provider requirement that the current application cannot complete.
5. Authorize a new bounded hosted campaign: three providers, existing/new users,
   MFA/ownership, session switching, both secure-change confirmation orders,
   password recovery/update, retries/expiry/replay, scanning and delivery. Existing
   mail/factor budgets are exhausted; no test mutations are authorized by this PR.

Sources: [templates/variables](https://supabase.com/docs/guides/auth/auth-email-templates),
[prefetch risks](https://supabase.com/docs/guides/auth/passwords#email-prefetching),
[verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp),
[reauthenticate](https://supabase.com/docs/reference/javascript/auth-reauthenticate),
[updateUser](https://supabase.com/docs/reference/javascript/auth-updateuser).
Milestone8d remains incomplete pending the above approved hosted acceptance;
do not begin8e or claim production readiness/NIST compliance from fixture passes.
