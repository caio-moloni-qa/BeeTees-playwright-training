# Password reset

**Type:** Feature
**Slug:** `password-reset` · **Scenario id prefix:** `PW`
**Author:** Bernardo Meine (requirements), brought into ADLC 2026-12-06
**Source:** `REQUIREMENTS.md` on PR #7 (`release/Bernardo`), pt-BR

## Problem

A customer who forgets their password has no way back into their account without contacting
support, so they lose their order history and saved details, or they create a duplicate account.

## Outcome

A customer can request a reset and choose a new password on their own, safely, in a few minutes.

**User story:** As a user who forgot my password, I want to request a reset and choose a new
password myself, without contacting support.

## Business rules

- **BR-1** For privacy, the confirmation after requesting a reset is always the same, whether or
  not an account exists for that email. The application never reveals whether an email is
  registered.
- **BR-2** The reset link expires 30 minutes after it is created.
- **BR-3** A link can be used only once. Using it again is treated as invalid.
- **BR-4** The new password follows the same minimum rule as sign-up (8 characters or more).
- **BR-5** *Training environment note:* there is no real email service, so the reset token is
  delivered to a **dev-only outbox**, never shown on the reset screens or returned by the reset
  API. The outbox exists only when development routes are explicitly enabled, and it must never
  be enabled in production. *(Revised 2026-12-06 by Q-1 = b.)*
- **BR-6** A successful reset signs the user out of every session. *(Added 2026-12-06 by
  Q-2 = yes.)*

## Acceptance criteria

- **AC-1** Given I'm a registered user, when I request a reset with my email, then I get a
  confirmation that a link was sent.
- **AC-2** Given an email that isn't registered, when I request a reset, then I get exactly the
  same confirmation, with no sign that the account doesn't exist.
- **AC-3** Given a valid, unexpired link, when I set a new password, then I can sign in with the
  new password and can no longer sign in with the old one.
- **AC-4** Given an expired or already-used link, when I try to reset, then I see a message that
  the link is invalid or expired.
- **AC-5** Given I leave the token field empty, when I submit, then I see an error asking for the
  token before any call to the server.
- **AC-6** Given the password confirmation doesn't match the new password, then I see a
  "passwords don't match" error before any call to the server.

## Out of scope

- Sending real email.
- A security notification telling the user their password changed.
- History or audit of reset attempts.

## PO decisions (were open questions; confirmed at the plan gate, 2026-12-06)

> **Q-1 → (b)** The token never appears in the UI. It goes to a dev-only outbox (BR-5 revised).
> **Q-2 → yes** A reset signs the user out everywhere (BR-6).

- **Q-1 BR-5 contradicts BR-1 and AC-2.** If the token is shown only when the account exists,
  the screen itself reveals which emails are registered. PR #7's code says as much in a comment.
  Options: (a) show a token-shaped value for unknown emails too, one that can never be used;
  (b) never show the token in the UI, and have tests read it from a test-only channel (a
  recipe/fixture through a dev-only route that is off outside development); (c) accept the
  leak as a training-only exception and write it into BR-5. The acceptance suite can't be
  written until this is decided, because AC-2 tests exactly this.
- **Q-2 Existing sessions.** Should a successful reset sign out other sessions of the same user?
  It isn't stated. It's common practice, and it changes the threat model.

## Links

- Prior implementation (reference only, not merged): PR #7, `server/authRepository.mjs`
  (`createPasswordResetToken`, `consumePasswordResetToken`), `server/index.mjs`
  (`/api/auth/forgot-password`, `/api/auth/reset-password`), `src/components/Auth/*Password*`,
  `playwright/tests/password-reset.spec.ts`
- Planning notes from reviewing PR #7: [`notes-from-pr7.md`](notes-from-pr7.md)
