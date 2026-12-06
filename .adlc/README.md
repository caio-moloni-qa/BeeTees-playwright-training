# ADLC: from intent to merged, tested change

AI agents do the repeatable work: planning, writing scenarios, recipes, tests and code, and
reviewing. People make every decision that matters. A **harness** (`.adlc/scripts/adlc.mjs`),
not the model, decides which step runs next and holds the gates. Anything that runs often
(CI, recipe replay, test runs) is deterministic. The AI is used when something is written, not
each time it runs.

## The line

| # | Stage | Runs it | Signs it off (gate) | Leaves behind |
|---|---|---|---|---|
| 1 | Intent | `/intent-create` | PO: `approve <slug> intent` | `intent.md` with `AC-n` / `BR-n` |
| 2 | Plan | `/adlc-plan`, **planning-lead** | Developer: `approve <slug> plan` | `implementation-plan.md` with a Threat Model and a developer Test Plan (`DT-xx`) |
| 3 | Acceptance suite | `/qe-step`, **test-proposer** ⇄ **test-critic** (≤3 rounds) | SDET: `approve <slug> suite` (= *qa:approved*) | `<slug>.feature`, each scenario tagged id · disposition · priority · layer |
| 4 | Test data | `/qe-step <slug> data` | SDET approves **each write** while recording | `recipes/*.recipe.json` → replay → `playwright/.fixtures/<slug>.json` (gitignored) |
| 5 | Acceptance tests | `/qe-tests` | SDET: `approve <slug> tests` (refused if traceability fails) | Playwright specs titled `… @ui @P1 @HM-07` |
| 6 | Code | `/adlc-implement` (test-first slices) and `/adlc-review` | Developer: `approve <slug> code` | Commits per slice, local review results |
| 7 | Pull request | `pr-validation.yml`: gates, build, check, replay, Playwright | Human reviewer on GitHub | Merged change on `master` |
| 8 | Build & publish | `pr-validation.yml` → `publish` on merge | automatic | `beetee-app-<ver>` and `beetee-acceptance-tests-<ver>`, same version |
| 9 | Release | `npm run adlc -- release stg <ver> <sha>` in a PR | Human reviewer on GitHub | `environments/stg/release.json` pointing at a published build |
| 10 | Verify | `verify-stg.yml`: on the release merge, 2x/day (08h/18h BRT), on demand | SDET reads the results | Job summary by priority and intent, plus the report artifact |

**"STG" is ephemeral.** There's no hosted environment: `verify-stg.yml` checks out the commit
pinned in `environments/stg/release.json`, starts it with its own Postgres, and runs *that
commit's* acceptance tests against it. The tests always match the released code. The
`publish` job's summary prints the exact `release` command for each build.
`release` refuses commits that aren't on `origin/master`, and prints the PR body (what the
release brings since the previous one).

## Running it

```bash
npm run adlc:status                     # every intent: what's done, what's next, who owns it
npm run adlc -- status hunger-meter     # one intent
npm run adlc:check                      # suite lint + suite↔test traceability (CI runs this)
npm run adlc:replay                     # replay recipes → fixture store (needs the API up)
npm run adlc -- approve <slug> <gate>   # HUMANS ONLY, in your own terminal
npm run adlc -- revoke  <slug> <gate>
npm run adlc -- release stg <ver> <sha> # stage 9: draft a release PR
npm run test:unit                       # Vitest: developer-plan DT-xx unit tests
```

Gates: `intent`, `plan`, `suite`, `tests`, `code`. Approve the one `status` shows as **NEXT**.

## Gates are real stops

- `approve` / `revoke` refuse to run inside a Claude Code shell, and agents are told never to
  edit `status.json`. (`setup/claude-settings.suggested.json` adds permission deny rules
  that make that mechanical. Merge it into `.claude/settings.json`.)
- An approval records who approved, when, and a **hash of the artifact**. Edit an approved
  `intent.md`, plan or `.feature` and the gate turns **stale** until it's re-approved. Like a
  new push resetting PR approvals, you always approve the content that ships.
- Commit `status.json` with your approval. CI's `gates` job fails a PR if any intent it touches
  has a gate that's pending or stale.
- Traceability (`check`) is **advisory** until the suite is approved, then **enforced**:
  every `@ready` scenario needs an active test, every `@blocked` one a `test.fixme`, and each
  title must carry the scenario's priority.

## The two test plans, on purpose

The **developer test plan** (stage 2, `DT-xx`) says what the code must prove from the inside.
The **acceptance suite** (stage 3, `@HM-nn`) says what the running app must prove through its
real UI and API with real seeded data. They overlap where a risk depends on the whole stack.

## Scenario tags

```gherkin
  # priority: converts a suggestion into revenue; broken = feature has no business value
  # blocked: 2026-12-06 waiting on /api/products admin route (only for @blocked)
  @HM-05 @ready @P1 @ui
  Scenario: …
```

| Tag | Values |
|---|---|
| id | `@<PREFIX>-nn`, never renumbered |
| disposition | `@ready` · `@blocked` (needs a dated reason) · `@needs-human` (no tool can make the data) |
| priority | `@P0` order/payment/auth · `@P1` core promise · `@P2` secondary · `@P3` edge/polish |
| layer | `@ui` · `@api` · `@integration` · `@unit` |

## Test data: recorded once, replayed forever

Recipes are the exact API calls that found or built a data state, with `expect` checks and
`capture`s. Replay runs them as written, with no browsing and no AI. Captured values go to
`playwright/.fixtures/<slug>.json`, which is never committed. Tests read them with
`adlcFixture(slug, name)`. If a replay fails, the data is stale: the SDET re-records it with
`/qe-step <slug> data`. A recipe never holds customer ids, emails or tokens as literals.

## Who owns what

| Role | Owns |
|---|---|
| PO | The intent and its ACs |
| Developer | Plan approval, code gate, the PR |
| SDET | Suite approval, priorities, `@needs-human` data, recipe failures, test gate |
| Reviewer | Approving the PR |
| AI agents | Drafting only. Never an approval |
| Harness & CI | Step order, gates, builds, test runs |

## Layout

```
.adlc/
  README.md                this map
  scripts/adlc.mjs         the harness
  templates/               intent.md, implementation-plan.md
  setup/                   suggested Claude Code permission rules
  <slug>/
    status.json            gate state (written only by the harness)
    intent.md
    implementation-plan.md
    <slug>.feature
    recipes/*.recipe.json
.claude/commands/          /intent-create /adlc-plan /qe-step /qe-tests /adlc-implement /adlc-review /adlc-status
.claude/agents/            planning-lead test-proposer test-critic security-reviewer intent-reviewer
```

Worked example: [`hunger-meter/`](hunger-meter/), backfilled from the feature on
`feature/hunger-meter`.
