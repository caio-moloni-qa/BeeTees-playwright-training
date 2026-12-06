# Acceptance suite: Hunger meter (intent: .adlc/hunger-meter/intent.md)
# Drafted by test-proposer, challenged by test-critic (2 rounds), 2026-12-06.
# Every scenario carries: one id, one disposition, one priority (+ reason), one layer.
# Gate: the SDET approves with `npm run adlc -- approve hunger-meter suite` (= qa:approved).

Feature: Hunger meter recommendations
  As a customer with no idea what to order
  I want to say how hungry I am and get menu suggestions
  So that I can decide faster

  Background:
    Given the seeded catalog is loaded from the content API
    And I am on the menu screen

  # priority: entry point; if missing the whole feature is unreachable, but there is a workaround (normal menu)
  @HM-01 @ready @P2 @ui
  Scenario: The entry button sits beside the category filter and opens the meter
    Then I see the category filter
    And I see the "Feeling hungry?" button in the same area
    When I click "Feeling hungry?"
    Then the hunger meter screen is shown

  # priority: core promise of the feature (AC-2), wrong picks mislead every user who opens it
  @HM-02 @ready @P1 @ui
  Scenario: The meter opens at the lowest level with the lightest quarter of the menu
    When I open the hunger meter
    Then the level reads "A little hungry"
    And I see one quarter of the catalog as suggestions
    And they are the lowest-calorie items on the menu

  # priority: core promise of the feature (AC-3)
  @HM-03 @ready @P1 @ui
  Scenario: Moving the meter to Starving swaps in the most caloric items
    Given I open the hunger meter
    When I move the meter to the highest level
    Then the level reads "Starving"
    And the suggestions are the highest-calorie quarter of the menu
    And none of the lowest-calorie items are shown

  # priority: keyboard access and intermediate labels; degraded but usable if broken
  @HM-04 @ready @P2 @ui
  Scenario: Each keyboard step moves the meter one level and relabels it
    Given I open the hunger meter
    When I press the right arrow on the meter once
    Then the level reads "Hungry"
    When I press the right arrow again
    Then the level reads "Very hungry"

  # priority: converts a suggestion into revenue (AC-4); broken = feature has no business value
  @HM-05 @ready @P1 @ui
  Scenario: A suggested item can be added to the cart like any other product
    Given I have a delivery location set to New York 10001
    And I open the hunger meter
    When I add the first suggestion to the cart and confirm the customizer
    Then the cart count is 1

  # priority: AC-4/BR-4: the location gate must not be bypassable from a new entry point
  # critic round 1: AC-4 says "identical behaviour" but only the happy path was covered
  @HM-07 @ready @P1 @ui
  Scenario: Adding a suggestion without a delivery location asks for one first
    Given I have no delivery location set
    And I open the hunger meter
    When I click add to cart on the first suggestion
    Then the location panel opens
    And the cart stays empty

  # priority: navigation back is cosmetic; the header still offers a way out
  @HM-06 @ready @P2 @ui
  Scenario: Back to menu returns to the product grid
    Given I open the hunger meter
    When I click "Back to menu"
    Then I see the product grid

  # priority: BR-2 is the rule that keeps suggestions correct over time
  # critic round 2: needs a catalog that differs from the seed; no recipe step can add or
  # remove products (no admin API), and editing the shared DB would break other suites.
  # needs-human: a disposable DB or a products admin endpoint. Until then BR-2 is covered by DT-02.
  @HM-08 @needs-human @P3 @integration
  Scenario: Suggestions follow the catalog when products change
    Given the catalog has 17 products instead of 16
    When I open the hunger meter
    Then every product appears under exactly one level
