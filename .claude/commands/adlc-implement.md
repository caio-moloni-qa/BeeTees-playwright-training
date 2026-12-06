---
description: "ADLC stage 6: build the approved plan in test-first slices, check plan compliance, run the local review stack; developer gate"
argument-hint: "<slug>"
---

Slug: $ARGUMENTS

1. `node .adlc/scripts/adlc.mjs require $ARGUMENTS plan`. Stop if it fails. Make sure you're
   on a feature branch, not `master`.
2. Read `implementation-plan.md`. Work through **Slices** in order. For each slice:
   1. **write-tests**: write the `DT-xx` tests the plan lists for this slice.
   2. **verify-red**: run them and confirm they fail *for the right reason* (not a typo or an
      import error). Show the failure line.
   3. **write-impl**: write the smallest code that satisfies the tests and the ACs.
   4. **verify-green**: the slice's tests pass, and so do the existing specs touching the same
      area.
   5. **plan-compliance**: every `DT-xx` assigned to the slice now exists and passes, and every
      threat row's required test exists. One fix lap is allowed. If it still fails, **stop and
      report**. Don't improvise past the plan.
   6. **commit**: `<slug>: <slice> (DT-xx, …)`.
3. If the plan turns out wrong mid-build, stop. Propose the plan edit. The developer
   re-approves, which makes the gate fresh again. Then continue.
4. **Local review stack.** Ask the developer: run it now, or skip? If run, call `/adlc-review
   $ARGUMENTS` and fix blockers.
5. **Gate: developer review.** Summarise the commits, test results and review results. Stop.
   The developer runs `npm run adlc -- approve $ARGUMENTS code`. After that, offer to push and
   open the PR using `.github/pull_request_template.md`.
