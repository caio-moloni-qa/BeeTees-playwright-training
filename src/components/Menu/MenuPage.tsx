import { useMemo } from "react";
import { Box, Button, Container, Typography } from "@mui/material";
import { products } from "../../data/products";
import { filterMenu } from "../../data/dietary";
import { useUiStore } from "../../stores/uiStore";
import { Header } from "../Header/Header";
import { CategoryFilter } from "./CategoryFilter";
import { DietaryFilter } from "./DietaryFilter";
import { HungerButton } from "./HungerButton";
import { MenuSearch } from "./MenuSearch";
import { ProductCard } from "./ProductCard";
import { PromoBanner } from "./PromoBanner";
import { ReorderPrompt } from "./ReorderPrompt";
import { localizedProductDescription, productName, t } from "../../i18n/locale";

export function MenuPage() {
  const activeFilter = useUiStore((s) => s.menuFilter);
  const search = useUiStore((s) => s.menuSearch);
  const dietary = useUiStore((s) => s.menuDietary);
  const clearMenuFilters = useUiStore((s) => s.clearMenuFilters);
  const localeVersion = useUiStore((s) => s.localeVersion);

  // Category ∩ search ∩ restrictions (BR-3), in one pure function shared with the badges.
  const filtered = useMemo(
    () =>
      filterMenu(
        products,
        { category: activeFilter, search, dietary },
        (p) =>
          `${productName(p).toLowerCase()}\n${localizedProductDescription(p).toLowerCase()}`
      ),
    [activeFilter, search, dietary, localeVersion]
  );
  const anyFilterActive = activeFilter !== "all" || search !== "" || dietary.length > 0;

  return (
    <>
      <Header />
      <PromoBanner />
      <ReorderPrompt />
      <Container
        component="main"
        maxWidth={false}
        sx={{
          py: { xs: 3, md: 4 },
          px: { xs: 2, sm: 3, md: 4 },
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: 1.5,
            mb: 2,
          }}
        >
          <CategoryFilter />
          <DietaryFilter />
          <HungerButton />
        </Box>
        <MenuSearch />
        <Box
          data-testid="product-grid"
          sx={{
            display: "grid",
            gap: { xs: 2, md: 3 },
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              md: "repeat(3, 1fr)",
              lg: "repeat(4, 1fr)",
              xl: "repeat(5, 1fr)",
            },
          }}
        >
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </Box>
        {filtered.length === 0 && (
          <Box sx={{ mt: 4, textAlign: "center" }}>
            <Typography variant="body1" color="text.secondary">
              {t(anyFilterActive ? "menuNoItemsFiltered" : "menuNoItems")}
            </Typography>
            {anyFilterActive && (
              <Button
                variant="outlined"
                color="primary"
                onClick={clearMenuFilters}
                data-testid="menu-clear-filters"
                sx={{ mt: 2 }}
              >
                {t("menuClearFilters")}
              </Button>
            )}
          </Box>
        )}
      </Container>
    </>
  );
}
