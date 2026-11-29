# Customer sign-in and account records

The account icon opens email-code sign-in. Verifying the code confirms email ownership and opens the member area. Member and staff sessions use separate HttpOnly cookies. The member API exposes only the verified customer's own records and profile photo through the restricted `member_portal` function; it cannot perform staff CRM actions.

The hosted database migration is in `supabase/website-crm-integration.sql`. Purchases, requests, memberships, bookings and resized profile photos now have server storage. This release includes the website/API changes; the public site uses these connections after deployment.

## Local preview

Run `node scripts/shared-login-preview.mjs`, then visit http://127.0.0.1:4189/#/login. Use an example email and the labelled test code **123456**. This server simulates Auth and sends no email. Restarting clears test sessions; fixture CRM records persist in `tmp/preview-crm.json`. The deployed API never accepts the fixture code.

## Before enabling real email delivery

1. Configure Supabase Email Auth and a production SMTP sender.
2. Include `{{ .Token }}` in both **Confirm signup** and **Magic Link** email templates so first-time and returning users receive a code.
3. Set a short OTP expiry (for example 10 minutes) and retain provider request/verification rate limits. The UI waits 60 seconds between resend attempts.
4. Deploy `api/member.mjs` alongside the website with existing `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. No service-role key is needed.
5. Verify actual delivery, wrong/expired/reused codes, session refresh, sign-out, cross-device history and isolation using dedicated test addresses.

On 29 November 2026, Supabase custom SMTP was enabled with Resend (smtp.resend.com:465), sender AuraTango <info@auratango.com>. Confirm signup and Magic Link templates now include {{ .Token }} for numeric email codes. The live send_code endpoint returned HTTP 200 / sent:true in a delivery test; inbox receipt and completing verification still require customer confirmation. SMTP credentials are stored in Supabase, never in the website source. Payment screens remain previews; only an administrator who separately verifies payment can create a confirmed pass from a website checkout.

Reference: https://supabase.com/docs/guides/auth/auth-email-passwordless
