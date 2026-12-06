# Implementation plan — Promo codes at checkout

**Intent:** [`intent.md`](intent.md) · **Status:** draft (approval is recorded by the harness)
**Assumes Q-1 = (b), the server enforces the discount.** This is the recommended option, posted
on PR #10. Approving this plan confirms it. If the PO picks (a), the server slices (2) and the
threat model below drop out.

## Summary

The server becomes the single source of truth for promo codes and for the order total.
`server/promoCodes.mjs` holds the fixed code list and a pure `evaluatePromo()`. The checkout
calls `POST /api/promo/validate` for instant feedback, and `POST /api/orders` recomputes the
subtotal from database prices, re-validates the code and stores it. The browser's `totalUsd`
and `unitPriceUsd` are ignored. The client keeps no copy of the codes. PR #7/#3 is reference
only: its client-side `promoCodes.ts` is replaced by the server module.

## AC coverage

| AC / BR | How the change satisfies it | Proven by |
|---|---|---|
| BR-1 | `evaluatePromo` trims and upper-cases the code | DT-01 |
| BR-2 | Percent discount computed on the item subtotal only; tip and donation are added after | DT-02, DT-08 |
| BR-3, AC-4 | Fixed codes carry `minOrderUsd`; the error returns the minimum | DT-03, DT-05 |
| BR-4 | `total = max(0, subtotal − discount)` on client display and on the server | DT-03, DT-06 |
| BR-5 | Checkout store holds one `appliedPromo`; the input is hidden while one is applied | DT-08 |
| BR-6, AC-5 | Remove clears `appliedPromo`; the total is derived, so it returns without reload | DT-08 |
| AC-1 | Validate endpoint, then confirmation chip with the code and the new total | DT-05, DT-08 |
| AC-2, AC-3 | Distinct error keys `promoInvalid` / `promoExpired` | DT-04, DT-05 |
| AC-6 | Apply button disabled while the trimmed input is empty | DT-08 |

## Changes

| Area | File(s) | Change |
|---|---|---|
| Server logic | `server/promoCodes.mjs` (new) | `PROMO_CODES` (`WELCOME10` 10 %, `SAVE5` $5 min $15, `BEETEES2024` expired 2025-01-01), `evaluatePromo(code, subtotalUsd, now)` returning `{ ok, discountUsd }` or `{ ok:false, error, minOrderUsd? }`, rounded to cents |
| API | `server/index.mjs` | `POST /api/promo/validate { code, lines }`. `POST /api/orders` takes `{ lines, promoCode, delivery }` and recomputes |
| Data | `server/authRepository.mjs`, `server/contentRepository.mjs` | `createOrder` stores the server-computed total, `promo_code` and `discount_usd`. Product prices read from `products.price_usd` |
| Schema | `database/schema.sql` | `ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_code text, ADD COLUMN IF NOT EXISTS discount_usd numeric(10,2) NOT NULL DEFAULT 0`. Name avoids the existing `promos` table (home banners) |
| UI | `src/components/Checkout/PromoCodeSection.tsx` (new), `OrderSummary.tsx`, `CheckoutPage.tsx`, `src/stores/checkoutStore.ts`, `src/api/` | Input, apply/remove, discount line, send `promoCode` with the order |
| i18n | `database/seeds/translations.json`, `src/i18n/locale.ts` | EN/PT strings for labels and the three errors |
| Tests | `vitest.config.ts` | Include `server/**/*.test.mjs` |

## Slices (built in order, each test-first)

1. **Promo engine**: DT-01 to DT-04. File: `server/promoCodes.mjs` (+ test).
2. **Server enforcement**: DT-05 to DT-07. Files: endpoints, `createOrder`, schema.
3. **Checkout UI**: DT-08. Files: the components, store, i18n.

## Threat Model

| # | Threat (STRIDE) | Asset / entry point | Mitigation | Required test |
|---|---|---|---|---|
| T-1 | Tampering: client posts a lower `totalUsd` | `POST /api/orders` | Ignore the client total; recompute from DB prices, quantities and the re-validated code | DT-06 |
| T-2 | Tampering: client posts a lower `unitPriceUsd` in `lines` | `POST /api/orders` | Ignore client prices; look up `products.price_usd` by `productId` | DT-06 |
| T-3 | Tampering: client applies an expired/invalid code, or one below its minimum, by skipping the UI | `POST /api/orders` | Server re-runs `evaluatePromo`; invalid → 400 | DT-07 |
| T-4 | Tampering / DoS: malformed lines (unknown product, quantity ≤ 0, non-integer, > 99, more than 50 lines) | `POST /api/orders`, `/api/promo/validate` | Validate and reject with 400 before any arithmetic | DT-07 |
| T-5 | Info disclosure: the validate endpoint tells valid, expired and unknown codes apart | `/api/promo/validate` | **Accepted.** AC-3 requires a distinct "expired" message; three low-value fixed codes. No rate limit (training scope) | — |

## Test Plan (developer)

| Id | Layer | What it proves | Traces to |
|---|---|---|---|
| DT-01 | unit | `" welcome10 "` and `"WELCOME10"` evaluate the same | BR-1 |
| DT-02 | unit | 10 % of a $23.97 subtotal is $2.40 (rounded to cents); tip and donation never enter `evaluatePromo` | BR-2 |
| DT-03 | unit | `SAVE5` below $15 → `minOrderUsd: 15`; at $15 → $5 off; a fixed discount above the subtotal yields total 0, never negative | BR-3, BR-4, AC-4 |
| DT-04 | unit | Unknown code → `promoInvalid`; `BEETEES2024` → `promoExpired`; empty → `promoInvalid` | AC-2, AC-3 |
| DT-05 | api | `/api/promo/validate` returns the engine's results for valid, expired, unknown and below-minimum | AC-1–AC-4 |
| DT-06 | api | An order posted with `totalUsd: 0.01` and `unitPriceUsd: 0.01` is stored at the DB-price total minus the discount, with `promo_code` saved | T-1, T-2, BR-4 |
| DT-07 | api | Expired code, below-minimum code, unknown product, quantity 0/−1/1.5/100 and 51 lines are all rejected with 400 and nothing is stored | T-3, T-4 |
| DT-08 | ui | Apply disabled when empty; apply → chip + new total; remove → original total and input back; one code at a time | AC-1, AC-5, AC-6, BR-5, BR-6 |

API tests (DT-05 to DT-07) are Playwright `request` tests in `playwright/tests/api/`, logged in
through `/api/auth/login` with the seeded demo user.

## Risks & open questions

- **Guest checkout isn't saved today.** `POST /api/orders` runs only for signed-in users, so
  server enforcement covers saved orders. Guests see the same UI math. Unchanged by this plan.
- **Tip base (assumption):** tip percentages stay computed on the pre-discount subtotal. That's
  the common rule, and BR-2 doesn't say otherwise. Confirm at the plan gate.
- Stored `total_usd` keeps today's meaning (items only, without tip or donation), now minus the
  discount.
