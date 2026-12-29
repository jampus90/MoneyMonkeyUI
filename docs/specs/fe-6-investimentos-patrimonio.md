# FE-6 — Investimentos e Patrimônio: tela de posições, alocação por tipo, card "Patrimônio total" no Painel e investimentos em Contas

> **Ajuste pós-implementação (2026-12-29, decisão do orquestrador)**: o card "Patrimônio total" do Painel pede
> `GET /api/report/net-worth` no `ngOnInit`, junto com as demais seções (sem adiar com `setTimeout`). Por isso os specs
> do Painel que eram somente leitura receberam o ajuste mínimo: `dashboard.component.fe4.spec.ts` responde o `net-worth`
> onde o `httpMock.verify()` exige (helper `init()` e os testes dos critérios 26 e 27/D10) e inclui `dashboard-networth`
> na lista de seções do critério 39; `dashboard.component.spec.ts` ganhou `getNetWorth` no spy do `ReportService`.
> Nenhuma outra expectativa mudou. O critério 53 passa a valer com essa ressalva. Bundle inicial (critério 11): 525,64 kB.
> Quase todo o excesso vem da 3ª rota lazy, que muda o agrupamento de chunks do build (+8,7 kB, medido só com a rota).
> Testamos extrair o card para um componente com `@defer (on idle)`: o ganho foi de 0,6 kB, porque o runtime do `@defer`
> consome quase tudo. Por isso não foi mantido.

## História de usuário
Como usuário do MoneyMonkey, quero ver os investimentos que meus bancos e corretoras enviam pelo Open Finance (saldo, valor aplicado, lucro aproximado, rentabilidade, indexador e vencimento), como meu dinheiro está dividido entre os tipos de investimento e quanto é o meu patrimônio total (contas + investimentos), para acompanhar tudo em um só lugar sem lançar nada à mão.

## Origem do ticket
Pedido do usuário: "no pluggy também tem a opção de ver os investimentos?" → "sim". Desenho em **ARQ-2**: `docs/api-contract.md`, seções marcadas **(novo em ARQ-2)** (**Investments**, `GET /api/report/net-worth`, campos novos em `BankConnectionResponse`/`SyncResultResponse`, `DELETE` de conexão), e `MoneyMonkeyDocs/05-investimentos.md` (regras de cálculo e "Sugestão de UX para o FE-6"). Backend: **BE-4**.

Decisões do usuário (já tomadas, não reabrir):
- **Patrimônio** = contas (Corrente + Poupança + Outro, **sem cartões**) + investimentos ativos. A fatura do cartão **não** é subtraída; aparece só como informação ao lado.
- **Previdência** (PGBL/VGBL) entra no patrimônio, como fatia própria na alocação.
- **FII** tem tipo próprio (`InvestmentType.Fii`).
- **Desconectar** um banco **sempre** apaga os investimentos dele (e as movimentações).
- **Não há histórico** de patrimônio: nenhum gráfico de evolução, nenhuma série por mês.

Estado atual relevante (confirmado no código):
- `app.routes.ts`: `/accounts` e `/reports` com `loadComponent` + `authGuard`; demais rotas com `component`.
- `shared/nav-bar/nav-bar.component.html`: 6 links (Painel, Transações, Categorias, Cartões, Contas, Relatórios), CTA, avatar e Sair; o SCSS já tem um ajuste específico para caber em uma linha de 960 a 1279px. Os links usam `routerLinkActive="nav-bar__link--active"` **sem** `routerLinkActiveOptions` (casamento por prefixo).
- `shared/charts/category-bars`: recebe `CategorySpendingResponse[]` + `TransactionType`, largura relativa à **maior** categoria e cor de entrada/saída. Usado por Relatórios e Painel.
- `features/reports/report-currency.ts`: pipes `brl` e `signedBrl`, `formatBrl`, `formatBrlWithMinus` (o Painel já importa daqui).
- `features/accounts/accounts.component.html`: texto de confirmação `Desconectar {{ institutionName }}? As contas desta conexão deixam de aparecer no app.` (verificado literalmente em `accounts.component.spec.ts:846`). `accounts-labels.ts` tem `formatSyncResult`.
- Tokens (`src/styles.scss`): `--mm-color-text #2b241d`, `--mm-color-text-muted #6b6458`, `--mm-color-primary #7c2242`, `--mm-color-income #4b6b30`, `--mm-color-accent #a6883a`, `--mm-color-accent-text #765f22`, fundos `--mm-color-surface #fff`, `--mm-color-bg #f4ecdd`, `--mm-color-input-bg #faf6ec`, `--mm-color-income-soft #dcebc8`, `--mm-color-expense-soft #f6e1da`.

## Pré-requisito de contrato (bloqueante para o Dev começar)
`docs/api-contract.md` hoje ainda traz `InvestmentType` com 7 valores (`Fundo` "inclui FII", `Acao = 2`…`Outro = 6`). A versão **válida** para este ticket é a decidida pelo usuário:

```ts
enum InvestmentType { RendaFixa = 0, Fundo = 1, Fii = 2, Acao = 3, Etf = 4, Coe = 5, Previdencia = 6, Outro = 7 }
```

O contrato precisa ser atualizado **antes** de o Dev começar (pelo Tech Lead/backend no BE-4, não neste ticket). Se o Dev encontrar o contrato ainda com 7 valores, para e avisa o orquestrador. Todos os critérios abaixo usam a numeração de 8 valores.

Observação: o `CLAUDE.md` da UI ainda diz que enums trafegam como string. Está desatualizado; vale o contrato (**número**), como já fazem `enums.model.ts` e os tickets FE-2..FE-5.

## Endpoints/DTOs envolvidos
Todos `[auth]`. Nomes exatos de `docs/api-contract.md`. Enums como **número**. Percentuais em **pontos percentuais** (`1.05` = 1,05%).

| Método/path | Request | Response | Erros relevantes |
|---|---|---|---|
| `GET /api/investments?type=&bankConnectionId=&includeClosed=` | query opcional | `InvestmentResponseList { investmentResponses: InvestmentResponse[], totalBalance }` | 400 ProblemDetails |
| `GET /api/investments/{investmentId}/transactions?from=&to=` | `from`/`to` opcionais (não usados neste ticket) | `InvestmentTransactionResponseList { investmentTransactionResponses: InvestmentTransactionResponse[] }` | 400, 404 `{ message: "Investimento não encontrado." }` |
| `GET /api/report/net-worth` | — | `NetWorthResponse { netWorth, accountsBalance, investmentsBalance, creditCardBalance, investmentAllocation: InvestmentAllocationResponse[], excludedNonBrlCount, staleConnectionCount, oldestUpdatedAt? }` | — |
| `GET /api/open-finance/status` (existente) | — | `OpenFinanceStatusResponse` | — |
| `GET /api/open-finance/connections` (existente) | — | `BankConnectionResponseList`; `BankConnectionResponse` ganha `investmentCount`, `investmentsBalance` | — |
| `POST /api/open-finance/connections/{id}/sync` (existente) | — | `SyncResultResponse` ganha `investmentsCreated`, `investmentsUpdated`, `investmentsClosed`, `investmentTransactionsCreated`, `investmentTransactionsUpdated` | — |
| `DELETE /api/open-finance/connections/{id}?deleteTransactions=` (existente) | — | 204; agora **sempre** apaga os investimentos da conexão | — |

`InvestmentResponse { investmentId, bankConnectionId, institutionName, name, type: InvestmentType, subtype?, code?, issuer?, status: InvestmentStatus, balance, amountInvested?, profitAmount?, profitPercentage?, quantity?, unitValue?, monthlyReturn?, yearToDateReturn?, last12MonthsReturn?, indexer?: InvestmentIndexer, indexerPercentage?, fixedRate?, purchaseDate?, maturityDate?, currencyCode, updatedAt }` (opcionais tipados `?: T | null`).

`InvestmentTransactionResponse { investmentTransactionId, investmentId, type: InvestmentTransactionType, description, amount (sempre positivo), quantity?, unitValue?, date }`.

`InvestmentAllocationResponse { type: InvestmentType, balance, percentage }`.

Enums novos: `InvestmentType` (acima), `InvestmentStatus { Ativo = 0, Encerrado = 1 }`, `InvestmentIndexer { PreFixado = 0, Cdi = 1, Selic = 2, Ipca = 3, Igpm = 4, Outro = 5 }`, `InvestmentTransactionType { Aplicacao = 0, Resgate = 1, Rendimento = 2, Imposto = 3, Outro = 4 }`.

Nenhum desses endpoints depende do provedor: com `Provider = None` eles devolvem listas vazias e zeros.

## Decisões de PO
- **D1 — Rota própria `/accounts/investments` (lazy), sem item novo na NavBar, com abas de navegação "Contas | Investimentos" no topo de `/accounts` e de `/accounts/investments`.** Motivos: (a) a NavBar já está no limite em 960–1279px e um 7º link quebraria a linha; (b) com o path sob `/accounts`, o link "Contas" da NavBar fica ativo também em Investimentos **sem alterar `nav-bar/**`** (o `routerLinkActive` atual casa por prefixo); (c) rota separada mantém Investimentos num chunk lazy próprio e não pesa na tela de Contas; (d) investimentos e contas são a mesma origem (conexões Open Finance), então ficam juntos. As "abas" são **links de navegação** (`<nav>` + `<a routerLink>` + `aria-current="page"`), não o padrão ARIA `tablist`, porque cada uma é uma rota. Diverge da sugestão `/investments` do `05-investimentos.md` só no path.
- **D2 — Componente novo de alocação, `category-bars` fica intocado.** `category-bars` é tipado em `CategorySpendingResponse`/`TransactionType`, usa largura relativa à maior categoria e cor de entrada/saída; reaproveitá-lo exigiria fingir um DTO de categoria ou alterar um componente usado por Relatórios e Painel. É criado `shared/charts/allocation-bars` com o **mesmo visual** (barra horizontal com nome, valor e %), largura = `percentage` (proporção do total, não da maior fatia) e uma cor só. Usado na tela de Investimentos e no card do Painel.
- **D3 — A alocação vem sempre de `NetWorthResponse.investmentAllocation`** (todos os investimentos ativos em BRL) e **não muda com os filtros** da lista. O frontend não recalcula percentuais.
- **D4 — Lucro agregado só quando é honesto.** O topo da tela mostra "Lucro aproximado" somado apenas quando **todos** os itens da resposta com `status = Ativo` e `currencyCode = "BRL"` têm `profitAmount` e `amountInvested` não nulos; senão a linha não existe (decisão do `05-investimentos.md`). Percentual agregado = Σ`profitAmount` ÷ Σ`amountInvested` × 100, 2 casas. É a única conta feita no frontend; rentabilidades nunca são calculadas aqui.
- **D5 — `null` é "—", nunca 0.** Vale para `amountInvested`, `profitAmount`, `profitPercentage` e as três rentabilidades.
- **D6 — Sem sinal nas movimentações.** `amount` é sempre positivo e o sentido depende do ponto de vista (aplicação aumenta o investimento e tira da conta). A linha mostra o **rótulo do tipo** em texto e o valor sem sinal.
- **D7 — Detalhe por expansão inline**, não modal (mesmo padrão do FE-3 D2 e UX-11). Movimentações carregadas só na primeira expansão daquele investimento, sem `from`/`to` (todas as gravadas), e mantidas em memória enquanto a tela estiver aberta.
- **D8 — Vencimento próximo = de hoje até 30 dias** (calendário local), só para `status = Ativo`. Vencimento passado com `status = Ativo` aparece como "Vencido". Datas `date` (`"yyyy-MM-dd"`) são interpretadas como **data local**, nunca com `new Date("yyyy-MM-dd")` (que é UTC e erra um dia no Brasil).
- **D9 — Aviso de dados desatualizados:** aparece se `staleConnectionCount > 0` **ou** se `oldestUpdatedAt` tiver mais de 7 dias (ver dúvida Q1). Texto informativo com `role="status"`, não alerta.
- **D10 — Itens em outra moeda** aparecem na lista com o valor na moeda deles e a marca "fora do total"; os totais e a alocação já vêm só em BRL da API (`excludedNonBrlCount` explica a diferença).
- **D11 — Filtros não vão para a URL.** O único query param lido é `bankConnectionId`, como ponto de entrada vindo de Contas. Mudar filtros não altera a URL.
- **D12 — Desconectar:** o texto atual da confirmação **não muda** (há teste literal); é acrescentado um parágrafo novo, sempre visível, sobre a remoção dos investimentos. O checkbox continua valendo só para transações.
- **D13 — Painel:** card novo "Patrimônio total" como **primeiro** card de `.dashboard-grid` (ao lado de "Saldo em contas" no desktop). Carrega uma vez ao abrir o Painel e **não** recarrega ao trocar o mês (o patrimônio é "agora", não do mês).
- **D14 — Mensagens de erro são textos fixos do frontend** (padrão FE-3 D7), nunca o `message` da API.

## Estrutura técnica (para o Dev)

### Models
- `core/models/enums.model.ts`: acrescentar `InvestmentType`, `InvestmentStatus`, `InvestmentIndexer`, `InvestmentTransactionType` com os números acima.
- `core/models/investment.model.ts` (novo): `InvestmentResponse`, `InvestmentResponseList`, `InvestmentTransactionResponse`, `InvestmentTransactionResponseList`, `InvestmentFilter { type?: InvestmentType; bankConnectionId?: number; includeClosed?: boolean }`.
- `core/models/report.model.ts`: `NetWorthResponse`, `InvestmentAllocationResponse`.
- `core/models/open-finance.model.ts`: `BankConnectionResponse` + `investmentCount: number`, `investmentsBalance: number`; `SyncResultResponse` + os 5 contadores (todos `number`, obrigatórios).

### Services
- `core/services/investment.service.ts` (novo, `InvestmentService`, URL `environment.apiBaseUrl + '/api/investments'`): `getAll(filter?: InvestmentFilter)` e `getTransactions(investmentId: number)`.
- `core/services/report.service.ts`: `getNetWorth()`.

### Rótulos (`shared/investment-labels.ts`, novo)
- `INVESTMENT_TYPE_LABELS` (nome do grupo, chip e alocação): `RendaFixa` → `"Renda fixa"`, `Fundo` → `"Fundos"`, `Fii` → `"Fundos imobiliários (FII)"`, `Acao` → `"Ações"`, `Etf` → `"ETFs"`, `Coe` → `"COE"`, `Previdencia` → `"Previdência"`, `Outro` → `"Outros"`.
- `INVESTMENT_TRANSACTION_TYPE_LABELS`: `"Aplicação"`, `"Resgate"`, `"Rendimento"`, `"Imposto"`, `"Outro"`.
- `INVESTMENT_INDEXER_LABELS`: `PreFixado` → `"Prefixado"`, `Cdi` → `"CDI"`, `Selic` → `"Selic"`, `Ipca` → `"IPCA"`, `Igpm` → `"IGP-M"`, `Outro` → `"Outro indexador"`.
- Funções puras `formatIndexer(investment)` e `maturityInfo(maturityDate, status, today)` (regras nos critérios 39 e 40), testáveis sem DOM.

### Componentes
- `shared/charts/allocation-bars/` (novo, `AllocationBarsComponent`, seletor `app-allocation-bars`, `OnPush`, sem HTTP): inputs `allocation: InvestmentAllocationResponse[]` (obrigatório) e `limit?: number`.
- `shared/accounts-tabs/` (novo, `AccountsTabsComponent`, seletor `app-accounts-tabs`): a navegação "Contas | Investimentos" (D1).
- `features/investments/` (novo): `InvestmentsComponent` (seletor `app-investments`), com subcomponentes opcionais (ex.: linha do investimento, detalhe).
- Rota em `app.routes.ts`: `{ path: 'accounts/investments', loadComponent: () => import('./features/investments/investments.component').then(m => m.InvestmentsComponent), canActivate: [authGuard] }`.

Layout de `/accounts/investments` (de cima para baixo): `<h1>Investimentos</h1>` → `app-accounts-tabs` → avisos (desatualizado, outra moeda) → seção "Resumo" (saldo, lucro aproximado) → seção "Alocação por tipo" → seção "Posições" (filtros + lista agrupada) → rodapé. Seções com `<section aria-labelledby>` e `<h2>`.

## Critérios de aceite (Given/When/Then)
Testes com `provideHttpClient()` + `provideHttpClientTesting()`, `provideRouter([])` quando houver `routerLink`, `LOCALE_ID` `pt-BR` + `registerLocaleData(localePt)`. Datas de "hoje" fixadas com `jasmine.clock().mockDate(new Date(2026, 11, 29, 10, 0))` (horário local). Fixtures baseadas no provedor Fake do `05-investimentos.md`. **[inspeção]** = checagem pelo QA no navegador (DevTools/Claude in Chrome) em 1280px e 375px, sem teste automatizado. **[build]** = verificado pela saída de `npm run build`. Todos os demais exigem teste Jasmine/Karma.

### A. Models e services
1. `enums.model.ts` exporta `InvestmentType` com `RendaFixa = 0, Fundo = 1, Fii = 2, Acao = 3, Etf = 4, Coe = 5, Previdencia = 6, Outro = 7`; `InvestmentStatus`, `InvestmentIndexer` e `InvestmentTransactionType` com os números do contrato. Teste confere cada número.
2. `InvestmentService.getAll()` → `GET <apiBaseUrl>/api/investments` sem params. `getAll({ type: InvestmentType.RendaFixa, bankConnectionId: 7, includeClosed: true })` → params `type=0`, `bankConnectionId=7`, `includeClosed=true` (o `0` de `RendaFixa` **é enviado**, não omitido). `getAll({ includeClosed: false })` → só `includeClosed=false`. Campo `undefined`/`null` no filtro não vira param. Resposta repassada sem transformação.
3. `InvestmentService.getTransactions(15)` → `GET .../api/investments/15/transactions` sem params.
4. `ReportService.getNetWorth()` → `GET .../api/report/net-worth` sem params. Os métodos existentes de `ReportService` não mudam (os testes atuais passam sem alteração).
5. `BankConnectionResponse` tem `investmentCount` e `investmentsBalance`; `SyncResultResponse` tem `investmentsCreated`, `investmentsUpdated`, `investmentsClosed`, `investmentTransactionsCreated`, `investmentTransactionsUpdated`. Fixtures existentes desses tipos nos specs são completadas com os campos novos (valor `0`), sem mudar nenhuma expectativa.

### B. Rota, abas e lazy loading
6. `routes` tem a rota `accounts/investments` com `loadComponent` (função), sem `component`, com `canActivate` contendo `authGuard`; `await route.loadComponent!()` resolve para `InvestmentsComponent`. `app.routes.ts` não tem `import` estático de `InvestmentsComponent`. O teste "toda rota exceto `''` e `login` tem authGuard" passa sem alteração.
7. Com token válido, `harness.navigateByUrl('/accounts/investments', InvestmentsComponent)` resolve para a instância; sem token vai para `/login?returnUrl=%2Faccounts%2Finvestments` (mesmo padrão FE-1 para as outras rotas).
8. `AccountsTabsComponent` renderiza `<nav aria-label="Contas e investimentos">` com dois links, `"Contas"` (`/accounts`) e `"Investimentos"` (`/accounts/investments`). Na URL `/accounts`, só "Contas" tem `aria-current="page"` e a classe `accounts-tabs__link--active`; na URL `/accounts/investments`, só "Investimentos" (o link "Contas" usa `routerLinkActiveOptions: { exact: true }`).
9. `/accounts` mostra `app-accounts-tabs` logo após o `<h1>Contas e conexões</h1>`; `/accounts/investments` mostra o mesmo componente logo após `<h1>Investimentos</h1>`.
10. [inspeção] Em `/accounts/investments`, o link "Contas" da NavBar aparece ativo (`nav-bar__link--active`). A NavBar continua em uma linha em 1280px e em 960px, sem nenhum link novo.
11. [build] `npm run build` termina sem erro e gera um chunk lazy separado que contém `InvestmentsComponent`. O "Initial total" não passa de **515 kB** (hoje 508,53 kB; o Painel é eager e ganha o card novo). Se passar, o dev registra o valor no relatório, sem mexer em budgets.

### C. Tela de Investimentos: carregamento e estados
12. When `/accounts/investments` abre (sem query), Then são feitas exatamente 4 requisições: `GET /api/investments?includeClosed=false`, `GET /api/report/net-worth`, `GET /api/open-finance/status` e `GET /api/open-finance/connections`. Nenhum `POST`/`DELETE`.
13. Enquanto `GET /api/investments` está pendente, a seção "Posições" mostra `"Carregando..."` (classe `loading-state`) e nenhuma linha de investimento.
14. **Erro na lista.** Given `GET /api/investments` com 500 ou erro de rede, Then a seção "Posições" mostra `"Não foi possível carregar seus investimentos."` com `role="alert"` e o botão `"Tentar novamente"`, que refaz **só** `GET /api/investments` com os mesmos params.
15. **Open Finance desligado.** Given `status = { provider: 0, enabled: false }` e lista vazia sem filtros, Then a seção mostra (classe `empty-state`) `"O Open Finance ainda não está configurado nesta API. Quando estiver, os investimentos dos seus bancos aparecerão aqui."`. Se a lista tiver itens, eles aparecem normalmente (a API lê o que já está gravado).
16. **Sem conexão.** Given `enabled: true`, `bankConnectionResponses: []` e lista vazia sem filtros, Then `"Nenhum banco conectado."` e o link `"Conectar um banco em Contas"` para `/accounts`.
17. **Sem investimentos.** Given ao menos uma conexão e lista vazia sem filtros, Then `"Nenhum investimento encontrado nas suas conexões. Nem todo banco envia investimentos pelo Open Finance."`.
18. **Vazio com filtro.** Given algum filtro ativo (tipo, instituição ou "Mostrar encerrados") e lista vazia, Then `"Nenhum investimento com esses filtros."` e o botão `"Limpar filtros"`, que volta tipo para "Todos", instituição para "Todas", desmarca "Mostrar encerrados", refaz `GET /api/investments?includeClosed=false` e leva o foco ao chip "Todos".
19. Given `GET status` ou `GET connections` com erro, Then nada de erro aparece para eles (falha silenciosa): o filtro de instituição não é exibido e, se a lista vier vazia sem filtros, o texto é o do critério 17.
20. **Aviso de desatualização (D9).** Given `staleConnectionCount: 1`, Then aparece com `role="status"` `"1 conexão precisa de atenção, então alguns valores podem estar desatualizados."` e o link `"Ver conexões"` para `/accounts`; com `2` → `"2 conexões precisam de atenção, então alguns valores podem estar desatualizados."`. Given `staleConnectionCount: 0` e `oldestUpdatedAt` = `2026-12-20T12:00:00Z` (mais de 7 dias antes de hoje mockado), Then aparece `"Alguns valores não são atualizados desde 20/12/2026."` (DatePipe, fuso local). Com `staleConnectionCount: 0` e `oldestUpdatedAt` de até 7 dias atrás ou `null`, nenhum aviso existe no DOM.
21. **Outra moeda.** Given `excludedNonBrlCount: 1`, Then aparece `"1 item em outra moeda não entra nos totais."`; com `3` → `"3 itens em outra moeda não entram nos totais."`; com `0`, nada.

### D. Resumo e alocação
22. Given a lista do Fake sem filtros (7 ativos, `totalBalance: 77282.90`), Then a seção "Resumo" mostra `"Saldo em investimentos"` `R$ 77.282,90`. Com qualquer filtro ativo, aparece abaixo a legenda `"considerando os filtros selecionados"`; sem filtro, ela não existe.
23. **Lucro agregado (D4).** Given todos os itens ativos BRL com `profitAmount` e `amountInvested` não nulos (ex.: `profitAmount` 1432.18 e 710.55; `amountInvested` 14000 e 7500), Then aparece `"Lucro aproximado"` com `+ R$ 2.142,73 (+9,97%)` e classe `--positive`. Given ao menos um item ativo BRL com `profitAmount: null`, Then a linha "Lucro aproximado" não existe. Itens `Encerrado` ou não BRL não entram nem bloqueiam a soma.
24. A seção "Alocação por tipo" usa `app-allocation-bars` com `NetWorthResponse.investmentAllocation`, sem `limit`, e a legenda `"Investimentos ativos, sem considerar os filtros."`. Trocar filtros **não** refaz `GET /api/report/net-worth`.
25. `AllocationBarsComponent` com `[{ type: 6, balance: 22380.40, percentage: 28.96 }, { type: 0, balance: 23642.73, percentage: 30.59 }]` renderiza um `<ul class="allocation-bars">` com um `<li>` por item, **na ordem recebida**, cada um com o rótulo do tipo (`"Previdência"`, `"Renda fixa"`), o valor `R$ 22.380,40` e o percentual `"29,0%"` (`number: '1.1-1'`). A barra (`.allocation-bars__fill`) tem `style.width` igual a `percentage`% (ex.: `28.96%`), limitado a 100%, e fica num contêiner `aria-hidden="true"`.
26. `AllocationBarsComponent` com `limit = 3` e 5 itens mostra só os 3 primeiros e, abaixo, `"e mais 2 tipos"` (`"e mais 1 tipo"` no singular). Sem `limit`, mostra todos e não tem esse texto.
27. **Estados da alocação.** `investmentAllocation: []` → `"Nenhum investimento ativo para mostrar."` (classe `empty-state`). `GET net-worth` pendente → `"Carregando..."`. Erro → `"Não foi possível carregar a alocação."` com `role="alert"` e `"Tentar novamente"` que refaz só `GET /api/report/net-worth`; os avisos dos critérios 20 e 21 não aparecem nesse caso.

### E. Filtros
28. **Tipo.** A seção "Posições" tem um grupo `role="group"` com `aria-label="Filtrar por tipo"` contendo 9 botões (`type="button"`): `"Todos"` e um por tipo, na ordem do enum, com os rótulos de `INVESTMENT_TYPE_LABELS`. Só um fica com `aria-pressed="true"` por vez; ao abrir, é "Todos".
29. When clica `"Fundos imobiliários (FII)"`, Then `GET /api/investments?type=2&includeClosed=false` (com `bankConnectionId` se houver instituição escolhida); When clica `"Renda fixa"`, Then o param é `type=0`. When clica `"Todos"`, Then `type` não é enviado.
30. **Instituição.** Given 2 ou mais conexões, Then existe `<select>` com `<label>` `"Instituição"`, a opção `"Todas as instituições"` e uma opção por conexão (`institutionName`, valor numérico via `[ngValue]` = `bankConnectionId`), na ordem de `GET connections`. Escolher uma → `GET /api/investments` com `bankConnectionId=<id>`. Com 0 ou 1 conexão, o select não existe.
31. **Encerrados.** Existe o checkbox `"Mostrar encerrados"`, desmarcado ao abrir. Marcar → `includeClosed=true`; desmarcar → `includeClosed=false`.
32. **Entrada vinda de Contas (D11).** Given a URL `/accounts/investments?bankConnectionId=7`, Then o primeiro `GET /api/investments` já tem `bankConnectionId=7` e, quando as conexões chegam, o select mostra essa instituição. Given `bankConnectionId` não numérico (ex.: `abc`), Then é ignorado. Given um número que não está em `GET connections`, Then o filtro volta para "Todas as instituições" e `GET /api/investments` é refeito sem `bankConnectionId`.
33. **Concorrência.** Given dois filtros trocados em sequência antes da primeira resposta, Then só a resposta da última requisição é exibida (a anterior é cancelada ou ignorada; teste com `HttpTestingController` confere que a primeira foi `cancelled` ou que respondê-la depois não muda a tela).
34. Após cada carregamento da lista, uma região `role="status"` mostra `"1 investimento"` / `"N investimentos"` (quantidade de itens da resposta, inclusive encerrados quando exibidos).

### F. Lista agrupada e linha do investimento
35. **Grupos.** Given itens de tipos 0, 1, 3, 4, 5 e 6, Then a lista tem um `<section>` por tipo presente, em ordem crescente do número do enum, cada um com `<h3>` = rótulo do tipo, e um `<ul>` com um `<li>` por investimento **na ordem recebida da API** dentro do grupo. Tipos sem itens não aparecem.
36. O cabeçalho de cada grupo mostra o subtotal = soma de `balance` dos itens do grupo com `status = Ativo` e `currencyCode = "BRL"` (ex.: Renda fixa com CDB 15432.18 + Tesouro 8210.55 → `R$ 23.642,73`). Grupo só com itens encerrados ou em outra moeda não mostra subtotal.
37. **Conteúdo da linha.** Cada `<li>` tem: o nome (`name`) num `<h4>`; a linha `"<subtype> · <institutionName>"` (`subtype` nulo → só `institutionName`); e um `<dl>` com os pares `"Saldo"` (`balance`), `"Aplicado"` (`amountInvested`), `"Lucro aprox."` (`profitAmount` + `profitPercentage`), `"Rentabilidade"`, `"Indexador"` (só se houver texto, critério 39) e `"Vencimento"` (só se houver `maturityDate`). Ex. CDB Aurora: `"CDB · Banco Aurora (fictício)"`, Saldo `R$ 15.432,18`, Aplicado `R$ 14.000,00`, Lucro `+ R$ 1.432,18 (+10,23%)`.
38. **Lucro e rentabilidade.** Lucro positivo → `"+ R$ X (+Y%)"` com classe `--positive`; negativo → `"− R$ X (−Y%)"` (U+2212, valor absoluto) com classe `--negative`; zero → `"R$ 0,00 (0,00%)"` sem classe de sinal; `profitAmount: null` → `"—"`. `"Aplicado"` com `amountInvested: null` → `"—"`. A rentabilidade é o texto `"Mês 0,95% · Ano 11,20% · 12 meses 12,05%"` (`number: '1.2-2'`, negativo com U+2212); cada valor `null` vira `"—"` (ex. BOVA11: `"Mês — · Ano 6,93% · 12 meses —"`; PETR4: `"Mês — · Ano — · 12 meses —"`). Nunca aparece `0,00%` no lugar de `null`.
39. **Indexador (`formatIndexer`).** Testes unitários da função: `Cdi` + `indexerPercentage 110` → `"110% CDI"`; `Cdi` + `95.5` → `"95,5% CDI"`; `Ipca` + `fixedRate 6.12` → `"IPCA + 6,12% a.a."`; `PreFixado` + `fixedRate 12.5` → `"Pré 12,50% a.a."`; `PreFixado` sem taxa → `"Prefixado"`; `Selic` sem percentual nem taxa → `"Selic"`; `Outro` → `"Outro indexador"`; `indexer null` + `fixedRate 10` → `"10,00% a.a."`; tudo nulo → `null` (o par "Indexador" não é renderizado). Com indexador pós-fixado e **ambos** `indexerPercentage` e `fixedRate`, vale o formato `"IPCA + 6,12% a.a."`.
40. **Vencimento (`maturityInfo`, D8),** com hoje = 29/12/2026: `Ativo` e `2026-12-29` → `"Vence hoje"`; `2026-12-30` → `"Vence amanhã"`; `2027-01-28` → `"Vence em 30 dias"` (classe `investment__maturity--soon`); `2027-01-29` → `"Vencimento 29/01/2027"` sem destaque; `2026-12-28` → `"Vencido em 28/12/2026"` (classe `investment__maturity--overdue`); `Encerrado` com qualquer data → `"Vencimento dd/MM/yyyy"` sem destaque. O teste roda também com o fuso do navegador e prova que `"2026-12-29"` não vira 28/12. **Ajuste pós-QA (QA-04):** sem destaque, o valor é só a data (`"29/01/2027"`, `Encerrado` → `"dd/MM/yyyy"`), porque o rótulo "Vencimento" já está no `<dt>`; "Vence hoje/amanhã/em N dias" e "Vencido em dd/MM/yyyy" não mudam.
41. Os destaques "Vence hoje/amanhã/em N dias" e "Vencido" são **texto** dentro de uma pill (a cor não é o único indicador). Pill de "em breve": fundo `--mm-color-expense-soft` e texto `--mm-color-primary` (7,72:1).
42. **Encerrado.** Given `includeClosed=true` e a LCI Aurora (`status: 1`, `balance: 0`), Then o `<li>` tem a classe `investment--closed` e a pill com o texto `"Encerrado"`; os valores aparecem normalmente (Saldo `R$ 0,00`). O texto da linha encerrada usa `--mm-color-text-muted` e **não** usa `opacity` < 1 (verificável com `getComputedStyle(li).opacity === '1'`).
43. **Outra moeda (D10).** Given um item com `currencyCode: "USD"` e `balance: 1000`, Then Saldo é `"US$ 1.000,00"` (CurrencyPipe com o código do item) e a linha mostra a pill `"USD · fora do total"`. Ele não entra no subtotal do grupo (critério 36).
44. Cada linha tem o botão `"Detalhes"` com `aria-label="Detalhes de <name>"`, `aria-expanded="false"` e `aria-controls="investment-detail-<investmentId>"`.
45. [inspeção] Em 1280px a linha mostra os pares do `<dl>` lado a lado (grade de 3 ou mais colunas); em 375px empilha em uma ou duas colunas, sem rolagem horizontal da página e sem cortar valores como `R$ 22.380,40`.

### G. Detalhe e movimentações
46. When clica "Detalhes" do CDB Aurora (`investmentId 15`), Then o botão fica `aria-expanded="true"`, aparece a região `id="investment-detail-15"` dentro do `<li>` e é feito **um** `GET /api/investments/15/transactions` (sem params). O foco fica no botão.
47. O detalhe mostra, quando não nulos: `"Código"` (`code`), `"Emissor"` (`issuer`), `"Quantidade"` (`quantity`, `number: '1.0-6'`, ex. `15.210,334`), `"Valor da cota"` (`unitValue`, BRL com até 6 casas, ex. `R$ 1,4714`), `"Data da aplicação"` (`purchaseDate`, `dd/MM/yyyy`), `"Vencimento"` (`maturityDate`, `dd/MM/yyyy`) e sempre `"Atualizado em dd/MM/yyyy HH:mm"` (`updatedAt`, DatePipe local). Campo nulo → o par não existe.
48. **Movimentações.** Given a resposta com 3 movimentações (`Aplicacao 300`, `Rendimento 80.5`, `Imposto 20`), Then aparece `<h5>` `"Movimentações"` e um `<ul>` com um `<li>` por item, na ordem recebida, com: data `dd/MM/yyyy`, rótulo do tipo (`"Aplicação"`, `"Rendimento"`, `"Imposto"`), `description` e o valor **sem sinal** (`R$ 300,00`, D6); `quantity` presente → `"· 200 cotas"` (`"1 cota"` no singular).
49. **Estados das movimentações.** Pendente → `"Carregando..."`. Lista vazia → `"Nenhuma movimentação importada. O app recebe só as movimentações recentes informadas pelo banco."` (classe `empty-state`). 404 → `"Este investimento não está mais disponível."` com `role="alert"` e `GET /api/investments` é refeito com os filtros atuais. Outros erros → `"Não foi possível carregar as movimentações."` com `role="alert"` e `"Tentar novamente"` que refaz só esse `GET .../transactions`.
50. When clica "Detalhes" de novo, Then o detalhe fecha (`aria-expanded="false"`, região fora do DOM ou `hidden`). When abre outra vez, Then **não** há nova requisição (D7). Vários detalhes podem ficar abertos ao mesmo tempo.
51. Recarregar a lista (filtro, "Tentar novamente") fecha todos os detalhes e descarta as movimentações em memória.

### H. Rodapé
52. A tela termina com `"Valores informados pelo seu banco via Open Finance. Rentabilidade calculada pela instituição; lucro aproximado = saldo − valor aplicado."` em texto secundário.

### I. Painel: card "Patrimônio total"
53. When `/dashboard` abre, Then, além das requisições atuais, é feito **um** `GET /api/report/net-worth`. When o usuário troca o mês no seletor, Then `net-worth` **não** é refeito (D13). Os testes existentes do Painel (`dashboard.component.spec.ts`, `dashboard.component.fe4.spec.ts`) continuam passando sem alteração de expectativa.
54. O card é uma `<section class="dashboard-networth card" aria-labelledby="dashboard-networth-title">` com `<h2 id="dashboard-networth-title">Patrimônio total</h2>`, e é o **primeiro** filho de `.dashboard-grid`.
55. Given `NetWorthResponse { netWorth: 92365.07, accountsBalance: 15082.17, investmentsBalance: 77282.90, creditCardBalance: 1274.90, … }`, Then o card mostra `R$ 92.365,07` em destaque e um `<dl>` com `"Contas"` `R$ 15.082,17` e `"Investimentos"` `R$ 77.282,90`. `netWorth` negativo → `"− R$ X"` (U+2212) com classe `--negative`.
56. Given `creditCardBalance > 0`, Then aparece `"Fatura de cartão em aberto: R$ 1.274,90 (não descontada do patrimônio)"`. Given `creditCardBalance: 0`, a linha não existe.
57. Given `investmentAllocation` com 5 tipos, Then o card mostra `app-allocation-bars` com `limit` 3 (3 barras + `"e mais 2 tipos"`) e o link `"ver investimentos"` para `/accounts/investments`. Given `investmentAllocation: []`, Then não há barras nem o link.
58. Os avisos dos critérios 20 (desatualização, com o mesmo texto e o link "Ver conexões") e 21 (outra moeda) aparecem também no card, com as mesmas regras.
59. **Vazio.** Given `oldestUpdatedAt: null` (nada foi somado), Then o card mostra `"Conecte um banco para ver aqui o seu patrimônio."` (classe `empty-state`) e o link `"Ir para Contas"` (`/accounts`), sem valor nem barras.
60. **Carregando/erro.** Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar seu patrimônio."` com `role="alert"` e `"Tentar novamente"` que refaz só `GET /api/report/net-worth`. Um erro no card não afeta os outros cards.
61. Não existe no card nenhum gráfico de evolução, série temporal ou comparação com mês anterior.

### J. Contas
62. **Investimentos no card da conexão.** Given `investmentCount: 4` e `investmentsBalance: 46023.13`, Then o card da conexão mostra, abaixo dos nomes das contas, `"Investimentos: 4 · R$ 46.023,13"` (o formato é o mesmo para qualquer quantidade, ex.: `"Investimentos: 1 · R$ 500,00"`) e o link `"ver investimentos"` para `/accounts/investments?bankConnectionId=<id>`. Given `investmentCount: 0`, Then `"Nenhum investimento"` e nenhum link.
63. **Desconectar (D12).** When abre a confirmação de desconexão, Then o texto atual `"Desconectar Banco Aurora (fictício)? As contas desta conexão deixam de aparecer no app."` continua igual, e aparece um parágrafo novo `.connection__confirm-investments` com `"Os investimentos importados desta conexão e as movimentações deles serão apagados, mesmo que você não marque a opção abaixo."`. A região `role="group"` passa a ter `aria-describedby` apontando para esse parágrafo. O texto aparece mesmo com `investmentCount: 0` (podem existir encerrados). O `DELETE` continua o mesmo (`deleteTransactions` explícito, FE-3 critério 30).
64. **Resultado do sync.** Given `SyncResultResponse` com `investmentsCreated: 2`, `investmentsUpdated: 5`, `investmentsClosed: 1`, Then a mensagem do card é `"Sincronizado: 12 novas, 1 atualizada, 3 ignoradas. Investimentos: 2 novos, 5 atualizados, 1 encerrado."` (singular/plural: `1 novo`/`N novos`, `1 atualizado`/`N atualizados`, `1 encerrado`/`N encerrados`). Given os três em `0`, Then a mensagem é exatamente a de hoje (sem o trecho de investimentos). Os contadores de movimentações não aparecem.
65. Os testes existentes de `accounts.component.spec.ts` e `category-rules`/`account-balances` continuam passando; só as fixtures ganham os campos novos (critério 5).

### K. Acessibilidade, layout e regressão
66. Em `/accounts/investments`: um único `<h1>` `"Investimentos"`; `<h2>` `"Resumo"`, `"Alocação por tipo"`, `"Posições"`; `<h3>` por grupo; `<h4>` por investimento. Todos os botões são `<button type="button">`; chips com `aria-pressed`; mensagens de erro com `role="alert"` e informativas com `role="status"`.
67. Contraste (tokens atuais, todos ≥ 4,5:1): texto de valores e nomes em `--mm-color-text`; texto secundário em `--mm-color-text-muted` (5,85:1 em surface, 4,98:1 em bg); lucro positivo em `--mm-color-income` (6,10:1 em surface); lucro negativo e pill de vencimento em `--mm-color-primary` (9,70:1 em surface, 7,72:1 em expense-soft); texto de destaque dourado só com `--mm-color-accent-text` (6,12:1). `--mm-color-accent` puro (3,38:1) só pode ser usado em preenchimento de barra (`aria-hidden`), nunca em texto. Um teste confere `getComputedStyle` de `.investment__profit--positive` = `rgb(75, 107, 48)` e de `.investment__maturity--soon` = `rgb(124, 34, 66)`.
68. [inspeção] Com o DevTools (Contrast ratio), pelo menos um texto muted, um lucro positivo, um negativo, a pill "Encerrado" e a pill de vencimento passam de 4,5:1 sobre o fundo real onde aparecem.
69. Foco visível (`:focus-visible`, padrão UX-10) em chips, select, checkbox, "Detalhes", links das abas e links do card do Painel; ordem de tabulação segue a ordem visual. Botões e chips com área de toque ≥ 44×44px (teste com `getBoundingClientRect()` em um chip e no botão "Detalhes").
70. Com o host de `InvestmentsComponent` em `style.width = '343px'` (conteúdo em 375px) e a lista do Fake com um detalhe aberto, `host.scrollWidth <= host.clientWidth + 1`. O mesmo para o card do Painel com `style.width = '343px'`.
71. [inspeção] Em 375px, `/accounts/investments`, `/accounts` (com as abas) e `/dashboard` não têm rolagem horizontal; os chips de tipo quebram linha; em 1280px o card "Patrimônio total" fica ao lado de "Saldo em contas".
72. `npx ng test --watch=false --browsers=ChromeHeadless` passa com 0 falhas; nenhum teste existente é removido; testes alterados (só fixtures, critério 5) são listados no relatório do dev. `npm run build` sem erros.

## Casos de borda
- **`amountInvested: 0`**: a API devolve `profitAmount: null` → "—" e o lucro agregado some (critério 23).
- **Fii sem itens**: o chip existe, filtrar devolve vazio → texto do critério 18.
- **Previdência**: tratada como qualquer tipo (grupo e fatia próprios); sem texto especial.
- **`subtype` e `institutionName` iguais ou longos (100 caracteres)**: quebram linha, sem truncar.
- **Nome longo** (`"COE Horizonte S&P 500 Capital Protegido"`): quebra linha em 375px.
- **`investmentAllocation` com soma 99,99 ou 100,01**: exibido como vem (o frontend não normaliza).
- **`netWorth` com conta em cheque especial**: `accountsBalance` negativo aparece com U+2212 no `<dl>`.
- **Conexão desconectada em outra aba**: o detalhe de um investimento dela dá 404 → critério 49.
- **`oldestUpdatedAt` no futuro** (relógio): não mostra aviso.
- **Provider `None` com investimentos antigos gravados**: aparecem normalmente (critério 15).
- **401**: interceptor do FE-1.

## Fora de escopo
- Histórico/evolução do patrimônio, gráfico por mês, comparação com mês anterior (não existe no contrato).
- Cadastro, edição ou exclusão manual de investimentos; cotação em tempo real; cálculo próprio de rentabilidade; IR.
- Botão "Sincronizar" na tela de Investimentos (continua em Contas).
- Item novo na NavBar, mudança de `nav-bar/**`, de `category-bars` ou de tokens em `src/styles.scss`.
- Filtro de período nas movimentações (`from`/`to`).
- Persistir filtros na URL (além da leitura de `bankConnectionId`).
- Mudanças em `docs/api-contract.md`, `docs/board.md` e no backend.

## Arquivos permitidos
Criar ou alterar **somente**:
- `src/app/core/models/enums.model.ts` (só acrescentar os 4 enums)
- `src/app/core/models/investment.model.ts` (novo)
- `src/app/core/models/report.model.ts` (só acrescentar `NetWorthResponse` e `InvestmentAllocationResponse`)
- `src/app/core/models/open-finance.model.ts` (só acrescentar os campos novos)
- `src/app/core/services/investment.service.ts` + `investment.service.spec.ts` (novos)
- `src/app/core/services/report.service.ts` + `report.service.spec.ts` (só `getNetWorth()` e o teste dele)
- `src/app/core/services/open-finance.service.spec.ts` (só fixtures, critério 5)
- `src/app/shared/investment-labels.ts` + `investment-labels.spec.ts` (novos)
- `src/app/shared/charts/allocation-bars/**` (novo)
- `src/app/shared/accounts-tabs/**` (novo)
- `src/app/features/investments/**` (novo)
- `src/app/app.routes.ts` e `src/app/app.routes.spec.ts` (só a rota nova e os testes dela)
- `src/app/features/accounts/accounts.component.{html,scss,ts,spec.ts}` e `src/app/features/accounts/accounts-labels.ts` (+ `accounts-labels.spec.ts`, novo, opcional)
- `src/app/features/dashboard/dashboard.component.{html,scss,ts}` e `dashboard.component.fe6.spec.ts` (novo)

**Somente leitura:** `features/reports/report-currency.ts` (pipes `brl`/`signedBrl`), `core/services/open-finance.service.ts`, `core/services/bank-account.service.ts`, `core/utils/**`, `shared/charts/category-bars/**`, `shared/month-picker/**`, `src/styles.scss`, `src/styles/_shared.scss`, `features/dashboard/dashboard.component.spec.ts` e `dashboard.component.fe4.spec.ts`.

**Proibido:** `shared/nav-bar/**`, `shared/charts/category-bars/**`, `src/styles.scss`, `src/styles/_shared.scss`, `angular.json`, `package.json`/lockfile, `app.config.ts`, `core/guards/**`, `core/interceptors/**`, `features/reports/**`, `features/transactions/**`, `features/categories/**`, `features/credit-cards/**`, `features/login/**`, `features/accounts/account-balances/**`, `features/accounts/category-rules/**`, `features/accounts/fake-connect-panel/**`, `docs/api-contract.md`, `docs/board.md`, `CLAUDE.md`.

Nenhum requisito deste ticket exige mudar arquivo proibido. A única dependência fora da lista é a atualização de `docs/api-contract.md` com `InvestmentType.Fii` (pré-requisito, feita fora deste ticket).

## Dependências externas / bloqueios conhecidos
- **Contrato com `Fii = 2`** (bloqueante, ver "Pré-requisito de contrato").
- **BE-4** no backend para validação manual com o provedor Fake. Desenvolvimento e QA com `HttpTestingController`; sem BE-4 os critérios [inspeção] ficam pendentes.
- Pluggy: mapeamento de investimentos não validado (`05-investimentos.md`, V1–V15). Unidade das rentabilidades (R2) e dupla contagem conta × investimento (R1) podem mudar valores exibidos, não a UI.

## Dúvidas em aberto
| # | Dúvida | Suposição adotada | Bloqueia? |
|---|---|---|---|
| Q1 | Limite para considerar `oldestUpdatedAt` "velho" | 7 dias (D9) | Não |
| Q2 | Contrato ainda sem `Fii` | Usar `Fii = 2`…`Outro = 7` conforme decisão do usuário | **Sim**, até o contrato ser atualizado |
| Q3 | `CLAUDE.md` diz enums como string | Vale o contrato (número); sugerir ao orquestrador corrigir o `CLAUDE.md` em outro momento | Não |
| Q4 | Ordem do `type` na resposta da API (texto no banco × número) | A UI agrupa pela ordem numérica do enum e mantém a ordem da API dentro do grupo | Não |
