import type { Locator, Page } from "@playwright/test";
import { CARD } from "../data/testData";

export class CheckoutPage {
  readonly pageRoot: Locator;
  readonly title: Locator;
  readonly backToShop: Locator;
  readonly name: Locator;
  readonly email: Locator;
  readonly cardName: Locator;
  readonly cardNumber: Locator;
  readonly cardExpiry: Locator;
  readonly cardCvc: Locator;
  readonly storeName: Locator;
  readonly placeOrder: Locator;
  readonly subtotal: Locator;
  readonly total: Locator;
  readonly tipAmount: Locator;
  readonly donationAmount: Locator;
  readonly discountAmount: Locator;
  readonly promoInput: Locator;
  readonly promoApply: Locator;
  readonly promoApplied: Locator;
  readonly promoRemove: Locator;
  readonly promoError: Locator;

  constructor(private readonly page: Page) {
    this.pageRoot = page.getByTestId("checkout-page");
    // The page title is the only h2; section headings (Your details, Payment, …) are h6.
    this.title = this.pageRoot.getByRole("heading", { level: 2 });
    this.backToShop = page.getByTestId("back-to-shop");
    this.name = page.getByTestId("checkout-name");
    this.email = page.getByTestId("checkout-email");
    this.cardName = page.getByTestId("checkout-card-name");
    this.cardNumber = page.getByTestId("checkout-card-number");
    this.cardExpiry = page.getByTestId("checkout-card-expiry");
    this.cardCvc = page.getByTestId("checkout-card-cvc");
    this.storeName = page.getByTestId("checkout-store-name");
    this.placeOrder = page.getByTestId("place-order");
    this.subtotal = page.getByTestId("checkout-subtotal");
    this.total = page.getByTestId("checkout-total").locator("strong");
    this.tipAmount = page.getByTestId("checkout-tip-amount").locator("p").last();
    this.donationAmount = page.getByTestId("checkout-donation-amount").locator("p").last();
    this.discountAmount = page.getByTestId("checkout-discount-amount").locator("p").last();
    this.promoInput = page.getByTestId("promo-code-input");
    this.promoApply = page.getByTestId("promo-code-apply");
    this.promoApplied = page.getByTestId("promo-code-applied");
    this.promoRemove = page.getByTestId("promo-code-remove");
    this.promoError = page.getByTestId("promo-code-error");
  }

  async applyPromo(code: string): Promise<void> {
    await this.promoInput.fill(code);
    await this.promoApply.click();
  }

  async chooseTip(percent: 0 | 10 | 15 | 20): Promise<void> {
    await this.page.getByTestId(`tip-option-${percent}`).click();
  }

  async chooseFixedDonation(amount: 1 | 2 | 5): Promise<void> {
    await this.page.getByTestId(`donation-fixed-${amount}`).click();
  }

  error(field: string): Locator {
    return this.page.getByTestId(`checkout-error-${field}`);
  }

  async fillPersonalDetails(name = "Alice", email = "alice@example.com"): Promise<void> {
    await this.name.fill(name);
    await this.email.fill(email);
  }

  async fillValidCard(): Promise<void> {
    await this.cardName.fill(CARD.name);
    await this.cardNumber.fill(CARD.number);
    await this.cardExpiry.fill(CARD.expiry);
    await this.cardCvc.fill(CARD.cvc);
  }

  async fillCard(fields: {
    name?: string;
    number?: string;
    expiry?: string;
    cvc?: string;
  }): Promise<void> {
    if (fields.name !== undefined) {
      await this.cardName.fill(fields.name);
    }
    if (fields.number !== undefined) {
      await this.cardNumber.fill(fields.number);
    }
    if (fields.expiry !== undefined) {
      await this.cardExpiry.fill(fields.expiry);
    }
    if (fields.cvc !== undefined) {
      await this.cardCvc.fill(fields.cvc);
    }
  }

  async placeOrderNow(): Promise<void> {
    await this.placeOrder.click();
  }

  async goBackToShop(): Promise<void> {
    await this.backToShop.click();
  }
}
