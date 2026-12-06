# CLAUDE.md

BeeTee's store: React + Vite (`src/`), Express API (`server/`, port 3001), Postgres
(`docker compose up -d` and then `npm run db:setup`), Playwright UI tests (`playwright/`). Run the app with
`npm run dev:all`. See README.md.

## ADLC: how features move through this repo

Every feature follows the line in [.adlc/README.md](.adlc/README.md):
intent → plan → acceptance suite → test data → acceptance tests → code → PR.
Artifacts live in `.adlc/<slug>/`. The harness `node .adlc/scripts/adlc.mjs` decides what
runs next. Run `status <slug>` before starting any stage, and `require <slug> <gate>`
before the stages that need one.

Hard rules for agents:

- **Never approve a gate.** `approve` and `revoke` are human-only (denied in settings and
  refused by the script). Never edit `.adlc/**/status.json`. When a gate is pending, stop and
  tell the human the exact command to run.
- **Approvals are pinned to content.** Editing an approved `intent.md`, `implementation-plan.md`
  or `<slug>.feature` makes the gate `stale`. Say so when you edit one.
- **Tests never discover data.** They read fixtures by name (`adlcFixture(slug, name)`), which
  come from recipe replay. No member or customer ids in recipes, scenarios, tests or commits.
- **Test titles end with** `@<layer> @P<n> @<ID>-<nn>` matching the `.feature` scenario.
  `@blocked` scenarios are written in full under `test.fixme`.
- **Test-first.** In `/adlc-implement`, every slice goes write-tests → verify-red → write-impl →
  verify-green → commit. Unit `DT-xx` tests are Vitest (`npm run test:unit`,
  `src/**/*.test.ts`, title starts with the DT id).
- **No AI at run time.** CI, recipe replay and test runs are deterministic scripts.
