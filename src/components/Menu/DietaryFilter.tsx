import { Box, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import EcoRoundedIcon from "@mui/icons-material/EnergySavingsLeafRounded";
import { useUiStore } from "../../stores/uiStore";
import { t } from "../../i18n/locale";
import { DIETARY_LABEL_KEY, DIETARY_TAGS } from "../../data/dietary";
import type { DietaryTag } from "../../types/product";

/**
 * ADLC allergen-filter (AC-1): the three restrictions as independent toggles. Same look as
 * CategoryFilter, but not exclusive: several can be on at once (BR-2).
 */
export function DietaryFilter() {
  const selected = useUiStore((s) => s.menuDietary);
  const toggle = useUiStore((s) => s.toggleMenuDietary);

  return (
    <Box
      aria-label={t("dietaryFilterLabel")}
      data-testid="menu-dietary-filter"
      sx={{ maxWidth: "100%", overflowX: "auto", pb: 0.5, scrollbarWidth: "thin" }}
    >
      <ToggleButtonGroup
        value={selected}
        onChange={(_, next: DietaryTag[]) => {
          const changed = DIETARY_TAGS.find((tag) => next.includes(tag) !== selected.includes(tag));
          if (changed) toggle(changed);
        }}
        size="small"
        aria-label={t("dietaryFilterLabel")}
        sx={{
          display: "inline-flex",
          p: 0.5,
          gap: 0.5,
          border: "1px solid",
          borderColor: "rgba(95, 191, 122, 0.22)",
          borderRadius: 999,
          bgcolor: "rgba(17, 10, 7, 0.74)",
          boxShadow: "0 12px 30px rgba(0,0,0,0.22)",
          "& .MuiToggleButtonGroup-grouped": { border: 0, mx: 0, borderRadius: "999px !important" },
        }}
      >
        {DIETARY_TAGS.map((tag) => (
          <ToggleButton
            key={tag}
            value={tag}
            data-testid={`menu-dietary-filter-${tag}`}
            sx={{
              gap: 0.75,
              minHeight: 36,
              px: 1.5,
              color: "text.secondary",
              whiteSpace: "nowrap",
              "&.Mui-selected": {
                color: "common.white",
                bgcolor: "rgba(95, 191, 122, 0.85)",
                "&:hover": { bgcolor: "rgba(95, 191, 122, 0.95)" },
              },
              "&:hover": { bgcolor: "rgba(95, 191, 122, 0.12)", color: "text.primary" },
            }}
          >
            <EcoRoundedIcon fontSize="small" aria-hidden />
            <Typography component="span" variant="caption" sx={{ fontWeight: 700, lineHeight: 1 }}>
              {t(DIETARY_LABEL_KEY[tag])}
            </Typography>
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
}
