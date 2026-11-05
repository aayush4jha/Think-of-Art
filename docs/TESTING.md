# Testing report

All results below are from real runs against the local Supabase stack (Postgres 17, Auth, Storage in Docker). The final run, after the store was simplified to a single seller (no seller profiles, follows, commission or payouts anywhere in the schema or app), was on a database rebuilt from scratch: `supabase db reset` applied all 11 migrations, then `npm run seed:demo` loaded the demo data.

## Summary

| Suite | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | 0 errors |
| ESLint | `npm run lint` | 0 problems |
| Unit | `npm test` | **24 / 24 passed** |
| Database integration | `npm run test:integration` | **12 / 12 passed** |
| End-to-end (Playwright, Chromium desktop + Pixel 7) | `npm run test:e2e` | **20 / 20 passed** (including 2 auth setup steps) |
| Production build | `npm run build` | Succeeds; 104 pages generated |
| Production smoke test | `next start` + HTTP checks | Key storefront and admin pages return 200 (admin checked with a signed-in admin session); the removed seller pages return 404 |
| Migrations reproducible | `supabase db reset` + `supabase gen types` | All migrations apply; generated types match `src/types/database.ts` exactly |

## What the automated tests cover

**Unit (`tests/unit`)**

- **Pricing engine:** inclusive and exclusive GST, CGST+SGST vs IGST by state, the free-shipping threshold, express delivery, capped percentage coupons, exact discount allocation across lines, category-scoped coupons, minimum cart, COD fee and COD limit, category GST override.
- **Security:** Razorpay checkout signature verification (valid, tampered, wrong secret, malformed); webhook body signatures; constant-time comparison; upload magic-byte sniffing (rejects SVG and PHP disguised as images).
- **Validation:** PIN code format and state-region match; Indian mobile normalisation; GSTIN; terms acceptance; open-redirect protection (`safeNext`); catalogue URL filter whitelisting and rupee-to-paise conversion; artwork input rules; courier status mapping.

**Database integration (`tests/integration`)**

- **RLS:** drafts are hidden from the public. Orders, items, payments and addresses are private to their owner. Customers cannot insert payments, alter order totals or payment status, or call privileged functions (`place_order`, `confirm_order_payment`). They also cannot block themselves, grant themselves admin, read coupons, read private settings or run admin reports.
- **Order engine:**
  - Six concurrent checkouts for one original produce exactly one order, and the rest fail with `OUT_OF_STOCK`.
  - Idempotency keys prevent duplicate orders.
  - Stale prices and unpublished works are rejected.
  - Coupon usage limits are enforced, and released when an order expires.
  - Expiry restocks.
  - Concurrent payment confirmations (webhook plus redirect) confirm the order once and count the sale once.
  - A late payment for a work that has since sold is flagged for refund.
  - Only forward fulfilment transitions are allowed, and cancellation restocks.

**End-to-end (`e2e`)**

- **Storefront:** homepage sections; filters updating the URL and results; sort; clear all; search autocomplete and the results page; artwork page gallery, purchase actions and Product JSON-LD.
- **Guest checkout with the test gateway:** order confirmed and paid, verified in the database. A failed payment leaves the order reserved and payable. A PIN code that doesn't match the state is rejected.
- **Auth:**
  - Sign-up, then fetching the real verification email from Mailpit, then confirming via `/auth/confirm?token_hash=…`, then landing in the account.
  - A wrong password gets a generic error.
  - Protected routes redirect signed-out visitors, and `/admin` returns a real 404 to customers.
- **Customer account:** order detail with tracking; add and remove an address; wishlist toggle.
- **Admin:** dashboard KPIs and chart; fulfilment confirmed → processing → shipped (checked in the database); publishing a draft from the artwork editor makes it live.
- **Mobile (Pixel 7):** menu navigation, the filter sheet, and no horizontal overflow.

## Verified manually in a browser (not automated)

The forks and the main thread exercised these flows through the UI with the results checked in the database:

- **Admin catalogue and content:** settings save and validation, CSV artwork import and export, category, term and subcategory CRUD, collection rules and picker, blog publish, homepage section toggles, banner scheduling rules, role grant and revoke (last-admin and self-demotion blocked).
- **Admin operations:**
  - **Orders and payments:** a simulated refund on a paid-then-cancelled order (sets refunded and clears the attention flag), manual shipment, shipped and delivered with customer notification, cancellation restock.
  - **Customers and service:** coupon create, customer block and unblock, advisory shortlist response, support reply, internal notes.
  - **Exports:** CSV exports are guarded (404 for non-staff).
- **Emails:** every transactional email in these flows was recorded in the email log as `skipped`, because no provider is configured locally. None was ever reported as sent.

## Not tested (and why)

- **Live third-party calls.** Real Razorpay payments and refunds, Shiprocket bookings and tracking, Resend delivery and Google OAuth all need credentials that aren't configured here. Their clients, signature checks and fallbacks are implemented and unit-tested. Run them in staging with test credentials (see `PRODUCTION_CHECKLIST.md`).
- **The Razorpay and Shiprocket webhook routes end to end** with genuine provider payloads. The signature checks and the idempotent handlers they call are tested.
- **Browsers other than Chromium,** Lighthouse/Core Web Vitals scores, load and performance testing, and screen-reader audits.
- **The newsletter at volume.** Sends are synchronous and capped at 2,000 recipients per send.

## Running the suites

```bash
npm run db:start && npm run db:reset && npm run seed:demo   # fresh local data
npm run dev                                                 # e2e reuses the dev server on :3400
npm run typecheck && npm run lint
npm test
npm run test:integration
npm run test:e2e
```

Integration tests create their own users and data and remove them afterwards. E2E tests sign in once per role (`e2e/auth.setup.ts`) to stay under the sign-in rate limit.
