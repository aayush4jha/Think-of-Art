# Integrations

Every integration is configured through environment variables, and the app degrades safely when one is missing. Nothing reports success unless the provider actually confirmed it.

| Integration | Without credentials | With credentials |
| --- | --- | --- |
| Razorpay | Checkout offers a clearly labelled **Test payment** (dev/staging only; refused in production unless `ALLOW_TEST_PAYMENTS=true`) | Real UPI, card, net banking and wallet payments with server-side verification |
| Resend | Emails are recorded in the email log with status `skipped` | Emails are sent; the provider message id is logged |
| Shiprocket | Admins enter courier, AWB and tracking URL manually | Create shipment, assign AWB, tracking webhook and polling |
| Google OAuth | Button hidden | "Continue with Google" on login and register |
| GA4 | Not loaded | gtag loaded after interaction-ready |
| WhatsApp | Floating button hidden | Floating chat button and contact page link (set in Admin → Settings) |

## Razorpay

1. Dashboard → Account & Settings → **API Keys** → generate keys (use Test mode keys first).
2. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. Dashboard → **Webhooks** → add `https://your-domain.in/api/webhooks/razorpay` with a strong secret, subscribing to `payment.captured`, `payment.failed`, `order.paid`, `refund.processed` and `refund.failed`. Set the same secret as `RAZORPAY_WEBHOOK_SECRET`.
4. Keep **auto-capture** on (payment capture settings). The app also captures authorised payments itself if auto-capture is off.
5. In Admin → Settings → Commerce, make sure online payments are enabled.

How verification works:

- **Checkout callback.** The server checks `HMAC_SHA256(order_id|payment_id)` with your key secret, fetches the payment from the Razorpay API to confirm it is captured for the right order and amount, then confirms the order idempotently.
- **Webhooks.** The server verifies `X-Razorpay-Signature` over the raw body and stores the event id, so each event is processed once. Failures return 500 so Razorpay retries.
- **Refunds.** These go through the Razorpay API from the admin order page and are marked processed only when Razorpay reports them processed, either immediately or by webhook.

Test with Razorpay's test cards and UPI ids, then switch to live keys.

## Resend (email)

1. Add and verify your sending domain (SPF, DKIM, DMARC).
2. Create an API key and set `RESEND_API_KEY` and `EMAIL_FROM="Think Of Art <hello@your-domain.in>"`.
3. Set the reply-to and admin notification recipients in Admin → Settings → Email.
4. For Supabase Auth emails, configure Resend SMTP in Supabase (see `DEPLOYMENT.md`).

Templates live in `src/server/email/templates.ts`. They cover welcome, order confirmation, shipped, delivered, cancelled, payment failed, refund initiated and completed, admin new order, low stock, inquiry and advisory acknowledgements, advisory response, support reply and the newsletter.

## Shiprocket

1. Shiprocket → Settings → API → **Create an API user** (a separate login from your main account).
2. Set `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD` and `SHIPROCKET_PICKUP_LOCATION` (the pickup nickname exactly as configured in Shiprocket).
3. Include your pickup PIN code in Admin → Settings → General → Address, which is used for serviceability checks on artwork pages.
4. Shiprocket → Settings → Webhooks: URL `https://your-domain.in/api/webhooks/shiprocket`, with a token you choose sent as `x-api-key`. Set the same token as `SHIPROCKET_WEBHOOK_TOKEN`.
5. The `/api/cron/sync-shipments` job polls in-flight shipments as a backup for missed webhooks.

## Google OAuth

1. Google Cloud Console → APIs & Services → Credentials → **OAuth client ID** (Web application).
2. Authorised redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
3. Supabase → Auth → Providers → Google: paste the client id and secret and enable it.
4. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.

For the local stack, set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, set `enabled = true` under `[auth.external.google]` in `supabase/config.toml`, and restart with `npx supabase stop && npm run db:start`.

## Analytics

Set `NEXT_PUBLIC_GA_MEASUREMENT_ID` (format `G-XXXXXXX`). First-party funnel events are recorded server-side in `analytics_events` and drive the conversion figures in Admin → Reports.

## GST

Defaults are 5% GST, prices inclusive, and seller state Maharashtra. Change them in Admin → Settings → Tax, and use per-category overrides for categories taxed differently (for example printed reproductions). **Confirm the applicable rates and HSN codes with your tax advisor before going live.**
