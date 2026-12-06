---
description: "ADLC stage 5: turn approved Gherkin scenarios into Playwright tests tagged with layer, priority and scenario id"
argument-hint: "<slug>"
---

Slug: $ARGUMENTS

1. `node .adlc/scripts/adlc.mjs require $ARGUMENTS suite`. Stop if it fails.
2. Read `.adlc/$ARGUMENTS/$ARGUMENTS.feature`, the existing POMs in `playwright/pages/`, the
   `app` fixture in `playwright/helpers/fixtures.ts`, and the closest existing spec to copy
   its style.
3. For each scenario:
   - `@ready`: a `test(...)` whose title is a plain-English sentence ending with
     `@<layer> @P<n> @<ID>` (e.g. `... @ui @P1 @HM-07`).
   - `@blocked`: the same test written in full, under `test.fixme(...)`, with the blocked
     reason as a comment. It's ready to run the day the blocker clears.
   - `@needs-human`: no test.
   - Data comes only from `adlcFixture("$ARGUMENTS", "<name>")` or the static
     `playwright/data/testData.ts`. Never discover data inside a test.
   - Add POM locators and methods to `playwright/pages/` instead of raw selectors in specs.
     Prefer `data-testid`.
4. Run locally (the app must be up with `npm run dev:all`):
   `node .adlc/scripts/adlc.mjs replay $ARGUMENTS`, then
   `npx playwright test --project=chromium --reporter=list --trace=off <spec>`.
   Then `node .adlc/scripts/adlc.mjs check $ARGUMENTS` must show no ✗ for `@ready` /
   `@blocked` rows.
5. If a test fails because the **app** is wrong, don't weaken the assertion. Report it as a
   finding for `/adlc-implement`.
6. **Gate.** Stop. The SDET reviews and runs `npm run adlc -- approve $ARGUMENTS tests`.
   The script refuses if traceability fails. Offer to commit the tests on the feature branch.
