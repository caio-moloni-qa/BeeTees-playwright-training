# Hunger meter

**Type:** Feature
**Slug:** `hunger-meter` · **Scenario id prefix:** `HM`
**Author:** Caio Moloni · **Created:** 2026-09-20 (backfilled into ADLC 2026-12-06)
**Source:** [`REQUIREMENTS.md`](../../REQUIREMENTS.md) (PO requirements, pt-BR)

## Problem

Customers who don't know what to order spend a long time scrolling the full menu before
deciding, or leave without ordering.

## Outcome

A customer can say how hungry they are and immediately see a short, relevant list of items
they can add to the cart, without leaving the normal ordering flow.

**User story:** As a customer with no idea what to order, I want to say how hungry I am and
get menu suggestions, so I can decide faster.

## Business rules

- **BR-1** The meter has 4 levels, from "A little hungry" to "Starving".
- **BR-2** Suggestions are computed from the live menu data (calories). They are not a fixed
  product list, so if the menu changes, the suggestions adjust automatically.
- **BR-3** Each level maps to one quarter of the menu sorted by calories: the lowest level
  shows the lightest items and the highest level the most caloric.
- **BR-4** A suggested item is added to the cart exactly as from the main menu, including the
  requirement to have a delivery location set.
- **BR-5** The entry button ("Feeling hungry?") sits in the same area as the category filter
  on the main menu screen.

## Acceptance criteria

- **AC-1** Given I'm on the menu screen, when I look at the category filter area, then I also
  see the "Feeling hungry?" button there.
- **AC-2** Given I click the button, when the meter screen opens, then the lowest level is
  already selected and its items are shown below.
- **AC-3** Given I drag the meter to the highest level, then the suggestion list changes to the
  most caloric items on the menu.
- **AC-4** Given a suggestion is shown, when I click add to cart, then the behaviour is
  identical to the menu screen (item customizer, cart count updated, location required).
- **AC-5** Given I click "Back to menu", then I return to the main menu screen.

## Out of scope

- Filtering by category inside the hunger meter screen.
- Remembering the chosen level between sessions or visits.
- Explaining on screen how the calculation (calories) works. It's an internal rule, not
  visible to the end user.

## Links

- Plan: [`implementation-plan.md`](implementation-plan.md) · Suite: [`hunger-meter.feature`](hunger-meter.feature) · Recipes: [`recipes/`](recipes/)
- Code: `src/data/hunger.ts`, `src/components/Hunger/HungerMeterPage.tsx`, `src/components/Menu/HungerButton.tsx`
- Tests: `playwright/tests/hunger-meter.spec.ts`
