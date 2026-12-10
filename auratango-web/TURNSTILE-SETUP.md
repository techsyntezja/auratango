# Turnstile activation

The integration is disabled until `TURNSTILE_ENABLED=true`. Setting that flag without the required keys fails closed; do not enable it before the configuration below is ready.

1. In Cloudflare → Turnstile → Add widget, use name **AuraTango**, region **Rest of World**, hostname **auratango.vercel.app**, and **Managed** mode. Leave pre-clearance off. Add the final custom domain separately when it is used. Never use production keys for arbitrary preview hostnames.
2. In Vercel project settings → Environment Variables, add `TURNSTILE_SITE_KEY` and sensitive `TURNSTILE_SECRET_KEY`. Set `TURNSTILE_ALLOWED_HOSTNAMES=auratango.vercel.app` (comma-separated if there are approved custom domains).
3. Configure the server-only Supabase secret API key as sensitive `SUPABASE_SECRET_KEY`. This key must never be added to config.js, build output or a public environment variable. `/api/request` uses it to access intake RPCs after CAPTCHA verification. Do not substitute a user's access token.
4. Deploy the integration with the server-only key configured while `TURNSTILE_ENABLED` remains unset/false. Coordinate the following database permission update with this deployment: the existing request-delivery schema does not yet grant the service role access.
5. Apply `supabase/turnstile-intake-lockdown.sql` to the same database. This grants the service role access to the private request-delivery schema and removes anonymous/authenticated access to direct intake RPCs. Confirm a synthetic enquiry reaches the CRM through `/api/request`, and anonymous direct RPC calls are rejected. This step prevents bypassing CAPTCHA by calling Supabase directly.
6. Set `TURNSTILE_ENABLED=true` and redeploy. Verify contact (event/cooperation), trial, package, private lesson, OTP send/resend/verify, profile changes, staff login and staff saves. Confirm a missing/expired token fails before an email or database write. Navigation, filters, reads, previews and logout intentionally do not require CAPTCHA.
7. Test narrow phones, keyboard cancellation, slow/unavailable Cloudflare, retry after expiration, and the native POST login fallback (which must reject without verification rather than send credentials through a URL).

The browser receives only the site key from `/api/captcha`. Tokens are created at submission time, not retained in storage, and checked by the server for action and hostname. Cloudflare script and frame hosts are included in the report-only CSP.

Run `node scripts/turnstile-test.mjs`, `node scripts/turnstile-client-test.mjs`, `node scripts/member-auth-test.mjs`, `node scripts/crm-api-test.mjs` and `node scripts/request-email-test.mjs` from auratango-web before release. Tests use synthetic inputs; they do not send real sign-in codes or enquiries.

Rollback: first restore the exact pre-change intake function grants, then disable `TURNSTILE_ENABLED` and redeploy. Disabling the flag alone does not restore direct database access. The website request API can continue to use its server-only key.
