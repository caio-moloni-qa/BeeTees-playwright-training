import type { Locator, Page } from "@playwright/test";

/** Login → forgot password → reset password (ADLC password-reset). */
export class AuthPages {
  readonly forgotLink: Locator;
  readonly forgotPage: Locator;
  readonly forgotEmail: Locator;
  readonly forgotSubmit: Locator;
  readonly forgotConfirmation: Locator;
  readonly haveTokenLink: Locator;
  readonly resetPage: Locator;
  readonly resetToken: Locator;
  readonly resetPassword: Locator;
  readonly resetConfirm: Locator;
  readonly resetSubmit: Locator;
  readonly resetSuccess: Locator;
  readonly resetError: Locator;

  constructor(private readonly page: Page) {
    this.forgotLink = page.getByTestId("auth-forgot-link");
    this.forgotPage = page.getByTestId("forgot-page");
    this.forgotEmail = page.getByTestId("forgot-email");
    this.forgotSubmit = page.getByTestId("forgot-submit");
    this.forgotConfirmation = page.getByTestId("forgot-confirmation");
    this.haveTokenLink = page.getByTestId("forgot-have-token");
    this.resetPage = page.getByTestId("reset-page");
    this.resetToken = page.getByTestId("reset-token");
    this.resetPassword = page.getByTestId("reset-password");
    this.resetConfirm = page.getByTestId("reset-confirm");
    this.resetSubmit = page.getByTestId("reset-submit");
    this.resetSuccess = page.getByTestId("reset-success");
    this.resetError = page.getByTestId("reset-error");
  }

  async openLogin(): Promise<void> {
    await this.page.getByTestId("profile-toggle").click();
  }

  async requestReset(email: string): Promise<void> {
    await this.openLogin();
    await this.forgotLink.click();
    await this.forgotEmail.fill(email);
    await this.forgotSubmit.click();
  }

  async openResetForm(): Promise<void> {
    await this.openLogin();
    await this.forgotLink.click();
    await this.haveTokenLink.click();
    await this.resetPage.waitFor();
  }

  async submitReset(token: string, password: string, confirm = password): Promise<void> {
    await this.resetToken.fill(token);
    await this.resetPassword.fill(password);
    await this.resetConfirm.fill(confirm);
    await this.resetSubmit.click();
  }
}
