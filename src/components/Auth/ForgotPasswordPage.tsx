import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { Alert, Box, Button, Container, Link, Paper, Stack, TextField, Typography } from "@mui/material";
import MarkEmailReadRoundedIcon from "@mui/icons-material/MarkEmailReadRounded";
import { devOutboxAvailable, requestPasswordReset } from "../../api/authApi";
import { t } from "../../i18n/locale";
import { useUiStore } from "../../stores/uiStore";
import { Header } from "../Header/Header";

/**
 * ADLC password-reset, step 1. The confirmation is identical whether or not the email has an
 * account (BR-1), and the token is never shown here (BR-5): in development it goes to a
 * separate dev outbox, linked only when the server enables dev routes.
 */
export function ForgotPasswordPage() {
  const setView = useUiStore((s) => s.setView);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [devOutbox, setDevOutbox] = useState(false);

  useEffect(() => {
    void devOutboxAvailable().then(setDevOutbox);
  }, []);

  const handleSubmit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    setError("");
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setSentTo(email.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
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
          data-testid="forgot-page"
        >
          <Stack spacing={2.25}>
            <Box>
              <Typography variant="h4" component="h1" sx={{ fontWeight: 800 }}>
                {t("forgotTitle")}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                {t("forgotSubtitle")}
              </Typography>
            </Box>
            {error && <Alert severity="error">{error}</Alert>}
            {sentTo ? (
              <Alert icon={<MarkEmailReadRoundedIcon />} severity="success" data-testid="forgot-confirmation">
                {t("forgotSent")}
              </Alert>
            ) : (
              <>
                <TextField
                  label={t("authEmail")}
                  type="email"
                  value={email}
                  onChange={(ev) => setEmail(ev.target.value)}
                  autoComplete="email"
                  required
                  fullWidth
                  slotProps={{ htmlInput: { "data-testid": "forgot-email" } }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={loading || !email.trim()}
                  data-testid="forgot-submit"
                >
                  {t("forgotSubmit")}
                </Button>
              </>
            )}
            {sentTo && devOutbox && (
              <Typography variant="caption" color="warning.main" data-testid="forgot-dev-outbox">
                <Link href={`/api/dev/outbox?email=${encodeURIComponent(sentTo)}`} target="_blank" rel="noreferrer">
                  {t("forgotDevOutbox")}
                </Link>
              </Typography>
            )}
            <Button type="button" variant="text" onClick={() => setView("reset-password")} data-testid="forgot-have-token">
              {t("forgotHaveToken")}
            </Button>
            <Button type="button" variant="text" onClick={() => setView("login")}>
              {t("resetBackToLogin")}
            </Button>
          </Stack>
        </Paper>
      </Container>
    </>
  );
}
