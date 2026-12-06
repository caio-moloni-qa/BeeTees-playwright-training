# Implementation plan — Hunger meter

**Intent:** [`intent.md`](intent.md) · **Status:** backfilled from commit `4061899`. Approval is
recorded by the harness, not in this file.

## Summary

A new client-side view, `hunger`, reached from a "Feeling hungry?" button beside the category
filter. A MUI `Slider` with 4 steps picks a level. `pickForHungerLevel()` sorts the live
catalog (already loaded from `/api/content`) by `caloriesKcal` and returns the matching
quartile. Recommended items reuse `ProductCard`, so add-to-cart, the location gate and the
customizer behave exactly as they do on the menu (BR-4) without duplicating that logic.

## AC coverage

| AC | How the change satisfies it | Proven by |
|---|---|---|
| AC-1 | `HungerButton` rendered in `MenuPage` next to the category filter | DT-04 |
| AC-2 | `useState(0)`: level 0 on mount, picks computed with `useMemo` | DT-01, DT-04 |
| AC-3 | Same function at level 3 returns the top-calorie quartile | DT-01, DT-02 |
| AC-4 | Reuses `ProductCard` unchanged | DT-05 |
| AC-5 | Back button: `setView("shop")` | DT-04 |

## Changes

| Area | File(s) | Change |
|---|---|---|
| Logic | `src/data/hunger.ts` | `HUNGER_LEVEL_COUNT`, labels, `clampHungerLevel`, `pickForHungerLevel` |
| UI | `src/components/Hunger/HungerMeterPage.tsx`, `src/components/Menu/HungerButton.tsx`, `MenuPage.tsx`, `App.tsx` | New view and entry button |
| State | `src/stores/uiStore.ts` | New `hunger` view |
| i18n | `database/seeds/translations.json`, `src/i18n/locale.ts` | EN/PT labels |
| Tests | `playwright/pages/hungerMeterPage.ts`, `playwright/tests/hunger-meter.spec.ts` | POM and specs |

## Slices

1. **Bucketing logic**: DT-01, DT-02, DT-03. File: `src/data/hunger.ts`.
2. **Meter view and entry button**: DT-04. Files: the components, `uiStore`, i18n.
3. **Reuse ProductCard for picks**: DT-05.
4. **Balanced buckets** (added 2026-12-06): DT-06. File: `src/data/hunger.ts`. Replace
   `bucketSize = ceil(n/4)` with proportional boundaries `floor(level·n/4) … floor((level+1)·n/4)`.
   With 16 products the result is the same 4/4/4/4, so no UI test or screen changes.

## Threat Model

Not required. The change is client-side only: no new API route, no new user input reaches the
server or the database, and no auth, session or payment surface. The slider value is clamped
(`clampHungerLevel`) before it's used as an index.

## Test Plan (developer)

| Id | Layer | What it proves | Traces to |
|---|---|---|---|
| DT-01 | unit | `pickForHungerLevel` returns the quartiles in ascending calorie order for levels 0–3 | BR-2, BR-3, AC-2, AC-3 |
| DT-02 | unit | Catalog sizes not divisible by 4 (e.g. 15, 17) still give 4 non-overlapping buckets covering every product | BR-2 |
| DT-03 | unit | Out-of-range levels (−1, 4, 1.6) clamp to 0, 3 and 2, and an empty catalog returns `[]` | robustness |
| DT-04 | ui | Entry button, default level, level change and back navigation | AC-1, AC-2, AC-3, AC-5 |
| DT-05 | ui | Adding a pick goes through the customizer and updates the cart count | AC-4 |
| DT-06 | unit | For every catalog size from 4 to 40, all 4 levels are non-empty and bucket sizes differ by at most 1 | BR-1, BR-3 |

## Risks & open questions

- **Resolved:** DT-01 to DT-03 now run on Vitest (`npm run test:unit`, `src/data/hunger.test.ts`).
- **Defect found while writing DT-02 (2026-12-06):** with `bucketSize = ceil(n/4)`, catalogs of
  5, 6 or 9 products leave "Starving" empty (2/2/1/0, 2/2/2/0, 3/3/3/0), and 13 or 17 products
  split unevenly (4/4/4/1, 5/5/5/2). That breaks BR-3 ("each level is a quarter of the menu").
  The 16-product seed hides it. Slice 4 fixes it with proportional boundaries: 9 → 2/2/2/3,
  17 → 4/4/4/5. The larger bucket goes to the hungriest level.
- Catalogs with fewer than 4 products still leave some level empty. That can't be avoided with
  4 fixed levels, and it's out of scope.
