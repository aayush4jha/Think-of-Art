# Build progress: Think Of Art

A checklist so work can resume from the last completed step.

## Environment
- Local Supabase: `npm run db:start` (API on 55421, DB on 55422, Mailpit on 55424). Other local projects use the default ports.
- App: `npm run dev` → http://localhost:3400
- Reset and load demo data: `npm run db:reset && npm run seed:demo` (about 4 minutes; generates the artwork images)
- Demo password for every seeded user: `ThinkOfArt#2026`. Accounts: admin@thinkofart.test, staff@, advisor@, aarav.mehta@example.com

## Conventions (read before adding code)
- **Next.js 16 with Cache Components.** Public reads are `"use cache"` functions in `src/server/queries/*`, tagged via `TAGS`. Anything that reads cookies, searchParams or params must sit inside `<Suspense>`, and every nested route folder that fetches data needs its own `loading.tsx` or Suspense boundary. Client components must not call `new Date()`/`Date.now()` or `usePathname()` during render on dynamic routes. The user-scoped `createClient()` calls `connection()` first.
- **Money is integer paise everywhere.** Pricing lives only in `src/lib/pricing.ts`, which is unit-tested.
- **Privileged writes** go through SQL functions granted to `service_role` only. Server code calls them after the `assert*()` guards in `src/server/auth.ts`.
- **Server actions** return `ActionResult` (`src/lib/action-result.ts`). Map errors with `toActionError` / `mapDbError`.
- **Per-visitor UI state** (cart count, wishlist hearts) comes from `/api/viewer` via `ViewerProvider`, so pages stay cacheable.
- **Client components that take function props** (for example `ArtworkForm`) must be wrapped in a client component; see `admin/catalog/artwork-editor-client.tsx`.
- **Single seller.** The studio is the only seller. Artworks are created and published by staff in the admin; the schema has no seller, commission or payout concepts.
- **New migrations** get a new timestamped file. Never edit an applied production migration.

## Status: all phases complete
- [x] Phase 1–3: schema (11 migrations), RLS, triggers, business functions, storage, baseline content, typed settings, pricing engine
- [x] Phase 4: storefront (home, listings and filters, search, artwork page, collections, journal, policy pages, FAQ, contact, advisory, wishlist and shared wishlist, cart, checkout, order page, guest tracking), auth, and the customer account (13 sections)
- [x] Phase 5: admin (dashboard, orders, refunds, shipments, invoices, customers, coupons, reports and CSV, artworks with CSV import/export, taxonomy, collections, reviews, CMS, advisory, inquiries, support, newsletter, settings, team, logs)
- [x] Phase 6: single-seller simplification. Everything about third-party sellers (seller profiles and pages, follows, sign-up, review, commission, payouts) was removed from the schema, admin, storefront, seed and tests at the owner's request
- [x] Phase 7: Razorpay, test gateway, Resend, Shiprocket, Google OAuth (config), GA4, WhatsApp; webhooks and cron
- [x] Phase 8: typecheck and lint clean; 24 unit, 12 integration and 20 e2e tests passing on a freshly rebuilt database (`docs/TESTING.md`)
- [x] Phase 9: README, `.env.example`, `docs/DEPLOYMENT.md`, `docs/INTEGRATIONS.md`, `docs/PRODUCTION_CHECKLIST.md`, `vercel.json` crons

## Known gaps / suggested next steps
- Run the Razorpay, Shiprocket, Resend and Google flows against real (test-mode) credentials in staging; none could be exercised without credentials.
- The newsletter sends synchronously (capped at 2,000 per send); move it to a queue before the list grows.
- Invoice HSN codes are placeholders per category; confirm them with a tax advisor, along with the GST defaults (5%, inclusive).
- CSV import creates drafts without images.
- Add Lighthouse CI and cross-browser (WebKit/Firefox) Playwright projects.
- Policy page copy are starting drafts and need legal review.
