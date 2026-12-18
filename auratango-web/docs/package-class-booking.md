# Package class booking

Customers use My purchases → Book a class, select one or several dates, then confirm. The first class selected during checkout is already booked after payment. Verified email sign-in also lets guest buyers manage purchases made with that email.

Rules:
- One reserved date uses one package class; a couple reserves two places.
- All selected dates must be available and within the purchased validity. A failed batch reserves nothing.
- A cancellation at least 24 hours before the class returns one class. Later cancellation releases places but keeps the class spent. Expiry stays unchanged.
- Attendance never deducts a reserved package class twice. Studio cancellation of a future class returns its package reservations.
- Existing trial/private memberships remain under their current staff workflow.

Deploy in this order:
1. Check existing linked website packages for active, uncharged bookings exceeding their remaining balance. The migration stops with a reconciliation error instead of making balances negative.
2. Apply `supabase/member-package-bookings.sql` after the existing automatic-confirmation and member-contact-details migrations. Apply it once through migration tracking. It reconciles existing package bookings, installs the authenticated RPC actions, and leaves legacy implementations inaccessible to direct API callers.
3. Deploy the API and static assets together. `api/member.mjs` needs the existing Supabase server secret and Resend configuration for immediate sending. All booking emails use the existing durable outbox; failed/remaining messages can be retried in Backstage → Email templates. Each request attempts up to 30 confirmations and spaces claims to respect sending limits.
4. Verify a sandbox purchase, first-class balance, bulk booking, capacity rejection and early cancellation on the deployed site. Do not send test emails to real customers.

Local verification:
- `node scripts/member-booking-api-test.mjs`
- `node scripts/member-auth-test.mjs`
- `node scripts/automatic-confirmation-test.mjs`
- Install the test-only PostgreSQL engine with `npm install --no-save @electric-sql/pglite`, then run `node scripts/member-booking-sql-test.mjs`. No live database is used.

SQL tests exercise the real migration, capacity guards, email-outbox trigger and automatic paid-checkout function in an isolated PostgreSQL engine. Browser verification covered a two-date booking, an early cancellation refund, all 22 remaining classes in one batch, exhausted balance, and the picker at 320px and 390px widths. No live payment or real email delivery was performed for these changes.

## Booking calendar
The account booking picker uses an availability calendar with studio/time filters, month navigation and highlighted bookable days. The same calendar supports Change date for existing package bookings. Apply `supabase/member-booking-calendar.sql` after the package-booking migration, before deploying the new API/assets. Rescheduling requires at least 24 hours before the original class and keeps the same package validity. Cancellation and rebooking run in one transaction; failure preserves the original booking and balance. Operation IDs prevent retries from moving or charging a class twice. Reschedule confirmations use the existing email queue.

Additional checks: `node scripts/member-booking-calendar-test.mjs`. The PostgreSQL and API booking tests also cover rescheduling, failed moves, foreign-booking rejection and moving a class when the unbooked balance is zero.
