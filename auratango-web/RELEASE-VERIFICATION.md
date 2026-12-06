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

## Staff control evidence matrix

Public code shows requests and navigation behavior, not the permissions actually
enforced by the deployed service. Local mocked tests do not close the items below.

| Control | Observed evidence | Deployment verification required |
| --- | --- | --- |
| Staff authentication | Separate email/password entry; same-origin session requests. Explicit POST fallback is implemented locally. | Staff MFA policy, password reset, throttling and generic login errors with sanctioned synthetic accounts. |
| Roles and ownership | Administrator/teacher UI distinctions and restricted teacher navigation. | Authorization for every action, teacher assignment scope, member record ownership and server-side role revocation. |
| Sessions and CSRF | Live signed-out staff HTML uses no-store; client requests use same-origin credentials. Source sets HttpOnly cookies. Local tests cover request checks and cleanup. | Actual issued cookie flags, session rotation, idle/absolute expiry, logout invalidation and cross-site request rejection. |
| Database and queries | Public configuration uses a publishable Supabase key; helpers call published services. | Deployed RLS and storage policies, SQL parameter binding and function grants. A publishable key alone is not evidence of private-data exposure. |
| Media/uploads | Editor restricts image types and has a 10 MiB client cap; image/music upload destinations are server-signed. | Server-side inspection and caps, safe media serving, authorization scope and signature expiry. Client checks do not establish server enforcement. |
| Editorial rendering | Plain edits use text assignments; editor messages check origin/source; email previews use a sandboxed iframe. | Every HTML rendering boundary, editor permissions, publishing audit trail and permitted media destinations. |
| Payments/credits | Checkout requires a service result and adopts its total; payment is labelled a preview. | Authoritative pricing, payment-provider callback validation, confirmation, duplicate handling, refunds and credit-grant permissions in the actual test payment environment. |

For each staging check, retain the environment/build, synthetic role, action,
expected and actual outcome, sanitized evidence and reviewer. Do not retain real
passwords, sign-in codes, access tokens or customer records in review artifacts.

## Before security sign-off: ordered release gates

1. **Protect staff sign-in — admin frontend and Vercel owner.** Ship the explicit
   POST fallback and verify normal and JavaScript-disabled submission with
   disposable credentials. Verify credential redaction across application,
   platform, proxy, monitoring and upstream-service logs. Do not claim redaction
   from an absence of application logging alone. The POST fallback is implemented; deployed fallback verification and
   credential-redaction configuration remain pending.
2. **Verify authorization — backend and database owner.** Use separate synthetic
   administrator, teacher and member accounts with independently owned records.
   Exercise allowed and forbidden reads/mutations directly against the service,
   including teacher assignment limits and prompt role/session revocation.
3. **Reconcile data handling — CRM, checkout and content owners.** Ship and review
   the enquiry disclosures and browser-data migration. Verify CRM/email outcomes,
   successful and failed logout, upgraded profiles, browser restart, retention and
   deletion on shared devices. Disclosure, avatar and cleanup changes are implemented; verify the deployed
   release before assuming the live privacy notice reflects them.
4. **Verify remaining controls — release owner.** Review server upload inspection
   and limits, signed-upload scope/expiry, audit logs, dependency versions,
   database access policies and payment-provider confirmation in staging. Collect
   dated evidence against the exact server and frontend release being approved.

Sign-off requires named reviewers and evidence for these gates. Successful public
page loads, visible role navigation, report-only CSP or mocked API tests do not
constitute approval of the authenticated deployment.
