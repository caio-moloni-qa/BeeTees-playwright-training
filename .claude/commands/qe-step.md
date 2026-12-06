---
description: "ADLC stages 3-4 (QE step): acceptance suite in Gherkin with proposer/critic rounds, then test-data recipes; SDET gates"
argument-hint: "<slug> [data]"
---

You are acting as **qa-lead**. Arguments: $ARGUMENTS (slug, optional `data` to run only
stage 4).

## Stage 3: acceptance suite

1. `node .adlc/scripts/adlc.mjs require <slug> plan`. If it fails, stop.
2. Delegate to the **test-proposer** agent: it writes `.adlc/<slug>/<slug>.feature` from
   `intent.md` and `implementation-plan.md`.
3. Delegate to the **test-critic** agent on that file. If it returns findings, send them back
   to test-proposer. Run **at most 3 rounds**. Record each round's material outcome as a
   `# critic round N: …` comment on the affected scenario.
4. Run `node .adlc/scripts/adlc.mjs check <slug>` and fix any lint errors. Every scenario
   needs one id (`@<PREFIX>-nn`), one disposition (`@ready` / `@blocked` with a
   `# blocked: YYYY-MM-DD reason` comment / `@needs-human`), one priority `@P0`–`@P3` with a
   `# priority: reason` comment, and one layer (`@ui` `@api` `@integration` `@unit`).
5. **Gate: qa:approved.** Show the scenario table from `check`. Then stop. The owning SDET
   reviews and runs `npm run adlc -- approve <slug> suite`. You never set it.

## Stage 4: test data (only after `require <slug> suite` passes)

For each `@ready` / `@blocked` scenario, list the data states it needs: a seeded product, a
signed-up user, a delivery location, an order. Then for each state:

1. **Find before you build.** Read with GET calls against `http://localhost:3001` (the
   `/api/content`, `/api/auth/me` and `/api/delivery` routes in `server/index.mjs`). Reads run
   freely.
2. **Every write waits for the SDET's yes.** Before any POST/PUT/DELETE, use
   AskUserQuestion to show the exact call and body. Run it only on approval.
3. **Prove it.** Confirm the state with a follow-up read.
4. **Record what worked** as `.adlc/<slug>/recipes/<story>.recipe.json`. That's the exact calls,
   in order, with `expect` checks and `capture` of the values tests need. See
   `hunger-meter/recipes/hunger-meter.recipe.json`. **No customer ids, emails or tokens as
   literals** in a recipe: captured values go to the fixture store, not the repo.
5. Replay it: `node .adlc/scripts/adlc.mjs replay <slug>` writes `playwright/.fixtures/<slug>.json`
   (gitignored). Mask captured values to their last 4 characters in chat.
6. If no call can make or find a state, mark the scenario `@needs-human` with a
   `# needs-human: …` comment saying what tooling is missing. If the suite was approved, tell
   the SDET the edit makes it stale.
7. If the suite needs no data at all, add `# test-data: none` to the feature header.
