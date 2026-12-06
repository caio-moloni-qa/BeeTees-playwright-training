import { useEffect, useMemo, useState } from "react";
import { Box, Button, Chip, Stack, TextField, Typography } from "@mui/material";
import LocalOfferRoundedIcon from "@mui/icons-material/LocalOfferRounded";
import { validatePromoCode, type PromoErrorKey } from "../../api/authApi";
import { getCartLines, selectSubtotal, useCartStore } from "../../stores/cartStore";
import { useCheckoutStore } from "../../stores/checkoutStore";
import { formatPrice, t } from "../../i18n/locale";

type ErrorState = { key: PromoErrorKey | "promoUnavailable"; minOrderUsd?: number } | null;

/** ADLC promo-codes: one code at a time, validated and priced by the server. */
export function PromoCodeSection() {
  const linesById = useCartStore((s) => s.linesById);
  const subtotal = useCartStore(selectSubtotal);
  const applied = useCheckoutStore((s) => s.appliedPromo);
  const setApplied = useCheckoutStore((s) => s.setAppliedPromo);
  const [code, setCode] = useState("");
  const [error, setError] = useState<ErrorState>(null);
  const [busy, setBusy] = useState(false);

  const lines = useMemo(
    () => getCartLines(linesById).map((l) => ({ productId: l.productId, quantity: l.quantity })),
    [linesById]
  );

  // A discount priced for another cart must not survive a cart change.
  useEffect(() => {
    if (applied && Math.abs(applied.subtotalUsd - subtotal) > 0.001) {
      setApplied(null);
    }
  }, [applied, subtotal, setApplied]);

  const apply = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await validatePromoCode(code, lines);
      if (result.ok) {
        setApplied({ code: result.code, discountUsd: result.discountUsd, subtotalUsd: result.subtotalUsd });
        setCode("");
      } else {
        setError({ key: result.error, minOrderUsd: result.minOrderUsd });
      }
    } catch {
      setError({ key: "promoUnavailable" });
    } finally {
      setBusy(false);
    }
  };

  const errorText = error
    ? t(error.key, error.minOrderUsd ? { min: formatPrice(error.minOrderUsd) } : undefined)
    : "";

  return (
    <Box data-testid="checkout-promo" sx={{ mb: 2 }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
        {t("promoLabel")}
      </Typography>
      {applied ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Chip
            icon={<LocalOfferRoundedIcon />}
            color="secondary"
            label={t("promoAppliedLabel", { code: applied.code })}
            data-testid="promo-code-applied"
          />
          <Button size="small" onClick={() => setApplied(null)} data-testid="promo-code-remove">
            {t("promoRemove")}
          </Button>
        </Stack>
      ) : (
        // Not a <form>: the whole checkout is already one, and nested forms make "Apply" submit
        // the order form instead. Enter is handled on the input.
        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            fullWidth
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (code.trim() && !busy) void apply();
              }
            }}
            label={t("promoLabel")}
            error={Boolean(error)}
            slotProps={{ htmlInput: { "data-testid": "promo-code-input", autoCapitalize: "characters" } }}
          />
          <Button
            type="button"
            variant="outlined"
            onClick={() => void apply()}
            disabled={!code.trim() || busy}
            data-testid="promo-code-apply"
          >
            {t("promoApply")}
          </Button>
        </Stack>
      )}
      {error && (
        <Typography
          variant="body2"
          color="error"
          role="alert"
          sx={{ mt: 0.75 }}
          data-testid="promo-code-error"
          data-error={error.key}
        >
          {errorText}
        </Typography>
      )}
    </Box>
  );
}
