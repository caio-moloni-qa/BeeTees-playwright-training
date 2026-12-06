---
description: "ADLC stage 2: planning-lead drafts implementation-plan.md (threat model + developer test plan); developer gate"
argument-hint: "<slug>"
---

Slug: $ARGUMENTS

1. **Harness check.** Run `node .adlc/scripts/adlc.mjs require $ARGUMENTS intent`. If it
   fails, stop and relay the message. No plan without an approved intent.
2. Delegate to the **planning-lead** agent with the slug. It writes
   `.adlc/$ARGUMENTS/implementation-plan.md` from `.adlc/templates/implementation-plan.md`,
   including `## Threat Model` (or a justified "Not required") and `## Test Plan`.
3. Review the agent's output yourself for these points:
   - Every AC appears in the AC coverage table.
   - Every threat row has a `DT-xx` test.
   - The slices are small enough to build test-first.
   Send it back once if not.
4. **Gate: plan review.** Summarise the plan in ≤10 lines: approach, slices, threats, open
   questions. Then stop. The developer reviews the file and runs
   `npm run adlc -- approve $ARGUMENTS plan` in their own terminal. Nothing moves until then.
   If they ask for changes, edit the plan. Approval is pinned to the file's content, so any
   later edit makes the gate stale.
