# FE-4 — Transações com filtros, agrupamento por dia e origem; Painel por mês com resumo da API, saldo em contas, top categorias e próximas faturas

## História de usuário
Como usuário do MoneyMonkey, quero filtrar minhas transações por mês, tipo, categoria, origem e conta, vê-las agrupadas por dia e saber quais vieram do banco, e quero que o Painel mostre o mês que eu escolher com entradas, saídas, resultado, o saldo real das minhas contas, onde mais gastei e quanto vem nas próximas faturas, para entender meus gastos e meu saldo de relance.

## Origem do ticket
Pedido do usuário: "melhorias na UX/UI para melhor ver os gastos, transações, saldo, com o pluggy". Desenho em ARQ-1: `docs/api-contract.md` (filtros novos de `GET /api/transaction`, campos novos de `TransactionResponse`/`TransactionRequest`, `TransactionFilter`, Reports, Bank Accounts) e `MoneyMonkeyDocs/01-relatorios.md` / `02-open-finance-arquitetura.md` (seção "Telas").

**Roda depois do FE-2** e **pode rodar em paralelo com o FE-3**. Este ticket **consome sem alterar** o que o FE-2 entrega:
- `ReportService` (`getMonthlySummary`, `getSpendingByCategory`, `getCreditCardCommitment`) e `report.model.ts`;
- `BankAccountService.getAll()` e `bank-account.model.ts`;
- enum `TransactionSource` em `enums.model.ts`;
- `core/utils/month.ts` (`YearMonth`, `currentYearMonth`, `addMonths`, `firstDayOfMonth`, `lastDayOfMonth`, `monthLabel`, `shortMonthLabel`, `formatChangePercent`, `changePercentAriaLabel`);
- `MonthPickerComponent` (`app-month-picker`) e `CategoryBarsComponent` (`app-category-bars`).

Estado atual relevante (confirmado no código):
- `transactions.component.ts`: carrega `getAll()` sem filtro, lista plana com data no meta, totais de todas as transações (`"todas as transações"`), formulário sob demanda (UX-9/UX-10) que **insere** a transação criada no topo da lista.
- `dashboard.component.ts`: saldo total calculado no navegador sobre **todas** as transações; mini-cards do mês calculados no navegador; mini-card "Cartões · faturas do mês" com `GET /api/creditcard` + uma `GET .../fatura` por cartão; "Transações recentes" (5).

## Endpoints/DTOs envolvidos
Todos `[auth]`. Nomes exatos de `docs/api-contract.md`. Enums como **número**.

- **`GET /api/transaction`** com query params opcionais (novo em ARQ-1): `from`, `to` (date), `type` (`TransactionType`), `categoryId`, `source` (`TransactionSource`: `0` = Manual, `1` = OpenFinance), `bankAccountId`. Combinados com E. **400** se `from > to`.
- **`TransactionResponse`** ganha `source: TransactionSource` (sempre presente), `bankAccountId?`, `externalCategory?`, `isInternalTransfer: boolean`.
- **`TransactionRequest`** ganha `isInternalTransfer?: boolean` (default `false` na API).
- **`TransactionFilter`** (tipo só do frontend, definido no contrato): `{ from?, to?, type?, categoryId?, source?, bankAccountId? }`.
- **`GET /api/report/monthly-summary`** → `MonthlySummaryResponse` (via `ReportService` do FE-2).
- **`GET /api/report/spending-by-category`** → `SpendingByCategoryResponse` (via `ReportService`).
- **`GET /api/report/credit-card-commitment`** → `CreditCardCommitmentResponse` (via `ReportService`).
- **`GET /api/accounts`** → `BankAccountResponseList { bankAccountResponses, totalBalance, creditCardBalance }` (via `BankAccountService`).
- **`GET /api/category`** (já consumido) e **`POST /api/transaction`** (já consumido).

`isInternalTransfer = true` (contrato): a transação aparece na lista mas **não entra nos relatórios**. Este ticket aplica a mesma regra aos totais exibidos na tela de Transações.

## Decisões de PO
- **D1 — Transações abrem no mês atual** (antes: todas). A navegação de mês usa `app-month-picker` **sem `max`** (transações com data futura existem). Não há opção "todo o período" nesta rodada.
- **D2 — Filtros de API vs. cliente.** Mês, tipo, categoria, origem e conta vão como query params (nova requisição a cada mudança). A busca por nome é **só no cliente**, sobre o que já veio.
- **D3 — Totais da tela de Transações ignoram transferências internas** e refletem exatamente o que está visível (filtros + busca). Assim batem com os Relatórios.
- **D4 — Depois de criar uma transação, a lista é recarregada** com os filtros atuais (em vez de inserir no topo), porque a transação nova pode não pertencer ao filtro atual.
- **D5 — Badge de origem só em importadas.** Manual não ganha badge (menos ruído). Importada: `"Banco · {BankAccountResponse.name}"`, com `title` = `"{institutionName} · {name}"`; sem conta correspondente → `"Banco"`.
- **D6 — Painel por mês com dados da API.** O herói passa a ser `accumulatedBalance` rotulado **"Resultado acumulado"** (R7 de `01-relatorios.md`: não é saldo de banco). O saldo real fica no card "Saldo em contas". Sai o cálculo no navegador sobre todas as transações.
- **D7 — "Cartões · faturas do mês" vira "Próximas faturas"**, a partir de `credit-card-commitment`. Saem do Painel as chamadas `GET /api/creditcard` e `GET /api/creditcard/{id}/fatura`. Substitui os critérios 11–16 do UX-7 e o mini-card Cartões do UX-10.
- **D8 — "Saldo em contas" sem contas vira empty-state com link para `/accounts`** (não é ocultado), para o usuário descobrir a conexão com bancos.
- **D9 — Seções do Painel que não dependem do mês** (Saldo em contas, Próximas faturas) **não** são recarregadas ao trocar de mês.
- **D10 — Respostas atrasadas descartadas** (ex.: `switchMap`) em toda requisição que depende de filtro/mês: só a última resposta é exibida.

## Critérios de aceite (Given/When/Then)
Testes com `provideHttpClient()` + `provideHttpClientTesting()`, `LOCALE_ID` `pt-BR` + `registerLocaleData(localePt)`, `jasmine.clock().mockDate(new Date(2026, 11, 15, 10, 0))` (15/12/2026 local) salvo indicação. Fixtures de `TransactionResponse` passam a incluir `source` e `isInternalTransfer`. `[inspeção]` = checagem visual pelo QA em ≥ 960px e 375px.

### A. Model e service de transações
1. `TransactionResponse`, `TransactionRequest` e `TransactionFilter` em `transaction.model.ts` têm exatamente os campos do contrato (inclusive `source: TransactionSource`, `isInternalTransfer: boolean`, `bankAccountId?`, `externalCategory?`, `TransactionRequest.isInternalTransfer?`). `npm run build` compila.
2. `TransactionService.getAll()` sem argumento faz `GET <apiBaseUrl>/api/transaction` **sem nenhum query param** (regressão do MVP-2).
3. `getAll({ from: '2026-12-01', to: '2026-12-31', type: TransactionType.Entrada, source: TransactionSource.Manual })` envia `from=2026-12-01`, `to=2026-12-31`, `type=0`, `source=0` (os zeros **são enviados**). `getAll({ categoryId: 3, bankAccountId: 9, type: TransactionType.Saida, source: TransactionSource.OpenFinance })` envia `categoryId=3`, `bankAccountId=9`, `type=1`, `source=1`. Campos `undefined` ou `null` não aparecem na URL.

### B. Transações — carregamento e filtros
4. When `/transactions` abre (15/12/2026), Then: 1 `GET /api/transaction?from=2026-12-01&to=2026-12-31` (sem outros params), 1 `GET /api/category`, 1 `GET /api/accounts`. O `app-month-picker` mostra `"dezembro de 2026"`.
5. A barra de filtros fica entre o cabeçalho ("Transações" + "+ Nova transação") e a lista, nesta ordem: `"Buscar por nome"` (input `type="search"`, placeholder `"Buscar por nome…"`), `"Tipo"` (select: `Todos`, `Entrada`, `Saída`), `"Categoria"` (select: `Todas` + categorias), `"Origem"` (select: `Todas`, `Manual`, `Banco`), `"Conta"` (select: `Todas` + contas), e o seletor de mês. Todo controle tem `<label>` visível associado (ou `aria-label` igual ao rótulo, se o rótulo for visualmente oculto por espaço — preferir visível).
6. When o usuário vai para o mês anterior, Then nova requisição com `from=2026-11-01&to=2026-11-30` (mantendo os demais filtros). When vai de dezembro/2026 para o próximo, Then `from=2027-01-01&to=2027-01-31`.
7. When escolhe Tipo `Saída`, Then nova requisição com `type=1`; `Entrada` → `type=0`; `Todos` → sem `type`. Com Tipo escolhido, o select Categoria mostra só categorias daquele `type`; se a categoria selecionada for do outro tipo, ela volta para `Todas` **na mesma** requisição (não sai uma requisição com a combinação inválida).
8. When escolhe uma categoria, Then nova requisição com `categoryId=<id>` (número). O rótulo de cada opção é `"Nome (Entrada|Saída)"` (padrão do MVP-6).
9. When escolhe Origem `Manual`, Then `source=0` e o select Conta fica `disabled` e volta para `Todas` (sem `bankAccountId`); `Banco` → `source=1`; `Todas` → sem `source`.
10. Given `GET /api/accounts` com 2 contas, Then o select Conta lista `"Banco Aurora (fictício) · Conta Corrente"` etc. (`institutionName · name`) com valor numérico `bankAccountId`. When escolhe uma conta, Then nova requisição com `bankAccountId=<id>` e Origem passa a `Banco` (`source=1`) se estava `Todas`. Given `bankAccountResponses: []` ou erro em `GET /api/accounts`, Then o filtro Conta **não** é renderizado (falha silenciosa) e a tela segue normal.
11. **Busca.** When digita `"  mercado "` na busca, Then **nenhuma** requisição nova é feita e só ficam visíveis as transações cujo `transactionName` contém "mercado" ignorando maiúsculas/minúsculas e acentos (`"Supermercado Pão de Açúcar"` e `"MERCADO livre"` aparecem; `"Farmácia"` não). Busca vazia ou só espaços → sem filtro.
12. **Limpar filtros.** Given qualquer um de Tipo/Categoria/Origem/Conta/Busca diferente do padrão, Then aparece o botão `"Limpar filtros"`. When clicado, Then esses 5 voltam ao padrão, o **mês é mantido**, sai uma requisição só com `from`/`to`, e o botão some. Sem filtro ativo, o botão não está no DOM.
13. **Respostas atrasadas (D10).** Given a requisição de dezembro pendente, When o usuário troca para novembro e a resposta de novembro chega antes da de dezembro, Then a lista mostra novembro e continua mostrando novembro depois que a resposta de dezembro chega (ou ela foi cancelada).

### C. Transações — lista agrupada por dia
14. Given transações de 15/12 (2), 14/12 (1) e uma sem `transactionDate`, Then a lista tem um grupo por dia em ordem de data **decrescente**, cada um com cabeçalho (`<h3>` ou elemento com `role="heading"`) no formato `"terça-feira, 15 de dezembro"` (DatePipe `EEEE, d 'de' MMMM`, pt-BR, montando a data a partir de `yyyy-MM-dd` como data **local** — nunca `new Date('2026-12-15')`, que vira UTC), e um grupo final `"Sem data"`. Dentro do dia, a ordem é a recebida da API.
15. Cada cabeçalho de dia mostra o **resultado do dia** = Σ Entradas − Σ Saídas das transações visíveis daquele dia, **sem** as `isInternalTransfer`: `"+ R$ 100,00"`, `"− R$ 50,00"` (U+2212) ou `"R$ 0,00"`, com `aria-label="Resultado do dia: <valor>"`. O grupo "Sem data" segue a mesma regra.
16. Cada item mostra: nome; meta `"{categoria} · {forma de pagamento}"` (rótulos já existentes de `PAYMENT_METHOD_LABELS`; parte ausente omitida, sem `·` sobrando; sem categoria e sem pagamento → sem linha de meta); valor com sinal (regra atual). A data **não** se repete no item (está no cabeçalho do dia).
17. **Origem (D5).** Given `source = 1` e `bankAccountId = 9` existente em `GET /api/accounts` com `name "Conta Corrente"` e `institutionName "Banco Aurora (fictício)"`, Then o item tem um badge (classe `transaction-item__source`) com o texto `"Banco · Conta Corrente"` e `title="Banco Aurora (fictício) · Conta Corrente"`. Given `source = 1` sem `bankAccountId` ou com id fora da lista → badge `"Banco"`. Given `source = 0` → sem badge.
18. **Transferência interna.** Given `isInternalTransfer = true`, Then o item tem a classe `transaction-item--internal` (estilo atenuado) e um badge `"Transferência interna"` com a dica visível ou em `title`: `"Não entra nos totais nem nos relatórios"`. O valor aparece normalmente com sinal.
19. **Totais (D3).** O resumo acima da lista mostra `"Entradas"`, `"Saídas"` e `"Resultado"` = somas das transações **visíveis** (após filtros e busca), sem `isInternalTransfer`, com o texto auxiliar `"em dezembro de 2026 · transferências internas não entram"`, e a contagem `"N transações"` (todas as visíveis, inclusive internas; `1 transação`).
20. **Vazio.** Given resposta vazia **sem** filtros ativos, Then `"Nenhuma transação em dezembro de 2026."` (classe `empty-state`). Given vazia (da API ou pela busca) **com** filtro ativo, Then `"Nenhuma transação encontrada com esses filtros."` e o botão `"Limpar filtros"` visível. Os filtros e o seletor de mês continuam na tela nos dois casos.
21. **Carregando.** Na primeira carga, `"Carregando..."` (classe `loading-state`) no lugar da lista. Nas recargas (troca de filtro/mês), a lista anterior continua visível com `aria-busy="true"` no contêiner da lista até a resposta chegar; depois `aria-busy` volta a `"false"` ou some.
22. **Erro.** Given erro (500/rede) ou 400, Then `"Não foi possível carregar as transações. Tente novamente."` com `role="alert"` (texto atual) e botão `"Tentar novamente"` que refaz a requisição com os mesmos filtros. Os filtros continuam utilizáveis.

### D. Transações — formulário
23. O formulário (UX-9/UX-10, inalterado no resto) ganha, depois de "Data (opcional)", um checkbox `"Transferência entre minhas contas"` com a ajuda `"Marque em pagamentos de fatura ou transferências entre contas suas. Não entra nos relatórios."`, desmarcado por padrão e resetado ao fechar.
24. When envia com o checkbox **marcado**, Then o `POST /api/transaction` inclui `isInternalTransfer: true`. Desmarcado → o corpo **não** contém a chave `isInternalTransfer` (payloads dos testes atuais continuam iguais).
25. **D4.** Given o `POST` responde 200, Then o painel fecha (foco volta ao botão do cabeçalho, como no UX-10) e é feita **uma nova** `GET /api/transaction` com os filtros atuais; a lista exibida é a dessa resposta (a transação não é mais inserida localmente). Erros de criação continuam como hoje (400 e rede).

### E. Painel — mês e resumo
26. When `/dashboard` abre (15/12/2026), Then são feitas exatamente: `GET monthly-summary?month=12&year=2026&includeCreditCardInstallments=true`, `GET spending-by-category?from=2026-12-01&to=2026-12-31&type=1&includeCreditCardInstallments=true`, `GET /api/accounts`, `GET credit-card-commitment`, `GET /api/transaction?from=2026-12-01&to=2026-12-31` e `GET /api/category`. **Não** são feitas `GET /api/creditcard` nem `GET /api/creditcard/{id}/fatura`.
27. O cabeçalho mantém a saudação e a data de hoje (UX-7) e ganha `app-month-picker` com `max` = mês atual. When vai para novembro, Then são refeitas **só** `monthly-summary` (`month=11`), `spending-by-category` (`from=2026-11-01&to=2026-11-30`) e `GET /api/transaction` (`from=2026-11-01&to=2026-11-30`); `accounts`, `credit-card-commitment` e `category` não (D9). Respostas atrasadas descartadas (D10).
28. **Herói (D6).** Given `MonthlySummaryResponse` do exemplo de `01-relatorios.md` (`accumulatedBalance 15420.1`), Then o herói mostra `R$ 15.420,10` com o rótulo `"Resultado acumulado"` e a legenda `"tudo o que está registrado no app até o fim de dezembro de 2026"`. Valor negativo → `"− R$ …"` (U+2212). O texto antigo `"entradas − saídas de todas as transações"` não existe mais.
29. **Mini-cards.** Três cards, nesta ordem: `"Entradas do mês"` (`R$ 8.500,00`, variação `"= 0,0% vs nov/2026"`), `"Saídas do mês"` (`R$ 6.230,40`, `"▼ 11,1% vs nov/2026"`, e `"inclui R$ 1.830,40 de faturas de cartão"` quando `creditCardExpense > 0`), `"Resultado do mês"` (`+ R$ 2.269,60`, e `"47 lançamentos"`). Variação com `aria-label` de `changePercentAriaLabel`; `null`/ausente → `"sem comparação com nov/2026"`. Entradas e Saídas continuam links para `/transactions`; Resultado do mês é link para `/reports`. Hover/foco como no UX-10 (elevação no hover, contorno só em `:focus-visible`).
30. **Carregando/erro do resumo.** Pendente → herói e os 3 mini-cards mostram `"Carregando..."`. Erro → `"Não foi possível carregar o resumo do mês."` com `role="alert"` uma vez no herói (os mini-cards mostram `"—"`), e um botão `"Tentar novamente"` que refaz só `monthly-summary`.

### F. Painel — Saldo em contas
31. Given `GET /api/accounts` com as 3 contas do FE-3 (critério 17 de lá: `totalBalance 15082.17`, `creditCardBalance 1274.9`), Then o card `"Saldo em contas"` mostra `R$ 15.082,17`, a legenda `"saldo informado pelos bancos conectados"`, uma linha por conta **não cartão** com `name`, `institutionName` e `balance` (ordem recebida), a linha `"Faturas de cartões conectados: R$ 1.274,90"` quando `creditCardBalance > 0`, e o link `"ver contas"` para `/accounts`.
32. **Vazio (D8).** Given `bankAccountResponses: []`, Then o card mostra `"Conecte um banco para ver aqui o saldo real das suas contas."` (classe `empty-state`) e o link `"Ir para Contas"` para `/accounts`; sem valor de saldo.
33. **Carregando/erro.** Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar suas contas."` com `role="alert"` (sem botão de tentar de novo; o resto do Painel não é afetado).

### G. Painel — Gastos por categoria (top 5)
34. Given `SpendingByCategoryResponse` com 7 categorias, Then o card `"Onde você mais gastou"` com o subtítulo `"dezembro de 2026"` renderiza `app-category-bars` com `type = Saida` e `limit = 5` (5 itens), o texto `"+ 2 outras categorias"` (`"+ 1 outra categoria"` no singular; nada se ≤ 5) e o link `"ver relatório completo"` para `/reports`.
35. **Vazio/carregando/erro.** `categories: []` → `"Nenhum gasto registrado em dezembro de 2026."` (classe `empty-state`). Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar os gastos por categoria."` com `role="alert"`.

### H. Painel — Próximas faturas
36. Given o `CreditCardCommitmentResponse` do exemplo de `01-relatorios.md`, Then o card `"Próximas faturas"` lista os **3 primeiros** itens de `months` (ou menos), cada um com `shortMonthLabel` (`"dez/2026"`), o `totalValue` (`R$ 1.830,40`) e a divisão em texto `"Nubank R$ 1.430,40 · Inter R$ 400,00"`; abaixo, `"Total comprometido: R$ 4.380,00"` e os links `"ver cartões"` (`/credit-cards`) e `"ver relatório"` (`/reports`). Não muda com o seletor de mês (D9).
37. **Vazio/carregando/erro.** `cards: []` → `"Nenhum cartão cadastrado."` + link `"Cadastrar cartão"` para `/credit-cards`. `cards` não vazio e `months: []` → `"Nenhuma fatura futura."`. Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar as próximas faturas."` com `role="alert"`.

### I. Painel — Transações do mês
38. A seção "Transações recentes" passa a se chamar `"Transações de dezembro de 2026"` (muda com o mês), usa a resposta de `GET /api/transaction?from&to` do mês selecionado e mantém as regras do UX-7/MVP-7: as 5 mais recentes por `transactionDate` desc, sinal, categoria com fallback, link `"ver todas"` para `/transactions`. Item com `isInternalTransfer = true` mostra o badge `"Transferência interna"` (mesmo texto do critério 18). Vazio → `"Nenhuma transação em dezembro de 2026."`; carregando/erro como hoje (`"Não foi possível carregar suas transações. Tente novamente."`).

### J. Acessibilidade, layout e regressão
39. Painel: cada bloco é um `<section>` com `aria-labelledby` no seu título; a ordem de leitura é: cabeçalho (saudação + seletor de mês) → herói → mini-cards → Saldo em contas → Próximas faturas → Onde você mais gastou → Transações do mês. Transações: os grupos de dia são uma lista (`<ul>`/`<li>` ou `<section>` por dia) com cabeçalho; todo filtro é alcançável por Tab na ordem visual; badges têm texto (cor não é o único indicador).
40. [inspeção] Em ≥ 960px: Painel com herói + mini-cards no topo (como `mock-completo.pdf` p. 2), "Saldo em contas" e "Próximas faturas" lado a lado, "Onde você mais gastou" e "Transações do mês" lado a lado. Transações: barra de filtros numa linha como no mockup p. 3 (busca larga à esquerda, selects e mês à direita, podendo quebrar em 2 linhas a partir de 960px), cabeçalhos de dia discretos (texto `--mm-color-text-muted`, resultado alinhado à direita), badges como pills pequenas (`mm-type-pill`). Em 375px tudo em uma coluna, filtros empilhados, sem rolagem horizontal.
41. [inspeção] Contraste ≥ 4,5:1 nos textos, inclusive no item atenuado de transferência interna (atenuar com cor `--mm-color-text-muted`, não com `opacity` abaixo de 4,5:1).
42. `npx ng test --watch=false --browsers=ChromeHeadless` passa com 0 falhas e `npm run build` sem erros. Testes antigos de `transactions.component.spec.ts` e `dashboard.component.spec.ts` que conflitam com as decisões D1, D3, D4, D6 e D7 são **atualizados** para o comportamento novo (e listados no relatório do dev); os demais continuam passando sem mudança de asserção.

## Casos de borda
- **`type`/`source` = 0** nunca podem ser tratados como "falsy" e omitidos (critério 3).
- **Categoria de outro usuário** em `categoryId`: a API devolve lista vazia → empty-state com filtros.
- **`from > to`** não acontece (sempre do mesmo mês); se a API devolver 400, cai no erro do critério 22.
- **Conta removida** (FE-3 desconectou mantendo o histórico): `source = 1` e `bankAccountId` ausente → badge `"Banco"`.
- **Transação importada com `externalCategory` e sem `categoryId`**: meta sem categoria; `externalCategory` **não** é exibido nesta rodada (só informativo no contrato).
- **Virada de ano** no seletor de mês (critério 6); fevereiro bissexto via `lastDayOfMonth` do FE-2.
- **Dia com só transferências internas**: resultado do dia `R$ 0,00`.
- **Painel em mês sem nenhum dado**: resumo com zeros (`R$ 0,00`, variação conforme a API), categorias e transações em empty-state.
- **`commitment.months` com mais de 3 meses**: só os 3 primeiros; o total é o `totalValue` geral.
- **401**: interceptor do FE-1.

## Fora de escopo
- Filtro por forma de pagamento (aparece no mockup, mas não está nos query params do contrato) e filtro "Sem categoria".
- Opção "todo o período" / intervalo livre de datas; persistir filtros na URL ou no `localStorage`.
- Paginação ou rolagem infinita da lista (o contrato não pagina).
- Editar/excluir transação, recategorizar transações importadas (não há `PUT`/`DELETE` no contrato).
- Exibir `externalCategory`.
- Toggle "incluir parcelas de cartão" no Painel (fica só em Relatórios; o Painel usa sempre `true`).
- Orçamentos, Metas e Contas recorrentes do mockup.
- Mudanças em `ReportService`, `BankAccountService`, `month.ts`, `MonthPickerComponent`, `CategoryBarsComponent` (do FE-2): se faltar algo neles, o dev **para e reporta** ao orquestrador em vez de alterar.

## Arquivos permitidos
Criar ou alterar **somente**:
- `src/app/features/transactions/**`
- `src/app/features/dashboard/**`
- `src/app/core/models/transaction.model.ts`
- `src/app/core/services/transaction.service.ts` + `transaction.service.spec.ts`

**Somente leitura (consumir, não alterar):** `core/services/report.service.ts`, `core/models/report.model.ts`, `core/services/bank-account.service.ts`, `core/models/bank-account.model.ts`, `core/models/enums.model.ts`, `core/utils/month.ts`, `shared/month-picker/**`, `shared/charts/**`, `core/services/category.service.ts`, `src/styles.scss`, `src/styles/_shared.scss`.

**Proibido:** `app.routes.ts`/`.spec.ts`, `shared/nav-bar/**`, `features/accounts/**`, `features/reports/**`, `core/open-finance/**`, `core/models/open-finance.model.ts`, `core/services/open-finance.service.ts`, `features/categories/**`, `features/credit-cards/**`, `features/login/**`, `package.json`/lockfile, `docs/api-contract.md`, `docs/board.md`.

## Dependências externas / bloqueios conhecidos
- **FE-2 aprovado** (ReportService, BankAccountService, enums, month utils, seletor de mês, barras por categoria).
- **BE-1** (Reports) e **BE-2** (filtros de `GET /api/transaction`, campos novos, `/api/accounts`) no backend para validação manual; desenvolvimento e QA com `HttpTestingController`.
- **Paralelo com FE-3**: arquivos disjuntos. No mesmo working tree, a compilação de um ticket em andamento pode quebrar a suíte do outro. Recomendado: worktrees separadas, ou rodar a suíte final só quando os dois terminarem.
