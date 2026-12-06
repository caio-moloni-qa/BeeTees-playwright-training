import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";

/** A deliverable US location accepted by /api/auth/signup (store resolved for ZIP 10001). */
export const NY_LOCATION = {
  zipCode: "10001",
  countryCode: "US",
  city: "New York",
  state: "NY",
  country: "United States",
  storeId: "us-ny-midtown",
} as const;

export type Throwaway = { email: string; password: string };

/**
 * Signs up a brand-new account on this request context (which keeps its session cookie).
 * Each test gets its own account, so tests that change account state never share one and
 * there is no shared credential to store or go stale.
 */
export async function signUpThrowaway(request: APIRequestContext, password = "Passw0rd-1"): Promise<Throwaway> {
  const email = `qa+${randomUUID().slice(0, 12)}@example.test`;
  const res = await request.post("/api/auth/signup", {
    data: { firstName: "QA", lastName: "Throwaway", email, password, location: NY_LOCATION },
  });
  expect(res.ok(), `signup failed: ${res.status()} ${await res.text()}`).toBeTruthy();
  return { email, password };
}

/** ADLC password-reset: request a reset (same response whether or not the email exists). */
export async function requestReset(request: APIRequestContext, email: string) {
  return request.post("/api/auth/forgot-password", { data: { email } });
}

/** Reads the latest reset token for `email` from the dev-only outbox (ADLC_DEV_ROUTES=1). */
export async function outboxToken(request: APIRequestContext, email: string): Promise<string> {
  const res = await request.get(`/api/dev/outbox?email=${encodeURIComponent(email)}`);
  expect(res.ok(), `dev outbox unavailable (${res.status()}). Is ADLC_DEV_ROUTES=1 set?`).toBeTruthy();
  const { token } = await res.json();
  expect(token, `no reset token in the outbox for ${email}`).toBeTruthy();
  return token;
}

export async function resetPassword(request: APIRequestContext, token: string, newPassword: string) {
  return request.post("/api/auth/reset-password", { data: { token, newPassword } });
}

export async function canSignIn(request: APIRequestContext, email: string, password: string): Promise<boolean> {
  const res = await request.post("/api/auth/login", { data: { email, password } });
  return res.ok();
}

/** Parses "$3.49" / "R$ 18,15" into a number. */
export function money(text: string | null): number {
  const raw = (text ?? "").replace(/[^\d,.-]/g, "");
  const normalized = /,\d{2}$/.test(raw) ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(/,/g, "");
  return Number(normalized);
}

export const cents = (n: number) => Math.round(n * 100) / 100;
