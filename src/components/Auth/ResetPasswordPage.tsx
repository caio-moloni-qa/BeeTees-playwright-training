import type { FormEvent } from "react";
import { useState } from "react";
import { Alert, Box, Button, Container, Paper, Stack, TextField, Typography } from "@mui/material";
import { resetPassword } from "../../api/authApi";
import { t, type TranslationKey } from "../../i18n/locale";
import { useUiStore } from "../../stores/uiStore";
import { Header } from "../Header/Header";

type ClientError = Extract<TranslationKey, "resetTokenRequired" | "resetPasswordsDontMatch">;

/**
 * ADLC password-reset, step 2. Empty token and mismatched confirmation are caught here,
 * before any request (AC-5, AC-6). Everything else is decided by the server.
 */
export function ResetPasswordPage() {
  const setView = useUiStore((s) => s.setView);
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [clientError, setClientError] = useState<ClientError | null>(null);
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    setServerError("");
    if (!token.trim()) {
      setClientError("resetTokenRequired");
      return;
    }
    if (password !== confirm) {
      setClientError("resetPasswordsDontMatch");
      return;
    }
    setClientError(null);
    setLoading(true);
    try {
      await resetPassword(token.trim(), password);
      setDone(true);
    } catch (e) {
      setServerError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header brandOnly />
      <Container component="main" maxWidth="xs" sx={{ py: { xs: 5, md: 8 } }}>
        <Paper
          component="form"
          noValidate
          onSubmit={handleSubmit}
          elevation={4}
          sx={{ p: { xs: 3, sm: 4 }, borderRadius: 2 }}
          data-testid="reset-page"
        >
          <Stack spacing={2.25}>
            <Box>
              <Typography variant="h4" component="h1" sx={{ fontWeight: 800 }}>
                {t("resetTitle")}
              </Typography>
            </Box>
            {done ? (
              <Alert severity="success" data-testid="reset-success">
                {t("resetSuccess")}
              </Alert>
            ) : (
              <>
                {(clientError || serverError) && (
                  <Alert severity="error" data-testid="reset-error" data-error={clientError ?? "server"}>
                    {clientError ? t(clientError) : serverError}
                  </Alert>
                )}
                <TextField
                  label={t("resetToken")}
                  value={token}
                  onChange={(ev) => setToken(ev.target.value)}
                  autoComplete="one-time-code"
                  fullWidth
                  slotProps={{ htmlInput: { "data-testid": "reset-token" } }}
                />
                <TextField
                  label={t("resetNewPassword")}
                  type="password"
                  value={password}
                  onChange={(ev) => setPassword(ev.target.value)}
                  autoComplete="new-password"
                  fullWidth
                  slotProps={{ htmlInput: { "data-testid": "reset-password" } }}
                />
                <TextField
                  label={t("resetConfirmPassword")}
                  type="password"
                  value={confirm}
                  onChange={(ev) => setConfirm(ev.target.value)}
                  autoComplete="new-password"
                  fullWidth
                  slotProps={{ htmlInput: { "data-testid": "reset-confirm" } }}
                />
                <Button type="submit" variant="contained" size="large" disabled={loading} data-testid="reset-submit">
                  {t("resetSubmit")}
                </Button>
              </>
            )}
            <Button type="button" variant="text" onClick={() => setView("login")}>
              {t("resetBackToLogin")}
            </Button>
          </Stack>
        </Paper>
      </Container>
    </>
  );
}
