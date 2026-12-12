# Filtro de restrições alimentares

**Tipo:** Feature · **Exercício:** nível iniciante
**Slug:** `allergen-filter` · **Prefixo dos cenários:** `AL` (ex.: `@AL-01`)
**Autor:** Caio Moloni (PO do exercício) · **Criada em:** 2026-12-06

## Problema

Quem tem restrição alimentar (vegetarianos, intolerantes a lactose, celíacos) não consegue
saber pelo cardápio o que pode pedir. Hoje precisa abrir item por item, perguntar na loja ou
desistir do pedido.

## Resultado esperado

O cliente marca as restrições que importam para ele e o cardápio mostra só o que atende a
todas, com a informação visível em cada produto.

**User story:** Como cliente com restrição alimentar, quero filtrar o cardápio pelas minhas
restrições, para encontrar rápido o que posso comer.

## Regras de negócio

- **BR-1** Cada produto declara quais destas restrições atende: **vegetariano**, **sem
  lactose**, **sem glúten**. A informação vem dos dados do cardápio, não fica fixa na tela.
- **BR-2** Com uma restrição marcada, o cardápio mostra só os produtos que a atendem. Com
  várias marcadas, só os que atendem a **todas**.
- **BR-3** O filtro de restrições funciona junto com o filtro de categoria e com a busca: o
  resultado é a interseção dos três.
- **BR-4** O card de cada produto mostra um selo para cada restrição que ele atende.
- **BR-5** A seleção não é lembrada: recarregar a página volta para o cardápio completo.
- **BR-6** Produto sem a informação de uma restrição conta como **não atende** a ela: não
  ganha o selo e não passa no filtro dela. Na dúvida, o produto fica de fora (Q-1).
- **BR-7** Combo é um produto como os outros: declara as próprias restrições nos dados do
  cardápio. Elas não são calculadas a partir dos itens do combo (Q-2).

## Critérios de aceite

- **AC-1** Dado que estou no cardápio, quando olho a área dos filtros, então vejo as três
  restrições como opções que posso marcar e desmarcar.
- **AC-2** Dado que marco "vegetariano", então vejo exatamente os produtos marcados como
  vegetarianos nos dados do cardápio, e nenhum outro.
- **AC-3** Dado que marco "vegetariano" e "sem lactose", então vejo só os produtos que atendem
  às duas.
- **AC-4** Dado que escolho a categoria "Burgers" e marco "sem glúten", quando nenhum produto
  atende, então vejo uma mensagem de "nenhum produto" com uma ação para limpar os filtros.
- **AC-5** Dado um produto que atende a alguma restrição, então o card dele mostra os selos
  correspondentes.
- **AC-6** Dado que limpo as restrições, então o cardápio completo volta.

## Fora de escopo

- Lista detalhada de ingredientes ou alérgenos por produto.
- Aviso de contaminação cruzada.
- Filtro de restrições dentro do medidor de fome.
- Lembrar as restrições do cliente entre visitas.

## Decisões do PO (eram perguntas abertas; decididas em 2026-12-12)

> **Q-1 → (a), o lado seguro.** Sem informação = não atende. Com uma restrição marcada, o
> produto sai do resultado; sem restrição marcada, aparece normalmente, sem selo. Vira a BR-6.

> **Q-2 → cadastrado no próprio combo.** Hoje o modelo não liga o combo aos itens que o compõem
> (`database/seeds/products.json`), e calcular exigiria uma relação nova, fora do porte deste
> exercício. Vira a BR-7.

- **Q-1 Produto sem informação.** Se um produto ainda não tem as restrições cadastradas, ele
  (a) aparece como "não atende" a nenhuma, o lado seguro, ou (b) some do cardápio enquanto
  houver restrição marcada?
- **Q-2 Combos.** Um combo é cadastrado com as próprias restrições, ou elas são calculadas a
  partir dos itens que o compõem?

## Links

- Issue: [#14](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/14)
- Pontos de partida no código: `database/seeds/products.json`, `database/schema.sql`
  (`products`), `server/contentRepository.mjs`, `src/components/Menu/CategoryFilter.tsx`,
  `MenuSearch.tsx`, `ProductCard.tsx`
