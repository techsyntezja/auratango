# Release verification boundaries

## Evidence supplied by the public-site review

Normal public loads, HTTP response inspection, and read-only inspection of shipped
JavaScript established the reported findings. No live enquiry, sign-in code,
payment or private record was used in that review.

- HTTP homepage: 308 redirect to HTTPS; HTTPS homepage: 200.
- Homepage and privacy HSTS observed: `max-age=63072000; includeSubDomains; preload`.
  This does not establish browser preload-list membership.
- Published HTML lacked CSP, framing protection and nosniff; sampled scripts
  had JavaScript MIME types but lacked nosniff. Local header changes are not proof
  that a deployed response has changed.
- Wildcard CORS on public static files does not establish private API exposure.
- The prior contact handler persisted personal enquiry fields after server success.
  The local implementation now removes that copy and migrates legacy storage.

## Required staging sign-off

Use synthetic member, teacher and administrator accounts. Verify server-enforced
role boundaries, ownership, database policies, mutation authorization, OTP expiry
and throttling, session expiry and logout. Review server source, dependencies,
access logs and retention configuration. Public UI and unit-test passes cannot
substitute for these checks.

Use the payment provider's test environment to verify callback authenticity,
server-calculated amounts, duplicate processing and refunds. No payment-security
approval is implied by the public checkout preview.

Verify deployed headers on `/`, `/privacy` and first-party assets, then approved
video, fonts, enquiry and booking flows against the CSP rollout plan in
`SECURITY-HEADERS.md`. Confirm intended same-origin and external embedding rules.

Submit one synthetic enquiry, confirm one CRM record, reopen the browser and
inspect persistent storage for absent contact fields/messages. Repeat an upgrade
from the published release while preserving language and reading preferences.

## Device and accessibility limits

Current browser layout checks use Chromium viewport emulation. Native Safari/iOS,
Firefox, Android hardware, actual screen-reader speech, native 200% zoom and field
Core Web Vitals require separate verification. Local HTML compression figures are
not deployed transfer or throttled-phone performance measurements. Booking code
splitting and cold-load LCP/main-thread measurements remain outstanding.
