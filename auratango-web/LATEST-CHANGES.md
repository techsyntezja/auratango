# Website and dashboard integration — 28 November 2026

The local website now saves trial, package and private checkout previews to the school database. The dashboard has a **Website purchases** section and a pending-review count on Today. Contact and invitation forms continue to create Leads.

Checkout records begin as **Pending review**. No payment provider is configured and the website never marks a real payment as received. Staff must independently verify payment before confirming a purchase. Confirmation creates or reuses the student, adds a membership, optionally adds a class roster entry, and atomically consumes any discount. Retrying confirmation does not duplicate records. Couple bookings occupy two places.

Private lessons cost 200 PLN before discounts. Private-only and group/private discount scopes are supported by the hosted database. Used codes remain visible and cannot be reused by re-enabling them. Codes are revalidated when staff confirms payment, so an expired or already-used code cannot silently receive a second redemption.

Verified customers can read their own purchases, requests, memberships and bookings across devices. Profile photos are resized to JPEG and stored in the authenticated account. Customer APIs cannot access staff actions or other customers' records. A customer-supplied email does not determine access; the database uses the verified Auth identity.

Classes explicitly marked **Publish on website** in Schedule appear under Upcoming school classes on the public timetable. Unpublished/cancelled classes and contact information stay private. The existing weekly timetable remains a general guide, separate from dated published classes.

The release also adds a branded connection/loading indicator and wine-colored package ribbons: Most chosen for Ladies’ Solo 6 months and Recommended for partner-dance 3 months.

## Delivery state

The backward-compatible database migrations have been applied to the existing Supabase project. This release includes the website/API/dashboard changes for GitHub deployment. Source migration: `supabase/website-crm-integration.sql` (run once on a fresh matching schema; do not rerun on the already-migrated project).

Real email-code delivery still requires the school's SMTP sender and code email templates; see `MEMBER-SIGNIN.md`. A real payment provider/webhook is still required for automatic online payment confirmation. The current explicit staff review avoids treating previews as payments.

## Validation

21 local regression scripts plus JavaScript/inline-script syntax checks passed. Live database tests checked authoritative prices, trial lead reuse, idempotent confirmation, capacity/two-seat bookings, trial validity, single-use discounts, profile ownership and restricted customer/anonymous access. Live test records were rolled back.

A browser test completed a local private checkout, found the pending record on the dashboard, confirmed the sample through staff review, then signed in as the sample customer and verified the synchronized purchase. No payment or email was sent.

## Local preview

Run `node scripts/shared-login-preview.mjs` and open http://127.0.0.1:4189/. Staff fixture: staff@example.invalid / demo-only. Customer test code: 123456. The preview uses isolated data saved in `tmp/`; it does not use the production payment or email systems. Do not deploy fixture endpoints or commit `tmp/`.
