# Production readiness checklist

## Configuration
- [ ] All required environment variables set in production (see `.env.example`); `ALLOW_TEST_PAYMENTS` unset
- [ ] `NEXT_PUBLIC_SITE_URL` uses the final https domain
- [ ] `CRON_SECRET` set; cron schedules suit your Vercel plan
- [ ] Admin → Settings completed: legal name, GSTIN, address with pickup PIN, support email/phone, WhatsApp, social links, SEO defaults
- [ ] Tax rates and per-category GST overrides confirmed with a tax advisor
- [ ] Shipping fees, free-shipping threshold, COD fee and limit, reservation window and return window reviewed

## Supabase
- [ ] `npx supabase db push` applied to production; no demo seed loaded
- [ ] Auth Site URL and redirect URLs set; branded email templates pasted; custom SMTP configured
- [ ] Email confirmation enabled; leaked-password protection enabled (Auth → Security)
- [ ] First admin granted; any helpers granted least-privilege roles (staff vs admin vs advisor)
- [ ] Point-in-time recovery or daily backups enabled; storage backup job in place
- [ ] Service-role key stored only in server environment variables

## Payments
- [ ] Razorpay live keys set; webhook URL and secret configured with all five events
- [ ] One live end-to-end payment and refund tested with a small amount
- [ ] Settlement bank account verified in Razorpay

## Email & shipping
- [ ] Resend domain verified (SPF/DKIM/DMARC); a test order produces `sent` rows in the email log
- [ ] Shiprocket API user, pickup location and webhook token configured, or a manual shipping process agreed with the team

## Content & legal
- [ ] Policy pages (shipping, returns, privacy, terms) and About page reviewed by legal and edited in Admin → Content → Pages
- [ ] FAQs, homepage banners, sections and collections reviewed
- [ ] About page rewritten in your own words (the story behind the work, the studio, the process)

## Quality
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:integration` and `npm run test:e2e` pass against staging
- [ ] Lighthouse run on home, listing and artwork pages (performance, accessibility, SEO)
- [ ] `sitemap.xml` submitted to Google Search Console; `robots.txt` checked
- [ ] Uptime monitor and log alerts configured (webhook processing errors, failed emails, orders needing attention)
