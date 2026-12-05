# Public browser policy rollout

The Vercel catch-all header rule covers `/`, `/privacy` and first-party assets.
Keep the existing HSTS setting. `nosniff` applies globally, with explicit JavaScript
and CSS MIME types. Vercel serves image, font and video files by extension.

## Framing

Enforce `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`. Same-origin
embedding is used by the studio/CMS preview; no external embedding integration
was identified in the repository. Confirm any intended external integrations
with the studio before changing this allowlist.

## Source inventory and report-only policy

- Scripts: first-party files. Inline event handlers remain and deliberately
  generate report-only violations; they are not blocked in this rollout.
- Styles: first-party CSS, inline styles and Google Fonts CSS.
- Fonts: Google Fonts static assets, local files and embedded data fonts.
- Images: local/data/blob assets, cdn.wdgtsrc.com, flagcdn.com, i.ytimg.com,
  images.unsplash.com and img.freepik.com.
- Media: local video, blob URLs and cdn.wdgtsrc.com.
- Frames: YouTube and YouTube privacy-enhanced embeds.
- Connections: same-origin APIs and the configured public Supabase project.
- Optional analytics are disabled. Inventory their actual endpoint requirements
  before enabling them; their domains are not pre-authorized by this policy.

The full source policy is `Content-Security-Policy-Report-Only`, separate from
the limited enforced object/base/framing policy. Violations are visible in browser
developer tools. No central reporting collector is configured or claimed.

## Before enforcing script restrictions

1. Replace generated inline handlers with delegated event listeners; migrate the
   inline stylesheet onload handler too. Preserve keyboard/focus behavior.
2. Review report-only violations on staging using all public routes, fonts,
   videos, enquiry and booking flows. Confirm the Supabase hostname matches staging.
3. Configure a reviewed reporting destination if central collection is required.
4. Promote the tested source directives to enforcement only after approved flows
   pass. Recheck cross-origin framing rejection and same-origin studio previews.

## Deployment acceptance

Run `node scripts/security-headers-test.mjs https://YOUR-STAGING-HOST` to inspect
the real responses for both HTML pages and eight scripts. The no-argument form
checks configuration only. A configuration pass is not deployment verification.
