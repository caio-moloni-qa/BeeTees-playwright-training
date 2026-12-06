# Nova sessão a cada login

**Tipo:** Correção de segurança · **Exercício:** nível avançado
**Slug:** `session-fixation` · **Prefixo dos cenários:** `SF` (ex.: `@SF-01`)
**Autor:** Caio Moloni (PO do exercício) · **Criada em:** 2026-12-06
**Origem:** risco registrado no plano de `password-reset` (`.adlc/password-reset/implementation-plan.md`)

## Problema

Quando alguém entra na conta, o servidor continua usando o mesmo identificador de sessão que
o navegador já tinha antes do login (cookie `bt_sid`). Se outra pessoa conseguir plantar esse
identificador no navegador da vítima antes do login (computador compartilhado, link
malicioso, cookie injetado), ela passa a ter acesso à conta logo depois que a vítima entra.
Esse ataque se chama **fixação de sessão**.

## Resultado esperado

Entrar na conta sempre gera uma sessão nova. Um identificador conhecido antes do login não
vale nada depois, e o cliente não percebe diferença nenhuma no uso.

**User story:** Como cliente, quero que entrar na minha conta crie uma sessão nova, para que
ninguém que conhecia a minha sessão anterior consiga usar a minha conta.

## Regras de negócio

- **BR-1** Ao entrar (login) e ao criar conta (cadastro), o servidor emite um identificador
  de sessão **novo**. O identificador anterior deixa de dar acesso à conta.
- **BR-2** A localização de entrega escolhida antes de entrar continua valendo depois.
- **BR-3** Ao sair (logout), o identificador também é trocado, e o antigo não dá mais acesso.
- **BR-4** O carrinho, que fica no navegador, não muda.
- **BR-5** Sessões abertas da mesma conta em **outros dispositivos** continuam válidas.

## Critérios de aceite

- **AC-1** Dado que meu navegador já tinha uma sessão antes do login, quando entro, então o
  cookie de sessão muda de valor.
- **AC-2** Dado o identificador de antes do login, quando alguém faz uma requisição com ele
  depois do meu login, então essa requisição não está logada na minha conta.
- **AC-3** Dado que escolhi uma localização de entrega antes de entrar, quando entro, então
  ela continua escolhida.
- **AC-4** Dado que saí da conta, quando alguém usa o identificador da sessão logada, então
  não tem acesso à conta.
- **AC-5** Dado que crio uma conta nova, então a sessão logada usa um identificador diferente
  do que o navegador tinha.
- **AC-6** Dado que estou logado em dois dispositivos, quando entro de novo em um deles, então
  o outro continua logado.

## Fora de escopo

- Guardar sessões em banco (hoje ficam em memória).
- Mudar as flags do cookie (`Secure`, `SameSite`).
- Expirar sessões por inatividade.

## Perguntas para o PO (decidir antes do portão do plano)

- **Q-1 O que mais troca a sessão?** Além de login, cadastro e logout, a sessão deve ser
  renovada ao alterar dados sensíveis do perfil (e-mail)?

## Links

- Issue: [#17](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/17)
- Pontos de partida no código: `server/index.mjs` (`getSession`, `setSessionCookie`, rotas
  `/api/auth/login`, `/api/auth/signup`, `/api/auth/logout`). Compare com
  `signOutUserEverywhere` do reset de senha.
- Este exercício pede threat model **obrigatório** no plano.
