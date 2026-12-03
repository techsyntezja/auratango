# Analytics launch setup

Tracking is prepared but OFF. Blank identifiers, an empty hostname list, and
`enabled: false` prevent all requests to Google and Microsoft. Local previews
never load the trackers. Existing CRM source reports are separate.

## At launch

1. Create the GA4 web stream, GTM web container and Clarity project for the final
   website URL. Set the GA4 stream name to AuraTango.
2. Fill in `dist/analytics-config.js`: `googleAnalyticsId` (G-...),
   `googleTagManagerId` (GTM-...), `clarityProjectId`, and `allowedHosts` with
   exact production hostnames. These IDs are public, not API secrets.
3. Keep Google Analytics and Clarity installed only once. Default installation
   is direct; do not add their tags in GTM as well. If using GTM for them, set
   the corresponding `ViaTagManager` flag true.
4. Turn OFF GA4 enhanced-measurement history-based page views and form/search
   collection. This hash-routed site sends its own sanitized page views.
   For GTM-managed GA4, fire page views only on `aura_page_view`, using the
   provided page_location and page_title. Never use raw URLs, query strings,
   account identifiers or form values as analytics variables.
5. Configure Clarity strict masking in its project. The direct loader also
   masks body text. Do not unmask customer content or capture form values.
6. Update the public privacy policy with the actual providers, purposes,
   retention choices and production details before enabling tracking.
7. Set `enabled: true`, deploy, and verify the cookie choices, GA4 DebugView,
   GTM Preview and Clarity dashboard.

## Consent and private pages

Only an explicit Analytics opt-in starts the scripts. Essential-only keeps
them unloaded. Advertising consent is never granted. Cookie settings remain
available through the footer. Choices expire after 180 days.

Login, member, booking, checkout and confirmation routes are excluded. If a
visitor enters one after loading trackers, the page reloads to unload them;
this transition must be checked against booking-draft persistence before launch.
Withdrawing analytics consent also reloads to stop loaded trackers. Previously
collected data is not deleted by consent withdrawal.

SPA page views use only the public route category, never customer IDs or query
strings. No purchase event is emitted for preview payments.

## References

- https://developers.google.com/analytics/devguides/collection/ga4/single-page-applications
- https://support.google.com/analytics/answer/14009635
- https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2
