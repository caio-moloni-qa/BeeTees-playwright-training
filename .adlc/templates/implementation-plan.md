# Implementation plan — <Title>

**Intent:** `intent.md` · **Status:** draft (approval is recorded by the harness, not in this file)

## Summary

<2–4 sentences: the approach and why it is the simplest one that meets every AC.>

## AC coverage

| AC | How the change satisfies it | Proven by (test id below) |
|---|---|---|
| AC-1 | | DT-01 |

## Changes

| Area | File(s) | Change |
|---|---|---|
| UI | `src/...` | |
| API | `server/...` | |
| Data | `database/...` | |

## Slices (built in order, each test-first)

1. **<slice>** — tests: DT-01, DT-02 · files: …
2. …

## Threat Model

<!-- Required when the change touches auth, sessions, cookies, user input that reaches
     the server/DB, orders/payment, or third-party calls (geocode, ViaCEP). Otherwise write
     "Not required — <reason>". Every threat scenario needs a DT-xx test in the Test Plan. -->

| # | Threat (STRIDE) | Asset / entry point | Mitigation | Required test |
|---|---|---|---|---|
| T-1 | | | | DT-0x |

## Test Plan (developer)

<!-- What the code must prove from the inside. The STG-style acceptance suite is a
     separate artifact (`<slug>.feature`) owned by QE. -->

| Id | Layer | What it proves | Traces to |
|---|---|---|---|
| DT-01 | unit / integration / ui | | AC-1 |

## Risks & open questions

- …
