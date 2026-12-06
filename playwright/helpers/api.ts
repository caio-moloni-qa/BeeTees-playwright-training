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

/** Parses "$3.49" / "R$ 18,15" into a number. */
export function money(text: string | null): number {
  const raw = (text ?? "").replace(/[^\d,.-]/g, "");
  const normalized = /,\d{2}$/.test(raw) ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(/,/g, "");
  return Number(normalized);
}

export const cents = (n: number) => Math.round(n * 100) / 100;
