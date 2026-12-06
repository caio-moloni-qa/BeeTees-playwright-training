/**
 * Development-only routes (ADLC password-reset, BR-5 / threat T-6).
 *
 * There is no mail service, so reset tokens are "delivered" to an in-memory outbox that
 * people and tests can read. None of this exists unless ADLC_DEV_ROUTES is exactly "1";
 * it must never be set in production.
 */
export function devRoutesEnabled(env = process.env) {
  return env.ADLC_DEV_ROUTES === "1";
}

/** Latest reset token per email (lower-cased). In memory only, like sessions. */
const outbox = new Map();

/** Called by the forgot-password route instead of sending an email. */
export function deliverResetToken(email, token) {
  if (devRoutesEnabled()) {
    outbox.set(email.toLowerCase(), { token, sentAt: new Date().toISOString() });
  }
}

export function registerDevRoutes(app, { expireResetTokensForEmail }) {
  if (!devRoutesEnabled()) {
    return;
  }
  console.warn("⚠ ADLC_DEV_ROUTES=1: /api/dev/* is enabled. Never enable this in production.");

  app.get("/api/dev/outbox", (req, res) => {
    const email = String(req.query.email || "").trim().toLowerCase();
    const entry = outbox.get(email);
    res.json(entry ? { email, ...entry } : { email });
  });

  app.post("/api/dev/reset-tokens/expire", async (req, res) => {
    const email = String(req.query.email || "").trim();
    await expireResetTokensForEmail(email);
    res.json({ ok: true });
  });
}
