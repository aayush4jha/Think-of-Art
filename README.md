# Think Of Art

An online store for original artworks, sold directly by the studio. It includes a customer storefront and an admin panel on one Next.js + Supabase codebase. The studio is the only seller: works are added and published from the admin panel.

- **Storefront**: editorial homepage driven by the admin, faceted catalogue, search with autocomplete, artwork pages with zoomable galleries and true-scale room views, collections, journal, wishlist, cart, five-step checkout, order tracking and the customer account.
- **Admin** (`/admin`): dashboard, orders, refunds, shipments, invoices, customers, coupons, artworks (create, edit, publish, CSV import/export), taxonomy, collections, content (homepage, banners, blog, FAQ, pages), reviews, advisory, support, newsletter, reports with CSV export, settings, team roles and audit logs.

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui (Radix), Framer Motion, Lucide |
| Data | Supabase Postgres with Row Level Security, Supabase Auth (email + Google), Supabase Storage |
| Payments | Razorpay (UPI, cards, net banking, wallets), cash on delivery, and a labelled test gateway |
| Email | Resend (transactional emails and newsletter) plus branded Supabase Auth templates |
| Shipping | Shiprocket (order creation, AWB, tracking webhook and polling), or manual tracking |
| Validation | Zod on every server action and route |
| Tests | Vitest (unit and database integration) and Playwright (end-to-end, desktop and mobile) |

## Quick start (local)

Requirements: Node 20.9+, Docker Desktop.

```bash
npm install
npm run db:start                 # local Supabase in Docker (API :55421, DB :55422, Mailpit :55424)
cp .env.example .env.local       # then paste keys printed by: npx supabase status -o env
npm run db:reset                 # apply migrations + baseline content
npm run seed:demo                # OPTIONAL fictional demo catalogue, users and 90 days of orders (~4 min)
npm run dev                      # http://localhost:3400
```

Demo logins created by `seed:demo` all use the password `ThinkOfArt#2026`:

| Role | Email |
| --- | --- |
| Admin | `admin@thinkofart.test` |
| Staff (operations) | `staff@thinkofart.test` |
| Art advisor | `advisor@thinkofart.test` |
| Customer | `aarav.mehta@example.com` (see `scripts/seed/data.ts`) |

Auth emails (verification, password reset) sent by the local stack land in Mailpit at http://127.0.0.1:55424.

With no Razorpay keys set, checkout offers a **Test payment** method. It is clearly marked, no money moves, and orders paid this way are tagged `TEST` everywhere. With no Resend key, emails are written to the email log with status `skipped` and are never reported as sent.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js on port 3400 |
| `npm run typecheck` / `lint` | TypeScript and ESLint |
| `npm test` | Unit tests (pricing, signatures, validation) |
| `npm run test:integration` | Database tests against local Supabase (RLS, order engine) |
| `npm run test:e2e` | Playwright journeys (needs the demo seed) |
| `npm run db:reset` | Rebuild the local database from migrations |
| `npm run db:types` | Regenerate `src/types/database.ts` from the local schema |
| `npm run seed:demo` | Demo data (refuses non-local databases unless `--allow-remote`) |

## Project structure

```
supabase/
  migrations/          schema, RLS, triggers, business functions, storage, baseline content
  templates/           branded auth email templates
src/
  app/
    (shop)/            storefront, cart, checkout, account
    (auth)/            login, register, password reset
    admin/             admin panel
    api/               webhooks (Razorpay, Shiprocket), cron, search suggest, viewer state, admin exports
    invoices/          printable GST invoices
  components/          ui (shadcn), layout, artwork, catalog, checkout, account, admin …
  lib/                 isomorphic: pricing engine, validation schemas, formatting, settings schema
  server/
    actions/           server actions (all validated and authorised)
    queries/           cached public reads ("use cache" + tags) and private reads
    services/          orders, cart, uploads, email, notifications, rate limiting, audit
    integrations/      Razorpay, Shiprocket, test gateway clients
  proxy.ts             session refresh, route gating, analytics session cookie
scripts/               demo seed + procedural artwork generator
tests/                 unit and integration (Vitest)
e2e/                   Playwright specs
docs/                  deployment, integrations, testing report, production checklist
```

## How it fits together

- **Money is integer paise.** One pure pricing engine (`src/lib/pricing.ts`) computes subtotals, coupon allocation, shipping, inclusive or exclusive GST (CGST+SGST vs IGST by place of supply) and COD fees. The order's totals always come from the server.
- **Orders are atomic.** `place_order()` locks artwork rows, re-checks price, stock and coupon limits, reserves stock and records coupon usage in one transaction. An idempotency key prevents duplicate orders. Unpaid orders release their stock after the reservation window (`expire_pending_orders()`, run by cron).
- **Payments are verified on the server.** Checkout callbacks verify the Razorpay HMAC signature and re-fetch the payment from Razorpay before calling the idempotent `confirm_order_payment()`. Webhooks are signature-checked over the raw body and de-duplicated by event id. A payment that arrives after its reservation lapsed is re-reserved, or flagged for refund if the work has sold.
- **Authorisation is layered.** The proxy does optimistic redirects and hides `/admin` (404) from non-staff. Pages and actions use `require*` / `assert*` guards. RLS policies cover every table, and guard triggers stop customers escalating privileges. Privileged SQL functions are executable only by the service role.
- **Caching.** Public catalogue reads are `"use cache"` functions tagged per artwork, list, collection and CMS area, and invalidated by admin mutations and order events. Per-visitor state (cart count, wishlist hearts) comes from `/api/viewer`, so catalogue pages stay prerenderable.

See `docs/` for deployment, integrations, the testing report and the production checklist. `PROGRESS.md` records build progress and conventions.
