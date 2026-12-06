# Acceptance suite: Password reset (intent: .adlc/password-reset/intent.md)
# Drafted by test-proposer, challenged by test-critic (2 rounds), 2026-12-06.
# Data: resetting changes the account, so each scenario signs up its own throwaway user via the
# API in its setup (unique email per test). No shared mutable account, so no fixture to go stale.
# The token is read from the dev-only outbox (BR-5); the app runs with ADLC_DEV_ROUTES=1 in CI/STG.

Feature: Password reset
  As a user who forgot my password
  I want to request a reset and choose a new password myself
  So that I get back into my account without contacting support

  # priority: account access is P0; this is the entry point of the flow
  @PW-01 @ready @P0 @ui
  Scenario: A registered user requests a reset and gets the confirmation
    Given a registered user
    When they request a password reset with their email
    Then they see the message that a reset link has been sent

  # priority: privacy rule BR-1; a difference here leaks which emails have accounts
  # critic round 1: checking only the on-screen text misses a difference in the API response body
  @PW-02 @ready @P0 @api
  Scenario: An unknown email gets exactly the same response as a registered one
    Given a registered user
    When a reset is requested for their email and for an unregistered email
    Then both responses have the same status, fields and message
    And neither response contains a token

  # priority: the core promise (AC-3); a reset that doesn't take effect locks the user out
  @PW-03 @ready @P0 @ui
  Scenario: A valid token sets a new password that works, and the old one stops working
    Given a registered user requested a reset
    And they took the token from the dev outbox
    When they set a new password with that token
    Then they can sign in with the new password
    And they can no longer sign in with the old password

  # priority: BR-5 revised by Q-1 (b); a token on screen reopens the enumeration leak
  # critic round 1: added after the PO decision. Nothing checked that the token stays off-screen
  @PW-12 @ready @P1 @ui
  Scenario: The reset screens never show the token
    Given a registered user
    When they request a password reset with their email
    Then no token-shaped value appears anywhere on the page

  # priority: BR-6 (Q-2); an attacker's session must not survive the owner's reset
  @PW-09 @ready @P1 @api
  Scenario: A reset signs the user out of sessions opened before it
    Given a registered user is signed in on another device
    When they reset their password
    Then the session on the other device is no longer signed in

  # priority: single use (BR-3); a reusable link is a standing backdoor
  @PW-04 @ready @P1 @api
  Scenario: A token that was already used is rejected
    Given a registered user reset their password with a token
    When the same token is used again
    Then the reset is refused with the "invalid or expired" message

  # priority: expiry (BR-2)
  @PW-05 @ready @P1 @api
  Scenario: An expired token is rejected
    Given a registered user has a reset token
    And the token has expired
    When they try to reset with it
    Then the reset is refused with the "invalid or expired" message

  # priority: only the latest link should work; older ones could be in an attacker's hands
  # critic round 2: came from threat T-3 in the plan; the intent implies it ("the link")
  @PW-10 @ready @P1 @api
  Scenario: Requesting a new link invalidates the previous one
    Given a registered user requested a reset twice
    When they use the first token
    Then the reset is refused
    And the second token still works

  # priority: BR-4, same rule as sign-up
  @PW-08 @ready @P1 @api
  Scenario: A new password shorter than 8 characters is rejected
    Given a registered user has a valid reset token
    When they choose a 7-character password
    Then the reset is refused with the minimum-length message
    And the token is still usable

  # priority: client-side guard (AC-5); the server also rejects it
  @PW-06 @ready @P2 @ui
  Scenario: An empty token is caught before any request
    Given I am on the reset password screen
    When I submit with an empty token
    Then I see an error asking for the token
    And no request was sent to the server

  # priority: client-side guard (AC-6)
  @PW-07 @ready @P2 @ui
  Scenario: Mismatched password confirmation is caught before any request
    Given I am on the reset password screen with a token
    When the confirmation doesn't match the new password
    Then I see the "passwords don't match" error
    And no request was sent to the server

  # priority: T-6; the outbox must not exist in production
  # critic round 2: CI and STG run with ADLC_DEV_ROUTES=1, so no acceptance run can see the
  # outbox switched off. needs-human: an environment without dev routes. Covered by DT-07 until then.
  @PW-11 @needs-human @P1 @api
  Scenario: The dev outbox does not exist when dev routes are disabled
    Given the app runs without development routes enabled
    When the dev outbox is requested
    Then the response is 404
