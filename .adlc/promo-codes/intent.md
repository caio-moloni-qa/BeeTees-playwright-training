# Promo codes at checkout

**Type:** Feature
**Slug:** `promo-codes` · **Scenario id prefix:** `PC`
**Author:** Bernardo Meine (requirements), brought into ADLC 2026-12-06
**Source:** `REQUIREMENTS.md` on PR #7 (`release/Bernardo`), pt-BR

## Problem

Customers who have a discount code have no way to use it at checkout, so promotions can't be
offered online and customers who expected a discount abandon the order.

## Outcome

A customer can apply one discount code at checkout, see the new total immediately, and get a
specific message when the code can't be used.

**User story:** As a customer finishing an order, I want to apply a discount code to pay less,
and I want to know right away when the code isn't valid for my cart.

## Business rules

- **BR-1** Codes are case-insensitive.
- **BR-2** A percentage code discounts the item subtotal only. Tip and donation are not
  discounted.
- **BR-3** A fixed-amount code requires a minimum order. Below it, the error message states the
  minimum required.
- **BR-4** The total never goes negative, even when a fixed code is larger than the order.
- **BR-5** Only one code can be applied at a time. To switch, the current one must be removed
  first.
- **BR-6** Removing an applied code restores the original total without reloading the page.

## Acceptance criteria

- **AC-1** Given an item in the cart, when I apply a valid code, then the total is recalculated
  and a confirmation showing the code appears.
- **AC-2** Given a code that doesn't exist, when I try to apply it, then I see a clear error and
  the total stays the same.
- **AC-3** Given an expired code, when I apply it, then I get a specific "expired" message,
  different from the "invalid code" message.
- **AC-4** Given a code with a minimum order, when my subtotal is below the minimum, then the
  error states the minimum required.
- **AC-5** Given an applied code, when I click remove, then the total returns to the original
  value and the field accepts a new code.
- **AC-6** The apply button is disabled while the code field is empty.

## Out of scope

- An admin panel to create or edit codes. Codes are fixed in the application, not in the
  database.
- Per-customer or per-account usage limits.
- Combining more than one code in the same order.

## PO decisions (were open questions; confirmed at the plan gate, 2026-12-06)

> **Q-1 → (b)** The server recomputes the order total from database prices, re-validates the
> code and stores it. The client total is ignored. Tip stays based on the pre-discount subtotal.

- **Q-1 Who enforces the discount?** Today `POST /api/orders` stores the `totalUsd` the browser
  sends. That is already true on `master`, before this feature. With codes validated only in the
  browser, the server never learns which code was used, and anyone can post any total. Options:
  (a) accept it, because this is a training app and "not a billing engine"; (b) the server
  recomputes the total and validates the code, and the order stores the code. This decides
  whether the plan needs a threat model with server-side tests.

## Links

- Prior implementation (reference only, not merged): PR #7, `src/checkout/promoCodes.ts`,
  `src/components/Checkout/PromoCodeSection.tsx`, `playwright/tests/promo-codes.spec.ts`
- Plan: `implementation-plan.md` (stage 2) · Suite: `promo-codes.feature` (stage 3)
