---
description: "ADLC local review stack: security → privacy → docs → plan completeness → intent compliance → coverage → test status"
argument-hint: "<slug>"
---

Slug: $ARGUMENTS. Diff under review: `git diff master...HEAD`.

Run these in order and collect findings as **blocker** or **advisory**:

1. **Security**: the `security-reviewer` agent. A threat-model row with no passing test is a
   blocker.
2. **Privacy**: no real customer data, emails, tokens or `.env` values in the code, tests,
   recipes, fixtures committed to git, or `.adlc/`. Check `git ls-files playwright/.fixtures`
   is empty.
3. **Documentation**: README "Testing" spec table and "App Capabilities" are updated if the
   change adds a spec or a capability.
4. **Plan completeness**: every slice, file and `DT-xx` in `implementation-plan.md` is done or
   explicitly deferred.
5. **Intent compliance**: the `intent-reviewer` agent. Each AC/BR is met, nothing out of scope
   was built.
6. **Quality coverage** (advisory): `node .adlc/scripts/adlc.mjs check $ARGUMENTS`.
7. **Intent test status**: `node .adlc/scripts/adlc.mjs status $ARGUMENTS`.

Report a single table: step · result · findings (file:line). Blockers first.
