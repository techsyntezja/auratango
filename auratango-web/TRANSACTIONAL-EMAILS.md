# Payment and booking emails

Backstage → Email templates manages payment and booking confirmation copy in English, Polish, Russian and Ukrainian. Subjects, headings, messages, button labels, footers and automatic sending switches are editable. The wine/cream layout and original logo are shared across all templates. Copy is plain text with approved placeholders; HTML is escaped. Previews use sample data and never send email.

## Sending

### Request acknowledgments

Apply `supabase/request-receipts.sql` after the transactional-email schema. The main website's trial/class, contact/invitation and checkout request forms now POST to `/api/request`. This saves the validated request before sending a distinct **Request received** email. It never claims a reservation or payment is confirmed. Four new language templates are editable in Backstage alongside the existing confirmations.

Only a newly saved request can create a receipt job. Its recipient and template come from persisted database records, never client-supplied mail HTML or a separate recipient field. Replayed submissions cannot claim another delivery; receipts are limited to one per recipient per 15 minutes in addition to the existing intake limits. A one-use random capability can finish only that request receipt; public callers cannot read the queue, edit templates, prepare arbitrary mail HTML or operate on payment/booking messages. The helpers live in a non-exposed schema and the public RPC wrappers use invoker security.

Mail failures leave the request saved and the job visible/retryable in Backstage. This endpoint uses the existing Resend environment variables. Old requests are not emailed retrospectively. Preview payments remain previews; they may receive a request acknowledgment but never a payment receipt. Validate with `node scripts/request-email-test.mjs` and rollback-only `supabase/tests/request-receipts.sql`.

The server requires `RESEND_API_KEY` and `RESEND_FROM` (the verified sender `info@auratango.com`) in Vercel's Production environment. `EMAIL_SITE_URL` is optional and defaults to `https://auratango.vercel.app`. No secret is included in browser configuration or source control. Supabase SMTP credentials are separate and continue to handle sign-in emails.

Apply `supabase/client-sources.sql` before `supabase/transactional-emails.sql`. Both have been applied to the hosted project. The second script installs eight initial templates without overwriting edits, records the website's language, and installs triggers for future confirmations. It does not send historical messages.

- Payment: queued only when staff explicitly confirms an independently verified payment. The website still has no real payment gateway. A preview checkout or an ordinary membership entry does not generate a payment receipt.
- Booking: queued when an active class booking is created. Confirming payment with a class selected generates both emails. Confirming payment without a class generates only the payment email.
- Each event has a unique outbox entry. The original template and customer details are captured in the confirming transaction.
- After the staff action commits, `/api/crm` attempts to send the related entries through Resend. Missing configuration or a failed send does not reverse the booking or payment confirmation. The staff message points to the sending log.
- The log distinguishes queued, sending, failed, skipped, review required and accepted by Resend. Accepted is not proof of inbox delivery. Missing email addresses and disabled templates are skipped.
- Retry controls in Backstage process at most two messages per request. The first send freezes the full provider payload and uses a stable Resend idempotency key. Concurrent claims are locked. Automatic retries stop after five attempts or 23 hours from the first attempt, before Resend's 24-hour deduplication window ends. Review those entries in Resend before making any separate resend.
- Cancelling a booking skips its unsent queued/failed confirmation. Messages already accepted by Resend cannot be recalled.

## Validation

`node scripts/confirmation-emails-test.mjs`, `node scripts/crm-api-test.mjs`, `node scripts/public-checkout-test.mjs`, and the rollback-only `supabase/tests/transactional-emails.sql` cover rendering, injection escaping, authorisation, configuration failures, provider failures, deduplication, frozen retries, language selection and preview-versus-confirmed events.

A branded example message was accepted by Resend's designated `delivered+auratango-templates@resend.dev` test mailbox. No test confirmation was sent to a customer. The local preview intentionally has no sending credentials.

Backstage also offers Send test to my email. It sends the current preview, marked [TEST] with sample details, only to the verified signed-in administrator address. It creates no booking or payment. Provider errors identify invalid keys, sender permissions, format problems and rate limits without exposing secrets.
