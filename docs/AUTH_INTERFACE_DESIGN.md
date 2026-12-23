# Cinematic account interface — review candidate

Account surfaces use charcoal `#101113`, graphite `#1a1b1e`, warm off-white
`#ece8df`, secondary text `#bcb9b1` and restrained brass `#bca374`. Scoped CSS
tokens respect all existing theme choices without changing movie-page palettes.
Local Cormorant Garamond labels/headings accompany Manrope body text. Static
fictional film studies and the clapperboard mark are original Movelle artwork;
no movie posters, external image requests or new dependencies are included.

The layout draws on entertainment sites' image-led hierarchy, not their assets:
[Letterboxd](https://letterboxd.com/), [Netflix](https://www.netflix.com/).
[WCAG contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
guides text (4.5:1) and control/focus (3:1) checks. Automated contrast/keyboard
coverage and reviewed screenshots are evidence, not a full accessibility certification.
Manual assistive-technology testing remains useful before release.

## Password display metadata

The owner confirmed the existing hosted policy on 2026-12-22: minimum six
characters, no required character categories. `SIGNUP_PASSWORD_POLICY` displays
exactly that requirement. No hosted settings were changed, and no additional
complexity rule is imposed. Keep this display metadata synchronized with any
future approved Supabase policy changes. Supabase remains authoritative;
local feedback does not establish password acceptance or account access.

Checks count Unicode code points and exact character-set membership per
[GoTrue v2.199.0](https://github.com/supabase/auth/blob/v2.199.0/internal/api/password.go).
Only booleans are stored in React; values stay in uncontrolled inputs, are cleared
before provider requests, and are never transmitted for local feedback. Matching
requires nonempty confirmation; submission rechecks equality independently.
Labels, icons and text communicate status without relying on color alone.

OAuth/session/email-code/TOTP/AAL2 and backend authorization are unchanged.
No providers, templates, aliases, hosted accounts or deployments were modified.
Review and separate deployment approval precede resuming Milestone8d acceptance.
Provider mark sources/terms are retained in [asset notices](../frontend/public/providers/NOTICE.md).
