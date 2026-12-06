# Geocodificação offline no CI

**Tipo:** Mudança de infraestrutura de teste · **Exercício:** nível avançado
**Slug:** `offline-geocoding` · **Prefixo dos cenários:** `OG` (ex.: `@OG-01`)
**Autor:** Caio Moloni (PO do exercício) · **Criada em:** 2026-12-06
**Origem:** PR #18. O primeiro run do `validate` teve 46 falhas, e o rerun passou 104/104 sem
mudar nada no código.

## Problema

O `/api/geocode` chama dois serviços públicos, ViaCEP e Nominatim (OpenStreetMap), em toda
busca de CEP. Uns 46 dos 104 testes Playwright salvam uma localização antes de qualquer outra
coisa. Quando um desses serviços fica lento, limita o runner do CI ou cai, o PR inteiro fica
vermelho sem nenhuma relação com a mudança. Cada build vermelho que não é culpa do autor
ensina o time a "rodar de novo até passar", e esse é justamente o hábito que a linha ADLC
quer acabar.

## Resultado esperado

O CI e a verificação de STG resolvem os CEPs usados nos testes a partir de respostas gravadas
no repositório, sem chamar os serviços públicos. O mesmo commit dá o mesmo resultado com os
serviços no ar ou fora. Produção e desenvolvimento local continuam usando os serviços reais.
Uma checagem de contrato separada avisa quando os serviços reais deixam de bater com o que
foi gravado.

**User story:** Como pessoa que abre um PR, quero que o pipeline só falhe por causa da minha
mudança, para que um build vermelho sempre signifique algo que eu preciso olhar.

## Regras de negócio

- **BR-1** O modo gravado só liga com uma variável de ambiente explícita. Por padrão, fica
  desligado.
- **BR-2** Com o modo gravado ligado e `NODE_ENV=production`, o servidor se recusa a subir.
  Sempre que o modo está ligado, o servidor registra um aviso ao iniciar.
- **BR-3** No modo gravado, o servidor não faz nenhuma requisição ao ViaCEP nem ao Nominatim.
- **BR-4** As gravações são as respostas **brutas** dos provedores, capturadas dos serviços
  reais. Elas passam pelo mesmo código de parsing das respostas ao vivo, então o parsing
  continua testado.
- **BR-5** Uma resposta servida de uma gravação diz isso: o campo `provider` vale `"recorded"`.
- **BR-6** Não mudam a resolução de loja, a normalização de endereço nem o formato da resposta
  de `/api/geocode`.

## Critérios de aceite

- **AC-1** Dado o modo gravado ligado, quando cada CEP de `playwright/data/testData.ts` é
  buscado, então os campos do endereço e a loja resolvida (ou a mensagem de "não entregamos")
  são os mesmos de quando se usam os serviços reais, e `provider` vale `"recorded"`.
- **AC-2** Dado o modo gravado ligado, quando é buscado um CEP sem gravação, então a resposta
  segue a decisão do PO na Q-1.
- **AC-3** Dado o modo gravado ligado e os serviços inacessíveis, quando é buscado um CEP
  gravado, então a busca funciona.
- **AC-4** Dado o modo gravado desligado, quando um CEP é buscado, então os serviços reais são
  chamados como hoje, e `provider` vale `"viacep"` ou `"nominatim"`.
- **AC-5** Dado `NODE_ENV=production` e o modo gravado ligado, quando o servidor inicia, então
  ele sai com um erro que cita o nome da variável.
- **AC-6** Dado um run de PR (`pr-validation.yml`) ou uma verificação de STG
  (`verify-stg.yml`), quando a suíte Playwright roda, então o modo gravado está ligado.
- **AC-7** Dado que a checagem de contrato roda contra os serviços reais, quando a resposta de
  um provedor para um CEP gravado deixa de produzir o endereço gravado, então a checagem falha
  e cita o CEP e o campo que mudou. Onde e quando ela roda segue a decisão do PO na Q-3.

## Fora de escopo

- Cache ou gravação de tráfego real em produção.
- Gravar endereços quaisquer: só os CEPs que os testes usam.
- Mudar a lista de lojas, a resolução de loja ou a UI do painel de localização.
- Interceptar no navegador com `page.route`, porque isso pularia o código do servidor que a
  gente quer testar.

## Perguntas para o PO (decidir antes do portão do plano)

- **Q-1 CEP sem gravação, com o modo gravado ligado.**
  (a) Responder 404 com a mensagem de hoje ("No address found"): mundo fechado, totalmente
  determinístico.
  (b) Cair para os serviços reais: mais cômodo, mas a dependência de rede volta sem ninguém
  perceber.
- **Q-2 Desenvolvimento local.**
  (a) Desligado por padrão: `npm run dev:all` continua chamando os serviços reais.
  (b) Ligado por padrão em desenvolvimento, com uma variável para desligar.
- **Q-3 Onde roda a checagem de contrato (AC-7).**
  (a) Num workflow próprio, agendado uma vez por dia e sem bloquear nada, que abre ou atualiza
  uma issue quando falha.
  (b) Num job do `pr-validation.yml` que pode falhar sem bloquear o merge.
  (c) Só manualmente (`workflow_dispatch`).

## Links

- Issue: [#19](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/19)
- Pontos de partida no código: `server/index.mjs` (rota `/api/geocode`,
  `searchNominatimForPostal`), `server/viacep.mjs`, `server/geocode.mjs`
  (`parseAddressFromNominatim`), `playwright/data/testData.ts` (`ZIPS`). No CI:
  `.github/workflows/pr-validation.yml` e `verify-stg.yml`. Para comparar, veja como
  `ADLC_DEV_ROUTES` liga rotas só de teste (`server/devRoutes.mjs`).
- Este exercício pede threat model **obrigatório** no plano. A ameaça principal é o modo
  gravado chegar a produção.
- Plano: `implementation-plan.md` · Suíte: `offline-geocoding.feature` · Receitas: `recipes/`
