# Sendelle platform (Naira-first international gift fulfilment)

This is the backend core: pricing, deliverability, Paystack payments, supplier dispatch and settlement.
It is code you deploy with your own accounts. It is not running anywhere yet.

## What is built and tested
- `src/lib/pricing.ts`: supplier cost (any currency) -> NGN using admin rates -> margin -> delivery -> payment fee gross-up. 12 passing tests (`npm test`). Integer kobo only. Throws instead of guessing.
- `supabase/schema.sql`: tables, row level security, and `deliverable_offers(country, city)`, the single rule that decides what a customer may see. Also `mark_order_paid`, which confirms payment, logs events and queues supplier orders in one transaction.
- `api/quote`: server-side price lock (15 minutes). `api/checkout`: re-checks price and deliverability, creates a pending order, starts Paystack in NGN.
- `api/paystack/webhook`: verifies signature, dedupes, verifies with Paystack's API, checks amount and currency, then marks paid and submits to suppliers.
- `lib/suppliers/dispatch.ts`: portal (vendor dashboard + email) and API adapters, retries, row claiming so nothing is sent twice.
- `lib/payouts.ts`: pays each supplier in their own currency and method (Paystack Transfer for NGN, Wise or manual CSV for others).

## What you must still do (needs your accounts and decisions)
1. Create a Supabase project, run `supabase/schema.sql`, add countries, cities, delivery rates and suppliers.
2. Paystack: create a business account, get live keys, ask Paystack to enable international cards on your account, set the webhook URL to `/api/paystack/webhook`. Check current fees and put them in `pricing_settings` (the defaults are placeholders).
3. Supplier agreements: for each supplier decide portal or API, their currency and how they get paid. API suppliers need an adapter written to their docs.
4. Wise (or another route) for non-NGN supplier payouts, and your bank for manual batches.
5. Build the screens in Next.js: storefront, customer dashboard, vendor dashboard and admin (the prototype shows the layout and behaviour). Admin must write through audited server routes.
6. Email and WhatsApp notifications (Resend, Termii or Twilio, WhatsApp Business API).
7. Legal and compliance: terms, privacy policy, refunds, supplier contracts, and advice on foreign exchange handling, taxes and licensing for payments to foreign suppliers.

## Safety rules enforced in code
- Customers only see offers returned by `deliverable_offers`. Perishables never get standard delivery. No delivery rate for a city means the item is hidden.
- Prices are computed on the server and locked in a quote. Checkout recomputes and refuses if the price moved.
- An order becomes paid only after Paystack's API confirms success, NGN, and the exact amount.
- Foreign-currency prices are display only. The charge is always NGN, shown to the customer before payment.

## Phases
1. Core: catalog, country and city availability, pricing, checkout, Paystack, orders, admin basics.
2. Vendor dashboard, supplier dispatch, payouts, tracking updates and notifications.
3. Personalization extras: gift finder, bundles, scheduled and recurring gifts, gift cards, registry.
4. Analytics, fraud rules, 2FA for admin, backups and monitoring.
