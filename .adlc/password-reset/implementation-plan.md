# Implementation plan — Password reset

**Intent:** [`intent.md`](intent.md) · **Status:** draft (approval is recorded by the harness)
**Assumes Q-1 = (b) and Q-2 = yes.** These are the recommended options, posted on PR #10.
The token never appears in the UI or in an API response; it goes to a dev-only outbox. A
successful reset signs the user out everywhere. Approving this plan confirms both. Inputs:
[`notes-from-pr7.md`](notes-from-pr7.md).

## Summary

Server-side reset tokens, stored as hashes, with 30-minute expiry and single use enforced
atomically in SQL. `POST /api/auth/forgot-password` answers identically for every syntactically
valid email. Since there is no mail service, the raw token is written to an in-memory
**dev outbox**, readable at `GET /api/dev/outbox` only when `ADLC_DEV_ROUTES=1`. That stands in
for the inbox, for people and for tests. `POST /api/auth/reset-password` consumes the token,
sets the new password and drops every session of that user. PR #7/#5 is reference only. Its
hashing and parameterised SQL are kept, and the gaps T-1 to T-4 below are closed.

## AC coverage

| AC / BR | How the change satisfies it | Proven by |
|---|---|---|
| BR-1, AC-1, AC-2 | Same status, body and timing path for known and unknown emails; the token never leaves the server except via the dev outbox | DT-01, DT-10 |
| BR-2 | `expires_at = now() + 30 min`; consume checks `expires_at > now()` in the same statement | DT-05 |
| BR-3, AC-4 | Atomic `UPDATE … WHERE used_at IS NULL AND expires_at > now() RETURNING user_id` | DT-02, DT-03 |
| BR-4 | Server rejects new passwords shorter than 8 (same rule as sign-up) | DT-08 |
| BR-5 (revised by Q-1 b) | Dev outbox page/route, only when `ADLC_DEV_ROUTES=1`, clearly labelled as dev-only | DT-07, DT-10 |
| AC-3 | After reset, new password signs in and old one fails | DT-06 |
| AC-5, AC-6 | Client-side checks before any request | DT-09 |
| Q-2 | All sessions of the user are signed out after a reset | DT-06 |

## Changes

| Area | File(s) | Change |
|---|---|---|
| Schema | `database/schema.sql` | `password_reset_tokens (id, user_id → users ON DELETE CASCADE, token_hash UNIQUE, expires_at, used_at, created_at)` |
| Repository | `server/authRepository.mjs` | `findUserByEmail`, `createPasswordResetToken` (invalidates the user's open tokens first), `consumePasswordResetToken` (single atomic UPDATE), `updateUserPassword` |
| API | `server/index.mjs` | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` (then `signOutUserEverywhere(userId)` over the `sessions` Map) |
| Dev routes | `server/devRoutes.mjs` (new) | `devRoutesEnabled(env)`. Outbox `GET /api/dev/outbox?email=` (latest token per email, in memory) and `POST /api/dev/reset-tokens/expire?email=` for DT-05. Both 404 unless enabled |
| UI | `src/components/Auth/ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx` (new), `LoginPage.tsx` link, `src/api/authApi.ts`, `uiStore` views | Forms with client validation. In dev, a "Dev outbox" link (hidden when the route answers 404) |
| i18n | `translations.json`, `locale.ts` | EN/PT strings |
| CI / env | `pr-validation.yml`, `verify-stg.yml`, `README.md` | Start the app with `ADLC_DEV_ROUTES=1` for tests; document that it must never be set in production |

## Slices (built in order, each test-first)

1. **Token store**: DT-02 to DT-05. Schema, repository, endpoints without UI, dev routes.
2. **Gate and enumeration**: DT-01, DT-07, DT-08.
3. **Session sign-out**: DT-06.
4. **UI**: DT-09, DT-10.

## Threat Model

| # | Threat (STRIDE) | Asset / entry point | Mitigation | Required test |
|---|---|---|---|---|
| T-1 | Info disclosure: account enumeration through forgot-password | `/api/auth/forgot-password` | Identical response for known and unknown emails; token only in the dev outbox | DT-01 |
| T-2 | Tampering: token reused by two concurrent requests (SELECT then UPDATE race in PR #7) | `consumePasswordResetToken` | One atomic `UPDATE … RETURNING` | DT-03 |
| T-3 | Spoofing: an older token stays valid after a new request | `createPasswordResetToken` | Mark the user's open tokens used before inserting a new one | DT-04 |
| T-4 | Elevation: sessions opened before the reset (e.g. an attacker's) survive it | `sessions` Map | `signOutUserEverywhere(userId)` after a successful reset | DT-06 |
| T-5 | DoS / brute force: no rate limit | both endpoints | **Accepted for training.** Tokens are 122-bit UUIDv4; documented as a known gap | — |
| T-6 | Info disclosure: dev outbox reachable outside development | `/api/dev/*` | `devRoutesEnabled` requires `ADLC_DEV_ROUTES=1` exactly; default off | DT-07 |

## Test Plan (developer)

| Id | Layer | What it proves | Traces to |
|---|---|---|---|
| DT-01 | api | Forgot-password for a registered and an unregistered email returns the same status, keys and message, with no token in either | T-1, BR-1, AC-2 |
| DT-02 | api | A token resets once; reusing it → 400 "invalid or expired" | BR-3, AC-4 |
| DT-03 | api | Two parallel resets with the same token → exactly one 200 | T-2 |
| DT-04 | api | Request A, then B → A is rejected, B works | T-3 |
| DT-05 | api | A token expired through the dev route → 400 | BR-2, AC-4 |
| DT-06 | api | After a reset, the new password signs in, the old one fails, and a session opened before the reset gets 401 on `/api/auth/me` | AC-3, Q-2, T-4 |
| DT-07 | unit | `devRoutesEnabled` is true only for `ADLC_DEV_ROUTES === "1"` (unset, `"0"`, `"true"`, `"yes"` → false) | T-6 |
| DT-08 | api | New password of 7 characters → 400; of 8 → 200 | BR-4 |
| DT-09 | ui | Empty token or mismatched confirmation shows the error and sends no request (asserted with `page.route`) | AC-5, AC-6 |
| DT-10 | ui | Full flow: forgot → confirmation → dev outbox → reset → sign in with the new password | AC-1, AC-3 |

API tests live in `playwright/tests/api/`. The registered user for DT-01/06 comes from a recipe
(stage 4: sign-up is a write, so the SDET approves it once). Tests read it with `adlcFixture`.

## Risks & open questions

- **Pre-existing, out of scope:** login reuses the existing session id instead of issuing a new
  one (session fixation, `server/index.mjs` login handler). Worth its own intent.
- `sessions` is in memory, so a server restart already signs everyone out. Sign-out-everywhere
  has nothing to persist.
- The dev outbox is the only way a human gets a token in this app. The README must say that
  clearly, and that it is not a delivery mechanism.
