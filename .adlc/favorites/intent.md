# Favoritos do cliente

**Tipo:** Feature · **Exercício:** nível iniciante+
**Slug:** `favorites` · **Prefixo dos cenários:** `FV` (ex.: `@FV-01`)
**Autor:** Caio Moloni (PO do exercício) · **Criada em:** 2026-12-06

## Problema

Clientes que voltam sempre pedem as mesmas coisas, mas precisam procurá-las no cardápio
toda vez, principalmente no celular.

## Resultado esperado

O cliente marca produtos como favoritos e os encontra num lugar só, prontos para ir ao
carrinho, em qualquer dispositivo em que entrar com a conta dele.

**User story:** Como cliente que pede sempre as mesmas coisas, quero guardar meus produtos
favoritos, para montar o pedido mais rápido.

## Regras de negócio

- **BR-1** Só clientes logados salvam favoritos. Um visitante que toca no coração é convidado
  a entrar, e nada é salvo.
- **BR-2** Os favoritos ficam salvos na conta, no servidor: continuam lá depois de sair e
  entrar de novo, ou de entrar em outro dispositivo.
- **BR-3** Tocar de novo no coração de um favorito remove o produto dos favoritos.
- **BR-4** O perfil mostra a lista "Meus favoritos". Cada item pode ir para o carrinho
  exatamente como no cardápio, inclusive com a exigência de localização de entrega.
- **BR-5** Se um produto favorito sair do cardápio, ele some da lista sem erro.
- **BR-6** Um cliente nunca vê nem altera os favoritos de outro cliente.

## Critérios de aceite

- **AC-1** Dado que estou logado, quando toco no coração de um produto, então ele aparece
  marcado e entra em "Meus favoritos".
- **AC-2** Dado um produto favorito, quando toco no coração de novo, então ele sai de "Meus
  favoritos".
- **AC-3** Dado que saí e entrei de novo, então meus favoritos continuam lá.
- **AC-4** Dado que não estou logado, quando toco no coração, então sou convidado a entrar e
  nada é salvo.
- **AC-5** Dado um item em "Meus favoritos", quando o adiciono ao carrinho, então o
  comportamento é o mesmo do cardápio.
- **AC-6** Dado que outro cliente tem favoritos, quando estou logado com a minha conta, então
  não vejo os favoritos dele, nem pela tela nem pela API.

## Fora de escopo

- Favoritos para visitantes guardados no navegador e juntados à conta depois.
- Compartilhar a lista de favoritos.
- Favoritar uma personalização específica de um item (só o produto).

## Perguntas para o PO (decidir antes do portão do plano)

- **Q-1 Ordem da lista.** Mais recentes primeiro, ou na ordem do cardápio?
- **Q-2 Limite.** Existe um número máximo de favoritos por conta? Se sim, qual, e o que o
  cliente vê ao chegar nele?

## Links

- Issue: [#15](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/15)
- Pontos de partida no código: `database/schema.sql`, `server/authRepository.mjs`,
  `server/index.mjs` (rotas `/api/auth/*`, `requireUserId`), `src/components/Menu/ProductCard.tsx`,
  `src/components/Profile/ProfilePage.tsx`, `src/stores/authStore.ts`
