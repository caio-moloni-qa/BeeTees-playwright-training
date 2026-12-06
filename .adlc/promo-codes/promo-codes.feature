# Acceptance suite: Promo codes at checkout (intent: .adlc/promo-codes/intent.md)
# Drafted by test-proposer, challenged by test-critic (2 rounds), 2026-12-06.
# Codes used (fixed in server/promoCodes.mjs per the plan): WELCOME10 (10 %), SAVE5 ($5, min $15),
# BEETEES2024 (expired). Data: seeded catalog + a delivery location; PC-10 also needs the seeded
# demo user signed in (recipe, stage 4).

Feature: Promo codes at checkout
  As a customer finishing an order
  I want to apply a discount code to pay less
  So that I know right away whether my code works for this cart

  Background:
    Given I have a delivery location set
    And I have one Cheeseburguer in the cart
    And I am on the checkout page

  # priority: the feature's core promise; a wrong total charges the customer the wrong amount
  @PC-01 @ready @P1 @ui
  Scenario: A valid percentage code recalculates the total and confirms the code
    When I apply the code "WELCOME10"
    Then I see a confirmation showing "WELCOME10"
    And the order summary shows a discount of 10 % of the item subtotal
    And the total is lowered by that discount

  # priority: money rule; tip and donation must never be discounted (BR-2)
  # critic round 1: "total is recalculated" alone would pass even if the tip were discounted
  @PC-08 @ready @P1 @ui
  Scenario: A percentage code discounts the items only, not the tip or the donation
    Given I chose a 15 % tip and a $2 donation
    When I apply the code "WELCOME10"
    Then the discount equals 10 % of the item subtotal
    And the tip and the donation amounts are unchanged

  # priority: Q-1 (b) is a security decision; the stored total must not trust the browser
  # critic round 1: the PO's decision had no acceptance scenario, only developer tests
  @PC-10 @ready @P1 @api
  Scenario: An order posted with a tampered total is saved at the real total
    Given I am signed in as the demo customer
    When an order for one Cheeseburguer with "WELCOME10" is posted with a total of $0.01
    Then the saved order's total is the catalog price minus 10 %
    And the saved order records the code "WELCOME10"

  # priority: common mistake path; misleading feedback costs trust, not money
  @PC-02 @ready @P2 @ui
  Scenario: An unknown code shows a clear error and keeps the total
    When I apply the code "NOPE123"
    Then I see the "invalid code" message
    And the total is unchanged

  # priority: AC-3 requires a message distinct from "invalid"
  @PC-03 @ready @P2 @ui
  Scenario: An expired code gets its own message
    When I apply the code "BEETEES2024"
    Then I see the "expired code" message
    And it is different from the "invalid code" message
    And the total is unchanged

  # priority: tells the customer how to qualify instead of a dead end (BR-3)
  @PC-04 @ready @P2 @ui
  Scenario: A fixed-amount code below its minimum states the minimum
    When I apply the code "SAVE5"
    Then I see an error that states the $15.00 minimum
    And the total is unchanged

  # priority: undo path for AC-5/BR-6; broken = customer stuck with a code
  @PC-05 @ready @P2 @ui
  Scenario: Removing an applied code restores the total and frees the field
    Given I applied the code "WELCOME10"
    When I remove the code
    Then the total returns to its original value
    And I can type a new code

  # priority: BR-1; customers type codes in any case
  @PC-07 @ready @P2 @ui
  Scenario: Codes are not case-sensitive
    When I apply the code " welcome10 "
    Then I see a confirmation showing "WELCOME10"

  # priority: BR-5 edge; prevents stacking but rarely hit
  @PC-11 @ready @P3 @ui
  Scenario: Only one code can be applied at a time
    Given I applied the code "WELCOME10"
    Then there is no field to type a second code until I remove the first

  # priority: small UX guard (AC-6)
  @PC-06 @ready @P3 @ui
  Scenario: The apply button is disabled while the field is empty
    Then the apply button is disabled
    When I type "   "
    Then the apply button is still disabled

  # priority: BR-4 (total never negative)
  # critic round 2: the only fixed code, SAVE5, needs $15 to apply, so no real cart can make a
  # fixed discount exceed the total. Codes are fixed in the app (out of scope to add one).
  # needs-human: a fixed code without a minimum, or a test-only code. Covered by DT-03 until then.
  @PC-09 @needs-human @P3 @ui
  Scenario: A fixed discount larger than the order never makes the total negative
    Given a fixed code worth more than my order applies
    Then the total is $0.00
