# Deployment

The recommended setup is Supabase (managed Postgres, Auth, Storage) plus Vercel (Next.js hosting and cron). Any Node 20.9+ host works for self-hosting. See the notes at the end.

## 1. Supabase project

1. Create a project in the region closest to your customers (for India: `ap-south-1`, Mumbai).
2. Link and push the schema from your machine:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-ref>
   npx supabase db push          # applies supabase/migrations, including baseline content and storage buckets
   ```
   Do **not** run `npm run seed:demo` against production. It refuses unless `--allow-remote` is passed, and that flag is only for staging.
3. **Auth → URL configuration**
   - Site URL: `https://your-domain.in`
   - Redirect URLs: `https://your-domain.in/**` (and your Vercel preview domain pattern if you use previews)
4. **Auth → Email templates.** Paste the HTML from `supabase/templates/*.html` into Confirm signup, Reset password, Change email, Magic link and Invite. The templates link to `/auth/confirm?token_hash=…`, which works even when an email is opened on a different device.
5. **Auth → SMTP.** Configure custom SMTP, since the built-in sender is rate-limited and not meant for production. Resend's SMTP works: host `smtp.resend.com`, port 465, user `resend`, password = your Resend API key.
6. **Auth → Providers → Google.** See `docs/INTEGRATIONS.md`.
7. **Auth → Security.** Keep "Confirm email" on. Set the minimum password length to 8.
8. **API keys.** Copy the publishable/anon key and the secret/service-role key into your host's environment (step 2).
9. **Create the first administrator.** Sign up on the live site, then run in the SQL editor:
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'you@your-domain.in';
   ```
   Further staff can then be granted roles from **Admin → Team & roles**.

## 2. Vercel

1. Import the repository. The framework preset is Next.js and the build command is `next build`.
2. Add every variable from `.env.example` for Production (and Preview if used). Required:
   - `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `CRON_SECRET` (`openssl rand -hex 24`)
   - Razorpay, Resend and Shiprocket keys as you enable each integration
   - Leave `ALLOW_TEST_PAYMENTS` unset (or `false`) in production
3. **Cron jobs** are declared in `vercel.json`:
   - `/api/cron/release-reservations` every 10 minutes. This frees stock held by abandoned checkouts. Checkout also releases lapsed reservations on demand, so a slower schedule is safe.
   - `/api/cron/sync-shipments` every 3 hours (only acts when Shiprocket is configured)

   The Vercel Hobby plan only allows daily crons. On Hobby, change the schedules to daily or use an external scheduler calling the routes with `Authorization: Bearer $CRON_SECRET`.
4. Deploy, then open `/`, `/art`, an artwork page and `/admin` to smoke-test.

## 3. Domain

1. Add the domain in Vercel → Project → Domains and create the DNS records it shows (an A record for the apex, a CNAME for `www`).
2. Update `NEXT_PUBLIC_SITE_URL` and redeploy.
3. Update the Supabase Site URL and Redirect URLs (step 1.3).
4. Update the Razorpay webhook URL and verify your sending domain in Resend (SPF, DKIM, DMARC records).
5. Update Google OAuth authorised origins and redirect URIs.

## 4. Backups

- Enable **Point-in-Time Recovery** on Supabase (Pro plan), or at minimum daily backups.
- Add an off-site logical backup, for example a nightly CI job running `npx supabase db dump --linked -f backup.sql` into encrypted storage.
- Storage objects (artwork photography) are not included in database dumps. Mirror the `artworks`, `cms`, `reviews`, `avatars` and `advisory` buckets with the S3-compatible API (`rclone` works well).

## 5. Monitoring and logging

- **Application logs**: Vercel → Logs. Server code logs `[action]`, `[webhook:razorpay]`, `[email]`, `[settings]` prefixes.
- **Payment health**: query `payment_webhook_events where processing_error is not null`, and orders with `needs_attention = true` (also shown on the admin dashboard).
- **Email health**: Admin → Logs → Email (`failed` rows show the provider error).
- **Database**: Supabase → Reports and Logs; enable query performance insights.
- **Uptime**: add an external monitor for `/` and `/api/viewer`.
- **Errors**: optionally add Sentry (`@sentry/nextjs`); the app's error boundaries already report a digest to users.
- **Analytics**: set `NEXT_PUBLIC_GA_MEASUREMENT_ID` for GA4. First-party funnel events (views, add to cart, checkout, purchase) power the admin conversion report regardless.

## Self-hosting

`npm run build && npm start` runs on port 3400 behind any reverse proxy. Set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` to the same value on every instance, put a shared cache handler in place if you run more than one instance, and schedule the cron routes yourself.
