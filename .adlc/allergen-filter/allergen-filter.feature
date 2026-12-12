# Acceptance suite: Dietary restriction filter (intent: .adlc/allergen-filter/intent.md)
# Drafted by test-proposer, challenged by test-critic (2 rounds), 2026-12-12.
# Every scenario carries: one id, one disposition, one priority (+ reason), one layer.
# Data: seeded catalog with the dietary table approved in implementation-plan.md:
#   Vegetarian + Lactose free + Gluten free: Doctor BT, Guaraná, Plain BT French Fries, BT Fries — Lemon Pepper
#   Vegetarian only: Chocolate Milkshake, Strawberry Milkshake (both in "Sides")
#   No dietary info (BR-6 = meets none): 4 burgers, 2 tenders packs, 4 combos
# Recipe: stage 4 (after the suite gate) will create catalog.recipe.json with totalProducts, the
# product ids per dietary tag, and expects Vegetarian = 6, Vegetarian + Lactose free = 4,
# Gluten free = 4. "Every product in the catalog" in the steps means totalProducts from that recipe.
# Intercepted catalogs (AL-16, AL-18): built by routing `**/api/content` in the browser, the same
# technique as playwright/tests/geocoding-store.spec.ts and password-reset.spec.ts. No shared DB edits.
# Load order: the app fetches the catalog once at boot and sets the locale on mount, so every
# scenario opens the menu screen itself, after its own setup (critic round 2).
# English UI labels expected (plan i18n): "Vegetarian", "Lactose free", "Gluten free".
# SDET confirms at the suite gate: the English strings "No products match the filters." (empty
# state) and "Clear filters" (button). The plan only fixes the Portuguese "Nenhum produto atende
# aos filtros." and "Limpar filtros".
# Gate: the SDET approves with `npm run adlc -- approve allergen-filter suite` (= qa:approved).

Feature: Dietary restriction filter on the menu
  As a customer with a dietary restriction
  I want to filter the menu by my restrictions
  So that I quickly find what I can eat

  # critic round 1: the session locale is pinned; AL-14 overrides it with a Brazilian delivery
  # critic round 2: "I am on the menu screen" moved out of the Background into each scenario, after
  # that scenario's own setup, so no scenario depends on an implicit reload
  Background:
    Given the seeded catalog is served by the content API
    And my session has no delivery location (US English)

  # priority: entry point (AC-1); without it the feature is unreachable, but every filter scenario below also fails loudly
  # critic round 1: "16 products" replaced by "every product in the catalog" (count comes from the recipe)
  @AL-01 @ready @P2 @ui
  Scenario: The three restrictions are offered as options I can turn on and off
    Given I am on the menu screen
    Then beside the category filter I see the restriction options "Vegetarian", "Lactose free" and "Gluten free"
    And none of them is selected
    When I select "Vegetarian"
    Then "Vegetarian" is shown as selected
    When I select "Vegetarian" again
    Then "Vegetarian" is shown as not selected
    And I see every product in the catalog

  # priority: the feature's core promise (AC-2, BR-2); a wrong list misleads every customer with a restriction
  @AL-02 @ready @P1 @ui
  Scenario: Vegetarian shows exactly the products marked vegetarian and no others
    Given I am on the menu screen
    When I select "Vegetarian"
    Then I see exactly 6 products
    And they are "Doctor BT", "Guaraná", "Plain BT French Fries", "BT Fries — Lemon Pepper", "Chocolate Milkshake" and "Strawberry Milkshake"
    And no burger, tenders pack or combo is shown

  # priority: core promise (AC-3, BR-2); "all selected restrictions" must not degrade into "any of them"
  @AL-03 @ready @P1 @ui
  Scenario: Two restrictions show only the products that meet both
    Given I am on the menu screen
    When I select "Vegetarian"
    And I select "Lactose free"
    Then I see exactly 4 products
    And they are "Doctor BT", "Guaraná", "Plain BT French Fries" and "BT Fries — Lemon Pepper"
    And neither milkshake is shown
    When I select "Lactose free" again to turn it off
    Then I see exactly 6 products again

  # priority: food safety (AC-4, hazard H-3); a burger listed as gluten free could harm a celiac customer
  # critic round 1: empty-state text pinned, and the old category message must not show
  @AL-04 @ready @P1 @ui
  Scenario: Burgers plus Gluten free finds nothing and offers to clear the filters
    Given I am on the menu screen
    When I choose the category "Burgers"
    And I select "Gluten free"
    Then I see no products
    And I see the message "No products match the filters." and not "No items in this category yet."
    And I see a "Clear filters" button

  # priority: recovery path for AC-4/AC-6; broken = customer stuck on an empty menu, with a manual workaround
  # critic round 1: split; this scenario keeps only what holds under either PO decision. The
  # category/search reset moved to AL-17 (blocked on the PO). Reset to the full menu is asserted
  # from "All" so it does not depend on that decision.
  @AL-05 @ready @P2 @ui
  Scenario: Clear filters turns off every restriction and removes the empty state
    Given I am on the menu screen
    And I chose the category "Burgers"
    And I selected "Gluten free"
    When I click "Clear filters"
    Then no restriction is selected
    And the message "No products match the filters." is gone
    When I choose the category "All"
    Then I see every product in the catalog

  # priority: AC-6 and the "no restriction selected" half of BR-6; products without info must not vanish from the plain menu
  # critic round 1: "16 products" replaced by "every product in the catalog"
  @AL-06 @ready @P2 @ui
  Scenario: Turning off every restriction restores the full menu, including products without dietary info
    Given I am on the menu screen
    And I selected "Vegetarian" and "Gluten free"
    When I turn off "Vegetarian" and "Gluten free"
    Then I see every product in the catalog
    And "Cheeseburguer" and "Pack of tenders" are shown without any restriction badge

  # priority: core promise (AC-5, BR-4); the badge is how the customer reads the info on each card
  @AL-07 @ready @P1 @ui
  Scenario: Each card shows one badge per restriction the product meets
    Given I am on the menu screen
    Then the "Doctor BT" card shows the badges "Vegetarian", "Lactose free" and "Gluten free"
    And the "Plain BT French Fries" card shows the badges "Vegetarian", "Lactose free" and "Gluten free"
    And the "Chocolate Milkshake" card shows only the badge "Vegetarian"
    And the "Cheeseburguer" card shows no restriction badge

  # priority: food safety (BR-6, hazard H-1); a product with no info must never be offered as safe
  # critic round 1: exact expected set per restriction, and the products without info are named
  @AL-08 @ready @P1 @ui
  Scenario: Each restriction alone shows its exact set and none of the products without dietary info
    Given I am on the menu screen
    When I select only "Vegetarian"
    Then I see exactly "Doctor BT", "Guaraná", "Plain BT French Fries", "BT Fries — Lemon Pepper", "Chocolate Milkshake" and "Strawberry Milkshake"
    And none of the products without dietary info is shown: "Cheeseburguer", "Pack of tenders" and "Tenders + Drink"
    When I select only "Lactose free"
    Then I see exactly "Doctor BT", "Guaraná", "Plain BT French Fries" and "BT Fries — Lemon Pepper"
    And none of the products without dietary info is shown: "Cheeseburguer", "Pack of tenders" and "Tenders + Drink"
    When I select only "Gluten free"
    Then I see exactly "Doctor BT", "Guaraná", "Plain BT French Fries" and "BT Fries — Lemon Pepper"
    And none of the products without dietary info is shown: "Cheeseburguer", "Pack of tenders" and "Tenders + Drink"

  # priority: food safety (BR-4 vs BR-2, hazard H-4); a badge that disagrees with the filter or the data gives false assurance
  # critic round 1: the expected set comes from the content API, not from the screen itself, and an
  # empty badge set can no longer pass vacuously
  @AL-09 @ready @P1 @ui
  Scenario: Filter results and badges both match the restrictions declared in the menu data
    Given I read from the menu content which products declare each restriction
    And I am on the menu screen
    Then each restriction badge appears on at least one product in the full menu
    And the products carrying each badge are exactly those that declare that restriction
    When I select only "Vegetarian"
    Then the products shown are exactly those that declare vegetarian
    When I select only "Lactose free"
    Then the products shown are exactly those that declare lactose free
    When I select only "Gluten free"
    Then the products shown are exactly those that declare gluten free

  # priority: food safety (BR-7, hazard H-3); a combo must not inherit "gluten free" from the fries inside it
  # critic round 1: added the milkshake combo under Vegetarian; the positive side of BR-7 (a combo
  # declaring its own restriction) is covered by AL-18 on an intercepted catalog
  @AL-10 @ready @P1 @ui
  Scenario: A combo does not inherit restrictions from the items it contains
    Given I am on the menu screen
    When I select "Gluten free"
    Then I see exactly 4 products: "Doctor BT", "Guaraná", "Plain BT French Fries" and "BT Fries — Lemon Pepper"
    And the combo "Cheeseburguer Bacon + Plain Fries" is not shown
    And the combo "Tenders + Drink" is not shown
    When I select only "Vegetarian"
    Then the combo "Spicy Tenders + Chocolate Milkshake" is not shown
    When I turn off every restriction
    Then no combo card shows a restriction badge

  # priority: BR-3 secondary behaviour; a wrong intersection shows too much or too little, but each filter alone still works
  @AL-11 @ready @P2 @ui
  Scenario: Restrictions combine with the category and the search
    Given I am on the menu screen
    When I choose the category "Sides"
    And I select "Vegetarian"
    Then I see exactly the 2 fries and the 2 milkshakes
    When I select "Lactose free"
    Then I see only "Plain BT French Fries" and "BT Fries — Lemon Pepper"
    When I search for "lemon"
    Then I see only "BT Fries — Lemon Pepper"

  # priority: BR-3 edge; the empty state must also appear when the search, not the category, empties the list
  # critic round 1: empty-state text pinned, and the old category message must not show
  @AL-12 @ready @P3 @ui
  Scenario: A search that no restricted product matches shows the empty state
    Given I am on the menu screen
    When I select "Vegetarian"
    And I search for "burger"
    Then I see no products
    And I see the message "No products match the filters." and not "No items in this category yet."
    And I see a "Clear filters" button

  # priority: BR-5 secondary behaviour; remembering the choice is out of scope, a sticky filter would hide products
  # critic round 1: "16 products" replaced by "every product in the catalog"
  @AL-13 @ready @P2 @ui
  Scenario: The restriction choice is not remembered after a reload
    Given I am on the menu screen
    And I selected "Vegetarian"
    When I reload the page
    Then I see every product in the catalog
    And no restriction is selected

  # priority: locale polish; Brazilian customers must read the restrictions in Portuguese
  # critic round 1: the Brazilian delivery explicitly overrides the Background's US English session
  # critic round 2: the menu screen is opened after the Brazilian delivery is set (locale is set on mount)
  @AL-14 @ready @P3 @ui
  Scenario: Restriction labels, badges and empty state follow the Brazilian locale
    Given my session has a delivery location in Brazil instead of none
    And I am on the menu screen
    Then I see the restriction options "Vegetariano", "Sem lactose" and "Sem glúten"
    And the "Doctor BT" card shows the badges "Vegetariano", "Sem lactose" and "Sem glúten"
    When I choose the category "Hambúrgueres"
    And I select "Sem glúten"
    Then I see the message "Nenhum produto atende aos filtros."
    And I see a "Limpar filtros" button

  # priority: BR-1 and hazard H-1 at the data source; the screen can only be as right as the menu data it reads
  @AL-15 @ready @P2 @api
  Scenario: The menu data declares the restrictions each product meets
    When I request the menu content
    Then every product carries a list of dietary restrictions
    And every value in those lists is one of vegetarian, lactose free or gluten free
    And "Cheeseburguer" carries an empty list
    And "Doctor BT" carries vegetarian, lactose free and gluten free
    And no burger, tenders pack or combo carries gluten free

  # priority: BR-1 (info comes from the menu data, not fixed on screen); broken = data changes never reach customers
  # critic round 1: was @needs-human @P3 @integration; now built on an intercepted menu content
  # response, so it needs no admin API and no shared DB edit
  # critic round 2: the menu screen is opened after the menu data is changed (catalog is fetched at boot)
  @AL-16 @ready @P2 @ui
  Scenario: The filter and badges follow the menu data, not values fixed on screen
    Given the menu data marks "Cheeseburguer" as gluten free
    And I am on the menu screen
    When I select "Gluten free"
    Then "Cheeseburguer" is shown
    And the "Cheeseburguer" card shows the badge "Gluten free"

  # priority: secondary recovery behaviour; a leftover category or search after Clear filters makes the customer think products are missing, and there is a manual workaround
  # critic round 1: split from AL-05; the category/search half depends on the open plan question
  # critic round 2: priority reason reworded
  # blocked: 2026-12-12 awaiting PO decision on scope of "Clear filters" (implementation-plan.md, Riscos)
  @AL-17 @blocked @P2 @ui
  Scenario: Clear filters also resets the category to All and empties the search
    Given I am on the menu screen
    And I chose the category "Burgers"
    And I searched for "cheese"
    And I selected "Gluten free"
    When I click "Clear filters"
    Then the category "All" is selected
    And the search is empty
    And I see every product in the catalog

  # priority: food safety (hazards H-1, H-2); malformed or misspelled data must never become a "safe" badge
  # critic round 1: new; covers absent/null/non-list/misspelled values end to end, and the positive
  # side of BR-7 (a combo that declares its own restriction)
  # critic round 2: menu screen opened after the data change; exact sets per restriction on the
  # changed catalog; "Tenders + Drink" must not show under Gluten free or Vegetarian (BR-7); table realigned
  # The Guaraná row (the text "gluten_free", not a list) guards against the false positive of a
  # substring `includes` on a string, which would wrongly accept it as gluten free.
  @AL-18 @ready @P1 @ui
  Scenario: Missing or malformed dietary data never counts as meeting a restriction, while a combo's own declaration does
    Given the menu data is changed so that
      | product               | dietary                          |
      | Doctor BT             | null                             |
      | Guaraná               | the text "gluten_free"           |
      | Plain BT French Fries | "gluten-free" and "GLUTEN_FREE"  |
      | Pack of tenders       | no dietary entry at all          |
      | Tenders + Drink       | lactose free                     |
    And I am on the menu screen
    Then "Doctor BT", "Guaraná", "Plain BT French Fries" and "Pack of tenders" show no restriction badge
    When I select only "Vegetarian"
    Then I see exactly "BT Fries — Lemon Pepper", "Chocolate Milkshake" and "Strawberry Milkshake"
    And "Tenders + Drink" is not shown
    When I select only "Lactose free"
    Then I see exactly "BT Fries — Lemon Pepper" and "Tenders + Drink"
    And the combo "Tenders + Drink" shows the badge "Lactose free"
    When I select only "Gluten free"
    Then I see exactly "BT Fries — Lemon Pepper"
    And "Tenders + Drink" is not shown
    When I turn off every restriction
    Then "Doctor BT", "Guaraná", "Plain BT French Fries" and "Pack of tenders" are all shown
