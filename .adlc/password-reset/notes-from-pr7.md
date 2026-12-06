# Notes for the planning-lead (from reviewing PR #7)

PR #7 already contains a working implementation. These are the points found while reading it.
They are inputs for the plan's `## Threat Model` (stage 2), not decisions. The developer and PO
decide at the plan gate.

## What PR #7 already does well

- Reset tokens are stored as a SHA-256 hash; the raw token never touches the database.
- All SQL is parameterised.
- Expiry (30 min) and single use are enforced on the server, not only in the UI.
- Minimum password length is checked on the server too.

## Threats to cover (STRIDE)

| # | Threat | Where in PR #7 | Candidate mitigation | Test idea |
|---|---|---|---|---|
| T-1 | **Info disclosure: account enumeration.** `/api/auth/forgot-password` returns `devResetToken` only for registered emails, so the response body differs even though the message is the same. Conflicts with BR-1. | `server/index.mjs`, forgot-password handler | Depends on intent Q-1 | API test: response shape for known vs unknown email is identical |
| T-2 | **Tampering: token reuse race.** `consumePasswordResetToken` does `SELECT` and then `UPDATE used_at` in two statements. Two concurrent requests with the same token can both pass. Breaks BR-3. | `server/authRepository.mjs` | Single atomic `UPDATE … SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id` | Integration test: two parallel resets with one token → exactly one succeeds |
| T-3 | **Spoofing: old tokens stay valid.** Requesting a new reset doesn't invalidate earlier unexpired tokens for the same user. | `createPasswordResetToken` | Invalidate a user's open tokens when a new one is created, or after a successful reset | Integration test: token A, then token B; A is rejected |
| T-4 | **Elevation: sessions survive a reset.** Existing sessions stay signed in after the password changes. | not handled | Depends on intent Q-2 | UI/API test: session from before the reset is rejected afterwards |
| T-5 | **DoS / brute force: no rate limit** on either endpoint. Tokens are UUIDv4, so guessing is impractical, but forgot-password can be used to spam token rows. | both handlers | Training scope: probably accept and document. Otherwise a simple per-IP/per-email limit | Only if mitigated |

## Unrelated to reset, found on the way

- `POST /api/orders` trusts the client's `totalUsd` (pre-existing on `master`). That matters for
  the `promo-codes` intent, see its Q-1.
