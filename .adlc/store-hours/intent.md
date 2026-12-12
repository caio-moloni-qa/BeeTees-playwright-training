# Horário de funcionamento das lojas

**Tipo:** Feature · **Exercício:** nível intermediário
**Slug:** `store-hours` · **Prefixo dos cenários:** `SH` (ex.: `@SH-01`)
**Autor:** Caio Moloni (PO do exercício) · **Criada em:** 2026-12-06

## Problema

Hoje dá para fazer um pedido a qualquer hora, mesmo com a loja fechada. Esses pedidos não
podem ser atendidos, o cliente espera à toa e a loja precisa cancelar à mão no dia seguinte.

## Resultado esperado

O cliente sabe se a loja dele está aberta e quando abre, e um pedido só pode ser feito com a
loja aberta.

**User story:** Como cliente, quero saber se a loja que me atende está aberta, para não fazer
um pedido que não vai chegar.

## Regras de negócio

- **BR-1** Cada loja tem um horário semanal, por dia da semana, e pode ficar fechada o dia
  todo. O horário vale no **fuso da loja**: Londrina e São Paulo em `America/Sao_Paulo`,
  Nova York em `America/New_York`.
- **BR-2** O banner da loja mostra o estado atual: "Aberta agora · fecha às 23h" ou
  "Fechada · abre amanhã às 11h". Se fecha depois da meia-noite, o horário vale para o dia em
  que abriu.
- **BR-3** Com a loja fechada, o cliente ainda navega e monta o carrinho, mas não consegue
  finalizar o pedido. A tela de checkout diz quando a loja abre.
- **BR-4** O servidor também recusa pedidos para loja fechada. Não basta esconder o botão.

## Critérios de aceite

- **AC-1** Dado que minha loja está aberta, então o banner mostra "Aberta agora" e o horário
  em que fecha.
- **AC-2** Dado que minha loja está fechada, então o banner mostra "Fechada" e quando abre de
  novo.
- **AC-3** Dado que minha loja está fechada, quando vou ao checkout, então não consigo
  finalizar e vejo quando a loja abre.
- **AC-4** Dado um horário que passa da meia-noite (ex.: sexta 18h–2h), quando é sábado à
  1h30, então a loja aparece aberta.
- **AC-5** Dado que a loja de Nova York e a de São Paulo têm o mesmo horário local, então
  cada uma abre e fecha no próprio fuso.
- **AC-6** Dado que a loja está fechada, quando alguém envia um pedido direto pela API, então
  o pedido é recusado.

## Fora de escopo

- Feriados e horários especiais.
- Agendar pedidos para quando a loja abrir.
- Tela de administração para editar horários.

## Perguntas para o PO (decidir antes do portão do plano)

- **Q-1 Pedido no limite.** O cliente abriu o checkout com a loja aberta e enviou o pedido
  um minuto depois de ela fechar. Aceita ou recusa?
- **Q-2 Fuso exibido.** Para um cliente navegando de outro fuso, o banner mostra o horário
  no fuso da loja (com a indicação) ou no fuso do cliente?

## Links

- Issue: [#16](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/16)
- Pontos de partida no código: `src/data/stores.ts`, `src/types/store.ts`,
  `src/components/Menu/StoreBanner.tsx`, `src/components/Checkout/CheckoutPage.tsx`,
  `server/index.mjs` (`POST /api/orders`)
- Dica de teste: dá para controlar o relógio no Playwright (`page.clock`). O servidor também
  precisa de um jeito determinístico de saber "que horas são" nos testes.
