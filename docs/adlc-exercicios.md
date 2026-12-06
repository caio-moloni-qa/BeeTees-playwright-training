# Exercícios ADLC: guia do aluno

Neste exercício você leva uma feature do BeeTee's pela **linha ADLC**: da intenção escrita
pelo PO até o código testado, mergeado e verificado. Os agentes do Claude Code fazem o
trabalho repetitivo (rascunhar plano, cenários, testes e código). **Você decide**: revisa,
corrige e aprova cada portão.

O mapa completo da linha está em [`.adlc/README.md`](../.adlc/README.md). Este guia é o
caminho prático.

## 1. Os exercícios

| Issue | Intenção | Nível | O que você vai praticar |
|---|---|---|---|
| [#14](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/14) | `allergen-filter`, filtro de restrições alimentares | Iniciante | A linha inteira num caso simples: dado novo no catálogo, UI, cenários `@ui`, sem threat model |
| [#15](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/15) | `favorites`, favoritos do cliente | Iniciante+ | Dado por usuário e autorização (AC-6). Na etapa 4, uma receita com **escritas** aprovadas uma a uma |
| [#16](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/16) | `store-hours`, horário de funcionamento | Intermediário | Testes que dependem de **tempo** e de **fuso**: controlar o relógio no navegador e no servidor |
| [#17](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/17) | `session-fixation`, nova sessão a cada login | Avançado · segurança | Uma correção de segurança: threat model é o centro do plano, e os cenários são quase todos `@api` |
| [#19](https://github.com/caio-moloni-qa/BeeTees-playwright-training/issues/19) | `offline-geocoding`, geocodificação offline no CI | Avançado · infraestrutura | Tirar uma dependência externa do CI: respostas gravadas, uma trava contra produção no threat model, e um workflow novo de checagem de contrato |

**Exemplos resolvidos para comparar** (não copie, compare depois de tentar):

| Exemplo | Por que olhar |
|---|---|
| [`.adlc/hunger-meter/`](../.adlc/hunger-meter/) | Linha completa; o plano achou um defeito (DT-06) e passou por reaprovação |
| [`.adlc/promo-codes/`](../.adlc/promo-codes/) | Decisão de PO (Q-1) que mudou o plano; teste `@api` provando um problema real (PC-10) |
| [`.adlc/password-reset/`](../.adlc/password-reset/) | Threat model com 6 ameaças, cada uma com teste; uma regra de negócio que contradizia outra |

## 2. Papéis

Uma pessoa nunca aprova o próprio trabalho.

| Papel | Quem | Aprova |
|---|---|---|
| **PO** | Mentor | A intenção (`intent`) e as respostas das perguntas |
| **Dev** | Aluno A | O plano (`plan`) e o código (`code`) do colega |
| **SDET** | Aluno B | A suíte (`suite`) e os testes (`tests`) do colega |
| **Revisor** | Mentor ou colega | O PR no GitHub |

Trabalhando sozinho? Faça as duas funções, mas peça a outra pessoa para revisar o PR.

> Os comandos `npm run adlc -- approve …` **só funcionam no seu terminal**. Eles se recusam a
> rodar dentro do Claude Code. Agente rascunha; pessoa aprova.

## 3. Preparar a máquina

```bash
npm ci
npx playwright install chromium
docker compose up -d && npm run db:setup
ADLC_DEV_ROUTES=1 npm run dev:all       # deixe rodando num terminal só para isso
npm run adlc:replay                     # dados de teste das features existentes
npm test && npm run test:unit           # tudo verde antes de começar
gh auth login                           # para issues e PRs
```

No Windows (PowerShell), o app sobe com `$env:ADLC_DEV_ROUTES="1"; npm run dev:all`.

## 4. A linha, passo a passo

Antes de cada passo, rode `npm run adlc -- status <slug>`. Ele diz o que vem a seguir e quem
é o dono.

### 0. Pegar a issue

Atribua-se à issue, leia a intenção inteira (`.adlc/<slug>/intent.md`) e crie a branch:
`git switch -c feature/<slug> origin/master`.

### 1. Intenção: o PO decide

- Leia as **perguntas para o PO** no comentário da issue. Elas não são decoração: cada
  resposta muda o plano.
- Discuta na issue. O PO responde, a decisão vai para o `intent.md`, e o PO aprova:
  `npm run adlc -- approve <slug> intent`.
- Achou uma regra que contradiz outra, ou um AC que não dá para testar? **Isso é um achado.**
  Comente na issue antes de seguir. Foi assim que pegamos a BR-5 do reset de senha.

### 2. Plano: `/adlc-plan <slug>`

O agente `planning-lead` escreve `implementation-plan.md`. Revise antes de aprovar:

- Todo AC e toda BR aparecem na tabela de cobertura, com um `DT-xx`?
- As fatias são pequenas o bastante para escrever o teste antes do código?
- O **threat model** está lá, ou está "não necessário" com um motivo de verdade? (No #17 ele
  é obrigatório.) Toda ameaça tem um teste.
- Os caminhos de arquivo existem? Agente às vezes inventa.

Aprovar: `npm run adlc -- approve <slug> plan`. Mudou o plano depois? O portão fica
**stale** e precisa de nova aprovação. Isso é proposital.

### 3. Suíte de aceitação: `/qe-step <slug>`

O `test-proposer` escreve o `.feature`, e o `test-critic` o desafia por até 3 rodadas. Cada
cenário precisa de:

| Tag | Valores |
|---|---|
| id | `@<PREFIXO>-nn` (o prefixo está no `intent.md`) |
| disposição | `@ready` · `@blocked` (com `# blocked: AAAA-MM-DD motivo`) · `@needs-human` |
| prioridade | `@P0`–`@P3`, com `# priority: motivo` logo acima |
| camada | `@ui` · `@api` · `@integration` · `@unit` |

Confira com `npm run adlc -- check <slug>`. O SDET aprova: `npm run adlc -- approve <slug> suite`.

### 4. Dados de teste: `/qe-step <slug> data`

- Leituras na API rodam livres. **Toda escrita** (POST/PUT/DELETE) espera o seu "sim".
- O que funcionou vira uma receita em `.adlc/<slug>/recipes/`. Teste o replay com
  `npm run adlc -- replay <slug>`.
- **Nunca** coloque e-mail, id ou senha de cliente como literal numa receita. Os valores
  capturados ficam em `playwright/.fixtures/`, fora do git.
- Se o estado muda a cada teste (como no reset de senha), cada teste cria o próprio usuário
  descartável. Veja `signUpThrowaway` em `playwright/helpers/api.ts`.

### 5. Testes de aceitação: `/qe-tests <slug>`

- Título termina com as tags do cenário: `… @ui @P1 @AL-03`.
- `@blocked` vira `test.fixme`, já escrito inteiro.
- **Rode e veja falhar antes do código existir**, pelo motivo certo. Um teste que passa sem a
  feature não prova nada.
- O SDET aprova: `npm run adlc -- approve <slug> tests`. Se algum `@ready` estiver sem teste,
  o comando recusa.

### 6. Código: `/adlc-implement <slug>`

Para cada fatia do plano:

```
write-tests → verify-red → write-impl → verify-green → plan-compliance → commit
```

- `verify-red`: o teste falha pelo motivo certo, não por typo ou import.
- `plan-compliance`: todos os `DT-xx` da fatia existem e passam. Se o plano estiver errado,
  **pare**, proponha a mudança e peça nova aprovação. Não improvise fora do plano.
- Depois rode a pilha de revisão: `/adlc-review <slug>`.
- O dev aprova: `npm run adlc -- approve <slug> code`.

### 7. Pull request

- Use o template, cole o `status` e escreva `Closes #<issue>`.
- **Commite os `status.json`** depois de cada aprovação. É assim que o CI enxerga os portões.
- O CI precisa de `gates` verde (todos os portões aprovados e válidos) e `validate` verde
  (build, testes unitários, lint da suíte, replay e Playwright).

### 8 a 10. Build, release e verificação

Ficam com o mentor. Depois do merge, o build é publicado, um PR de release aponta
`environments/stg/release.json` para ele, e o `verify-stg` roda os testes daquela versão.

## 5. Quando algo dá errado

| Situação | O que fazer |
|---|---|
| `status` mostra um portão **stale** | O arquivo mudou depois da aprovação. Revise a diferença e peça nova aprovação. |
| `approve tests` recusa | Algum `@ready` está sem teste ativo, ou o título está sem a prioridade certa. Rode `adlc check <slug>`. |
| O estado de dados não pode ser criado por nenhuma chamada | Marque o cenário como `@needs-human`, com o que falta. Não force. |
| A receita falha no replay | O dado mudou. Grave a receita de novo com `/qe-step <slug> data`. |
| O teste falha por causa do **app** | Não enfraqueça a asserção. É um achado: registre e corrija no código. |
| `gates` vermelho no CI | Algum portão pendente ou stale, ou o `status.json` não foi commitado. |
| Teste de UI passa local e falha no CI | Procure corrida de tempo ou dependência externa. Veja o teste "Lookup button is disabled", que segura a requisição com `page.route`. |

## 6. Como o mentor avalia

- [ ] As perguntas do PO foram discutidas na issue antes do plano.
- [ ] Todo AC/BR está no plano e na suíte; toda ameaça tem teste.
- [ ] As prioridades têm motivo; os `@needs-human` têm o que falta.
- [ ] Os testes falharam antes do código, e pelo motivo certo.
- [ ] Nenhum dado real ou segredo em receita, teste ou commit.
- [ ] Commits pequenos, um por fatia, com os `DT-xx` na mensagem.
- [ ] Ninguém aprovou o próprio trabalho.
- [ ] PR verde, com `Closes #n`.
