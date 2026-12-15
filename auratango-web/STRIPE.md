# Stripe booking checkout — sandbox only

Paid booking entry points (trials, packages, private lessons) share `/api/stripe-checkout`. Hosted Checkout collects payment details; AuraTango never receives card data. The server calculates prices from persisted CRM orders, and rejects live API keys. Adaptive pricing is disabled so checkout stays in PLN.

## Deployment

1. Apply `supabase/stripe-booking-checkout.sql` after `stripe-sandbox-webhook.sql`. The migration preserves existing orders and their venue-payment instructions.
2. Set server-only `STRIPE_SECRET_KEY` to the AuraTango sandbox `sk_test_` key. Existing `STRIPE_WEBHOOK_SECRET`, `STRIPE_ACCOUNT_ID`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, Resend and Turnstile configuration remain required. Never expose secret keys through the generated public config.
3. Subscribe the sandbox endpoint `/api/stripe-webhook` to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, and `checkout.session.expired`.
4. Deploy the server and static files together. `.env.stripe` is ignored by Git and is not automatically imported by Vercel.

## State and confirmation

Only a server-verified Stripe session with the matching session ID, order ID, amount, currency and sandbox flag can set `payment_status=paid`. The redirect itself never confirms payment. Webhook retries are idempotent; the return page also reconciles payment if delivery is delayed. Failed signature or storage verification is retryable and never grants a booking.

Payment is separate from staff confirmation of class availability. Staff cannot manually confirm an unpaid Stripe order. Paid orders queue one existing branded payment email with the selected details, labelled as a test payment. Older venue-payment orders retain their original instructions. Enquiries without an approved price remain requests rather than invented charges.

Discounts are reserved per checkout and consumed only after verified payment. Failed session creation releases an unattached draft; expired sessions and asynchronous failures release their reservations. An expired checkout must be restarted as a new order. Refunds and live-payment activation are separate workflows; this release does not automatically revoke memberships on refunds.

## Verification

Run from `auratango-web`:

- `node scripts/check.mjs`
- `node scripts/stripe-checkout-test.mjs`
- `node scripts/stripe-client-test.mjs`
- `node scripts/stripe-webhook-test.mjs`
- `node scripts/email-details-test.mjs`

Run `supabase/tests/stripe-booking-checkout.sql` on the migrated database. It rolls back all synthetic records. Sandbox API session creation and the mobile package review were also checked. Complete hosted payment, declined-card, asynchronous-method and staff-confirmation acceptance tests after deployment, using synthetic customers only.
