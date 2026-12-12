# Implementation plan — Filtro de restrições alimentares

**Intent:** [`intent.md`](intent.md) · **Status:** draft (a aprovação é registrada pelo harness, não neste arquivo)

## Resumo

As restrições passam a ser dados do cardápio. Uma coluna nova, `products.dietary_tags text[]`, guarda
só as restrições que o produto **atende**, e uma `CHECK` limita os valores a `vegetarian`,
`lactose_free` e `gluten_free`. `GET /api/content` passa a devolver `dietary: DietaryTag[]` em
cada produto. O front já carrega o catálogo por essa rota (`src/api/contentApi.ts` → `setProducts`),
então nada muda no carregamento. Toda a regra de filtro fica numa função pura,
`filterMenu()` em `src/data/dietary.ts`, que faz a interseção de categoria, busca e restrições. O
`MenuPage` passa a usá-la no lugar do `useMemo` atual. Ausência de informação vira lista vazia, que
por construção significa "não atende" (BR-6). O combo é um produto como os outros e tem a própria
lista (BR-7). A seleção fica no `uiStore`, que não é persistido, então recarregar a página limpa
tudo (BR-5).

## Cobertura dos AC

| AC / BR | Como a mudança atende | Provado por |
|---|---|---|
| BR-1 | Coluna `dietary_tags` + campo `dietary` no seed e na API; o front só lê `product.dietary` | DT-06, DT-07, DT-08 |
| BR-2 | `meetsDietary(p, tags)` exige **todas** as tags marcadas (`every`) | DT-01, DT-02 |
| BR-3 | `filterMenu` aplica categoria ∩ busca ∩ restrições numa única passada | DT-03 |
| BR-4 | `ProductCard` renderiza um selo por tag de `dietaryBadges(product)` | DT-05, DT-11 |
| BR-5 | `menuDietary` vive só no `uiStore` (sem `persist`); estado inicial `[]` | DT-10 |
| BR-6 | Sem chave no seed → `'{}'` no banco → `[]` na API; no front, `dietary` ausente/`null`/não-array → não atende e sem selo | DT-01, DT-05, DT-06, DT-08 |
| BR-7 | Combos têm o próprio `dietary` no seed; `filterMenu` só olha o produto em si, nunca outros produtos | DT-04, DT-07 |
| AC-1 | `DietaryFilter` com três toggles de múltipla seleção (`aria-pressed`) ao lado do `CategoryFilter` | DT-09 |
| AC-2 | "vegetariano" → exatamente os 6 produtos vegetarianos do seed | DT-02, DT-07, DT-09 |
| AC-3 | "vegetariano" + "sem lactose" → os 4 que atendem às duas (os milkshakes saem) | DT-02, DT-07, DT-09 |
| AC-4 | Nenhum burger tem `gluten_free` no seed; lista vazia + filtro ativo → mensagem e botão "Limpar filtros" | DT-03, DT-07, DT-10 |
| AC-5 | Selos em `doctor-bt` (3), `fries-plain` (3), `milkshake-chocolate` (1) etc.; nenhum em `cheeseburguer` | DT-05, DT-11 |
| AC-6 | Desmarcar todas as restrições, ou "Limpar filtros", devolve os 16 produtos | DT-01, DT-10 |

## Mudanças

| Área | Arquivo(s) | Mudança |
|---|---|---|
| Schema | `database/schema.sql` | `ALTER TABLE products ADD COLUMN IF NOT EXISTS dietary_tags text[] NOT NULL DEFAULT '{}' CHECK (dietary_tags <@ ARRAY['vegetarian','lactose_free','gluten_free']::text[])`. Roda pelo `npm` de migrate atual (`database/migrate.mjs` aplica o arquivo inteiro, idempotente) |
| Seed | `database/seeds/products.json`, `database/seed.mjs` | Campo opcional `"dietary": [...]` (tabela abaixo). Produtos que não atendem a nada **omitem a chave**. O `seed.mjs` grava `product.dietary ?? []` no `INSERT … ON CONFLICT DO UPDATE` |
| Server | `server/dietaryTags.mjs` (novo), `server/contentRepository.mjs` | `DIETARY_TAGS` + `normalizeDietaryTags(raw)` pura: não-array → `[]`, descarta valores desconhecidos e duplicados, devolve na ordem canônica. `loadContent` seleciona `p.dietary_tags` e expõe `dietary: normalizeDietaryTags(row.dietary_tags)` |
| Tipos | `src/types/product.ts` | `export type DietaryTag = "vegetarian" \| "lactose_free" \| "gluten_free"`; `Product.dietary?: DietaryTag[]` (opcional de propósito, para o código tratar a ausência) |
| Lógica | `src/data/dietary.ts` (novo) | `DIETARY_TAGS`, `meetsDietary(p, tags)` (`Array.isArray(p.dietary) && tags.every(t => p.dietary.includes(t))`), `dietaryBadges(p)`, `filterMenu(products, { category, search, dietary }, searchText)`. `searchText: (p) => string` é injetado pelo `MenuPage` (nome + descrição localizados), para a função continuar pura |
| Estado | `src/stores/uiStore.ts` | `menuDietary: DietaryTag[]` (inicial `[]`), `toggleMenuDietary(tag)`, `clearMenuFilters()` (categoria `all`, busca `""`, restrições `[]`) |
| UI | `src/components/Menu/DietaryFilter.tsx` (novo) | Reusa o visual do `CategoryFilter` (`ToggleButtonGroup` **não** exclusivo). `data-testid="menu-dietary-filter"` e `menu-dietary-filter-<tag>` |
| UI | `src/components/Menu/MenuPage.tsx` | Renderiza `DietaryFilter`; troca o `useMemo` por `filterMenu(...)` (dependências incluem `menuDietary`); no estado vazio, mostra `menuNoItemsFiltered` + botão `menu-clear-filters` quando há algum filtro ativo; mantém `menuNoItems` quando não há |
| UI | `src/components/Menu/ProductCard.tsx` | Linha de `Chip`s abaixo do nome, um por `dietaryBadges(product)`, com classe `product-card__dietary-badge` e `data-testid="dietary-badge-<tag>"`. **Não** usar `product-card__badge`: `MenuPage.productBadge()` e "Non-spicy products have no badge" (`playwright/tests/product-catalog.spec.ts`) dependem dessa classe só no selo de picante |
| MenuSearch | `src/components/Menu/MenuSearch.tsx` | Sem mudança de lógica. Se `clearMenuFilters` zerar a busca, o campo precisa fechar/limpar: o `open` local passa a seguir `searchQuery` (`useEffect` que fecha quando vira `""` por fora) |
| i18n | `database/seeds/translations.json`, `src/i18n/locale.ts` | Chaves EN/PT: `dietaryFilterLabel` (Restrições / Dietary), `dietaryVegetarian` (Vegetariano), `dietaryLactoseFree` (Sem lactose), `dietaryGlutenFree` (Sem glúten), `menuNoItemsFiltered` (Nenhum produto atende aos filtros.), `menuClearFilters` (Limpar filtros). Adicionar ao union `TranslationKey` |
| Testes | `src/data/dietary.test.ts`, `src/data/dietary.seed.test.ts`, `server/dietaryTags.test.mjs`, `playwright/tests/api/allergen-filter.dt.spec.ts`, `playwright/tests/allergen-filter.dt.spec.ts`, `playwright/pages/menuPage.ts` | DTs abaixo; POM ganha `dietaryFilterButton(tag)`, `dietaryBadges(productId)`, `clearFiltersButton` |

### Dados do seed (proposta do time; batatas sem glúten confirmadas pelo PO em 2026-12-12)

| Produto | `dietary` |
|---|---|
| `doctor-bt`, `guarana` | `vegetarian`, `lactose_free`, `gluten_free` |
| `fries-plain`, `fries-lemon-pepper` | `vegetarian`, `lactose_free`, `gluten_free` |
| `milkshake-chocolate`, `milkshake-strawberry` | `vegetarian` |
| 4 burgers, 2 tenders, 4 combos | chave omitida (não atende a nenhuma) |

Consequências que os testes fixam: vegetariano = 6 produtos (AC-2); vegetariano + sem lactose = 4
(AC-3, e o conjunto é menor que o de AC-2, então o teste discrimina); **nenhum burger tem
`gluten_free`, então Burgers + "sem glúten" dá zero (AC-4)**; "sem glúten" no cardápio todo = 4
produtos (2 bebidas e 2 batatas). O PO confirmou que as batatas não têm glúten; contaminação
cruzada na fritadeira continua fora de escopo (ver intent.md).

## Slices (em ordem, cada uma test-first)

1. **Regra de filtro pura** — testes: DT-01, DT-02, DT-03, DT-04, DT-05 · arquivos:
   `src/data/dietary.ts`, `src/types/product.ts`.
2. **Dados e API** — testes: DT-06, DT-07, DT-08 · arquivos: `database/schema.sql`,
   `database/seeds/products.json`, `database/seed.mjs`, `server/dietaryTags.mjs`,
   `server/contentRepository.mjs`.
3. **Estado e filtro na tela** — testes: DT-09, DT-10 · arquivos: `src/stores/uiStore.ts`,
   `src/components/Menu/DietaryFilter.tsx`, `MenuPage.tsx`, `MenuSearch.tsx`, i18n,
   `playwright/pages/menuPage.ts`.
4. **Selos no card** — testes: DT-11 (+ rodar `product-catalog.spec.ts` e
   `dynamic-translation.spec.ts` sem regressão no selo de picante) · arquivos: `ProductCard.tsx`, i18n.

## Threat Model

**STRIDE: não requerido.** Nenhuma entrada nova chega ao servidor ou ao banco: `GET /api/content`
continua sem parâmetros, e a seleção de restrições existe só no navegador. Não toca auth, sessão,
cookies, pedidos nem chamadas a terceiros (Nominatim, ViaCEP). Os dados de restrição só são escritos
pelo seed, sem tela de administração.

**Riscos de segurança alimentar (não-STRIDE, mas tratados com o mesmo rigor).** Um selo "sem
glúten" falso pode fazer mal a um celíaco. Por isso, cada perigo abaixo tem mitigação e teste
obrigatório.

| # | Perigo | Ponto de entrada | Mitigação | Teste obrigatório |
|---|---|---|---|---|
| H-1 | Produto sem informação (chave ausente, `null`, `undefined`, não-array) aparece como "atende" | Seed → banco → API → front | Coluna `NOT NULL DEFAULT '{}'`; `normalizeDietaryTags` devolve `[]`; `meetsDietary` exige `Array.isArray` e inclusão explícita (nunca `!== false`) | DT-01, DT-06, DT-08 |
| H-2 | Valor digitado errado (`"gluten-free"`, `"GLUTEN_FREE"`) some silenciosamente ou é lido como outra tag | Seed / banco | `CHECK` no banco rejeita valor desconhecido (o seed falha alto); o servidor também descarta valores desconhecidos; o teste do seed falha antes do deploy | DT-06, DT-07 |
| H-3 | Alguém marca um burger ou combo com pão como `gluten_free` e AC-4 deixa de valer, ou um combo herda tag dos itens | `products.json` | Invariantes do seed em teste: nenhum `burger`/`tenders`/`combo` com `gluten_free`; conjuntos exatos de AC-2/AC-3; combo só com a própria lista | DT-04, DT-07 |
| H-4 | Selo mostrado sem que o produto passe no filtro (ou o contrário) | `ProductCard` vs `filterMenu` | Selos e filtro usam a mesma fonte (`meetsDietary` / `dietaryBadges` em `src/data/dietary.ts`) | DT-05 |

## Test Plan (developer)

| Id | Camada | O que prova | Rastreia |
|---|---|---|---|
| DT-01 | unit | `meetsDietary`: com tag presente passa; `dietary` ausente, `undefined`, `null`, `"vegetarian"` (string, não array), `[]` e `["gluten-free"]` não passam nenhum filtro; seleção vazia `[]` deixa todo produto passar, inclusive os sem informação | BR-2, BR-6, AC-6, H-1 |
| DT-02 | unit | `filterMenu` com `["vegetarian"]` devolve exatamente os marcados; com `["vegetarian","lactose_free"]` devolve só a interseção; a ordem da entrada é mantida | BR-2, AC-2, AC-3 |
| DT-03 | unit | `filterMenu` cruza categoria ∩ busca ∩ restrições (cada eixo tira um produto diferente num fixture de 5 itens); `burger` + `["gluten_free"]` num catálogo sem burger sem glúten → `[]` | BR-3, AC-4 |
| DT-04 | unit | Combo com `dietary: ["lactose_free"]` passa mesmo que os "itens" dele no fixture não tenham a tag; combo sem `dietary` não passa mesmo que todos os itens tenham | BR-7, H-3 |
| DT-05 | unit | `dietaryBadges` devolve as tags na ordem fixa (vegetariano, sem lactose, sem glúten), só as presentes; `[]` para produto sem informação; para todo produto do fixture, `dietaryBadges(p).includes(t) === meetsDietary(p, [t])` | BR-4, BR-6, AC-5, H-4 |
| DT-06 | unit | `normalizeDietaryTags` (`server/dietaryTags.test.mjs`): `null`/`undefined`/string/objeto → `[]`; descarta desconhecidos e duplicados; devolve na ordem canônica | BR-1, BR-6, H-1, H-2 |
| DT-07 | unit | Invariantes de `database/seeds/products.json` (`src/data/dietary.seed.test.ts`): toda tag é conhecida; nenhum `burger`, `tenders` ou `combo` tem `gluten_free`; vegetariano = os 6 ids da tabela; vegetariano ∩ sem lactose = os 4 ids; sem glúten = os 4 ids (2 bebidas, 2 batatas); ao menos um produto sem a chave `dietary` | BR-1, BR-6, BR-7, AC-2, AC-3, AC-4, H-2, H-3 |
| DT-08 | api | `GET /api/content`: todo produto traz `dietary` como array só de valores conhecidos; `cheeseburguer` (chave omitida no seed) vem com `[]`; `doctor-bt` vem com as 3 tags | BR-1, BR-6, H-1 |
| DT-09 | ui | Os três toggles aparecem e alternam `aria-pressed`; "vegetariano" → 6 cards; + "sem lactose" → 4 cards; desmarcar "sem lactose" volta a 6 | AC-1, AC-2, AC-3 |
| DT-10 | ui | Burgers + "sem glúten" → 0 cards, mensagem `menuNoItemsFiltered` e botão "Limpar filtros"; clicar → 16 cards, categoria "Todos", nenhum toggle marcado; marcar uma restrição, recarregar → 16 cards e nenhum toggle marcado | AC-4, AC-6, BR-5 |
| DT-11 | ui | `doctor-bt` mostra 3 selos (texto em PT com locale BR), `fries-plain` 3, `milkshake-chocolate` 1, `cheeseburguer` 0; o `productBadge` de picante continua com contagem 0 em produto não picante | AC-5, BR-4 |

DT-01 a DT-07 rodam no Vitest (`npm run test:unit`), cada `it` começando pelo id (`it("DT-01 …")`),
como em `src/data/hunger.test.ts`. DT-08 é um teste Playwright `request` em
`playwright/tests/api/allergen-filter.dt.spec.ts`. DT-09 a DT-11 ficam em
`playwright/tests/allergen-filter.dt.spec.ts`. A suíte de aceite `allergen-filter.feature` (`@AL-xx`)
é da QE e não faz parte deste plano.

## Riscos e perguntas em aberto

- **"Limpar filtros" limpa o quê? (decidir no gate).** AC-4 fala em "limpar os filtros" e AC-6 diz
  que o cardápio completo volta. O plano assume que o botão zera **os três** (categoria, busca e
  restrições), porque só assim o cardápio completo volta depois do cenário do AC-4. A alternativa é
  limpar só as restrições, mas aí Burgers continuaria selecionado. Confirmar com o PO.
- **Dados de restrição são uma suposição do time, não do restaurante.** O PO confirmou as
  batatas como sem glúten (2026-12-12); o resto da tabela segue conservador (milkshakes sem "sem
  lactose") e deve ser validado antes de ir para STG. Mudar a tabela altera os números de DT-07, DT-09 e DT-11, e AC-4 continua valendo
  enquanto nenhum burger for marcado `gluten_free`.
- **"Sem informação" e "não atende" ficam iguais no modelo.** O array só guarda o que o produto
  atende, então não dá para mostrar "informação pendente" no futuro sem migrar o modelo. BR-6 trata
  os dois casos igual, então isso basta hoje. Três colunas booleanas anuláveis permitiriam
  distinguir, ao custo de mais código e mais pontos de `null`.
- **Selos também aparecem no medidor de fome.** `HungerMeterPage` reusa o `ProductCard`, então os
  selos aparecem lá, mas o filtro não (fora de escopo). Ver se isso é aceitável; a alternativa é uma
  prop `showDietary` no card.
- **Texto do estado vazio.** `menuNoItems` hoje diz "Nenhum item nesta categoria ainda.", o que fica
  errado quando o vazio vem das restrições. Daí a chave nova `menuNoItemsFiltered`. Conferir o texto
  final em PT/EN.
- **Ambientes existentes precisam de migrate + seed.** Sem rodar `database/migrate.mjs` e
  `database/seed.mjs`, a coluna não existe e `loadContent` quebra. Incluir os dois no deploy da STG.
