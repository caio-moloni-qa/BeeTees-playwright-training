import type { AuthUser, PreviousOrder } from "../types/auth";
import type { LocationDelivery } from "../stores/locationStore";

type AuthResponse = {
  user: AuthUser | null;
};

async function readError(res: Response, fallback: string): Promise<Error> {
  const data = await res.json().catch(() => ({}));
  return new Error(typeof data.error === "string" ? data.error : fallback);
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const res = await fetch("/api/auth/me", { credentials: "include" });
  if (!res.ok) {
    throw await readError(res, "Unable to load user");
  }
  const data = (await res.json()) as AuthResponse;
  return data.user;
}

export async function loginUser(email: string, password: string): Promise<AuthUser> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw await readError(res, "Login failed");
  }
  const data = (await res.json()) as AuthResponse;
  if (!data.user) {
    throw new Error("Login failed");
  }
  return data.user;
}

export async function signupUser(body: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  location: LocationDelivery;
}): Promise<AuthUser> {
  const res = await fetch("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw await readError(res, "Signup failed");
  }
  const data = (await res.json()) as AuthResponse;
  if (!data.user) {
    throw new Error("Signup failed");
  }
  return data.user;
}

export async function logoutUser(): Promise<void> {
  const res = await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) {
    throw await readError(res, "Logout failed");
  }
}

export async function updateUserProfile(
  body: Omit<AuthUser, "id">
): Promise<AuthUser> {
  const res = await fetch("/api/auth/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw await readError(res, "Profile update failed");
  }
  const data = (await res.json()) as AuthResponse;
  if (!data.user) {
    throw new Error("Profile update failed");
  }
  return data.user;
}

export async function fetchPreviousOrders(): Promise<PreviousOrder[]> {
  const res = await fetch("/api/orders", { credentials: "include" });
  if (!res.ok) {
    throw await readError(res, "Unable to load orders");
  }
  const data = (await res.json()) as { orders: PreviousOrder[] };
  return data.orders;
}

/** ADLC password-reset. The response is the same whether or not the email has an account. */
export async function requestPasswordReset(email: string): Promise<void> {
  const res = await fetch("/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    throw await readError(res, "Unable to request a reset");
  }
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const res = await fetch("/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ token, newPassword }),
  });
  if (!res.ok) {
    throw await readError(res, "Unable to reset password");
  }
}

/** True only when the server runs with ADLC_DEV_ROUTES=1 (the route 404s otherwise). */
export async function devOutboxAvailable(): Promise<boolean> {
  try {
    const res = await fetch("/api/dev/outbox?email=", { credentials: "include" });
    return res.ok;
  } catch {
    return false;
  }
}

export type PromoErrorKey = "promoInvalid" | "promoExpired" | "promoBelowMinimum";
export type PromoValidation =
  | { ok: true; code: string; discountUsd: number; subtotalUsd: number }
  | { ok: false; error: PromoErrorKey; minOrderUsd?: number };

/** The server is the only place codes live and are priced (ADLC promo-codes, Q-1 b). */
export async function validatePromoCode(
  code: string,
  lines: { productId: string; quantity: number }[]
): Promise<PromoValidation> {
  const res = await fetch("/api/promo/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ code, lines }),
  });
  if (!res.ok) {
    throw await readError(res, "Unable to validate code");
  }
  return (await res.json()) as PromoValidation;
}

export async function saveOrder(body: {
  /** Informational only: the server recomputes the total from catalog prices. */
  totalUsd: number;
  delivery: unknown;
  lines: unknown[];
  promoCode?: string;
}): Promise<string> {
  const res = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw await readError(res, "Unable to save order");
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}
