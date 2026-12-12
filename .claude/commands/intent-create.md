---
description: "ADLC stage 1: write a feature intent (problem, outcome, numbered ACs) in .adlc/<slug>/"
argument-hint: "<short description of the feature>"
---

You are drafting an **intent**, the single source of truth every later ADLC stage links back to.

Request: $ARGUMENTS

1. Pick a kebab-case `slug` and a 2–4 letter uppercase scenario id prefix (e.g. `HM`). Run
   `node .adlc/scripts/adlc.mjs init <slug> "<Title>"`.
2. Read `.adlc/templates/intent.md` and the parts of the app the request touches (`src/`,
   `server/`, README "App Capabilities"). Ask the user, in **one** AskUserQuestion round, only
   what you can't infer: the persona, a business rule, or scope edges.
3. Write `.adlc/<slug>/intent.md` from the template. ACs are numbered `AC-n` and written as
   observable Given/When/Then. Each one must be testable from the UI or API. Business rules
   are `BR-n`. Out of scope is explicit.
4. Optional: offer to run the `test-proposer` agent in **early draft** mode to sketch scenarios
   from the ACs. It writes `.adlc/<slug>/early-scenarios.md`. That doesn't block anything and
   isn't the acceptance suite.
5. If anything needs a PO decision, list it in the intent under `## Open questions for the PO`
   (`Q-n`, each with lettered options and what each option changes in the plan).
6. **Mirror the intent as a GitHub issue** with `gh issue create --label adlc:intent`. The
   body holds the problem, outcome, ACs, a link to `intent.md` as the source of truth, and the
   ADLC checklist (see issues #14–#17). Write the issue link into the intent's `## Links`.
   **Post the open questions as the issue's first comment.** The discussion happens there, and
   the answers are written back into `intent.md`. If the intent is also in a PR, link the issue
   from the PR.
7. Stop. Show `node .adlc/scripts/adlc.mjs status <slug>` and tell the user that the PO signs
   off with `npm run adlc -- approve <slug> intent` **in their own terminal**. You never run it.
