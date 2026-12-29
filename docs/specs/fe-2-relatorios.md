# FE-2 — Relatórios: resumo do mês, gastos por categoria, fluxo de caixa e comprometimento do cartão (+ rotas/NavBar de Relatórios e Contas e base compartilhada)

## História de usuário
Como usuário do MoneyMonkey, quero uma tela de Relatórios que mostre, para o mês que eu escolher, quanto entrou, quanto saiu, o resultado, onde gastei por categoria, como foi o fluxo dos últimos meses e quanto já está comprometido nas próximas faturas dos meus cartões, para entender meus gastos sem fazer contas na mão.

## Origem do ticket
Pedido do usuário: "melhorias na UX/UI para melhor ver os gastos, transações, saldo, com o pluggy". Desenho técnico em ARQ-1 (`docs/api-contract.md`, seções marcadas **(novo em ARQ-1)**; regras de cálculo em `MoneyMonkeyDocs/01-relatorios.md`; impacto no frontend em `MoneyMonkeyDocs/02-open-finance-arquitetura.md`, seção "Frontend").

Este ticket é o **primeiro** de três (FE-2 → FE-3 ∥ FE-4). Além da tela de Relatórios, ele entrega a **base compartilhada** que FE-3 e FE-4 consomem sem alterar: enums novos, model + service de contas bancárias, utilitário de mês, seletor de mês, componente de barras por categoria, rota `/accounts` com placeholder e os links novos da NavBar. Isso deixa FE-3 e FE-4 sem nenhum arquivo em comum.

Estado atual relevante (confirmado no código):
- `src/app/app.routes.ts`: rotas `''`, `login` (com `guestGuard`), `dashboard`, `transactions`, `categories`, `credit-cards`, `credit-cards/:creditCardId` (todas com `authGuard`, FE-1). Imports eager, sem lazy loading.
- `src/app/app.routes.spec.ts`: já provê `provideRouter(routes)`, `provideHttpClient(withXhr())`, `provideHttpClientTesting()` e tem o teste do FE-1 (critério 29) que falha se uma rota nova não tiver `authGuard`.
- `src/app/shared/nav-bar/nav-bar.component.html`: links Painel, Transações, Categorias, Cartões; CTA "+ Nova transação"; avatar; "Sair".
- `src/app/core/models/enums.model.ts`: `UserType`, `TransactionType`, `PaymentMethod`, `CardBrand` (numéricos).
- Não existe biblioteca de gráficos no projeto. `LOCALE_ID` = `pt-BR` registrado em `app.config.ts`.

## Endpoints/DTOs envolvidos
Todos `[auth]` (`Authorization: Bearer <token>` anexado pelo `authInterceptor`; 401 tratado pelo interceptor do FE-1). Nomes exatos de `docs/api-contract.md`, seção **Reports (novo em ARQ-1)** e **Bank Accounts (novo em ARQ-1)**.

| Método/path | Query | Response | Erros |
|---|---|---|---|
| `GET /api/report/monthly-summary` | `month` (1-12), `year`, `includeCreditCardInstallments` | `MonthlySummaryResponse { month, year, totalIncome, totalExpense, creditCardExpense, balance, accumulatedBalance, transactionCount, previousMonth: MonthlyTotalsResponse, incomeChangePercent?, expenseChangePercent? }` | 400 |
| `GET /api/report/spending-by-category` | `from`, `to` (date), `type` (`TransactionType`, número), `includeCreditCardInstallments` | `SpendingByCategoryResponse { from, to, type, totalValue, categories: CategorySpendingResponse[] }`; `CategorySpendingResponse { categoryId?, categoryName, value, percentage, transactionCount }` | 400 |
| `GET /api/report/cash-flow` | `from`, `to` (date; só o mês importa), `includeCreditCardInstallments` | `CashFlowResponse { fromMonth, fromYear, toMonth, toYear, totalIncome, totalExpense, balance, months: CashFlowMonthResponse[] }`; `CashFlowMonthResponse { month, year, totalIncome, totalExpense, creditCardExpense, balance, accumulatedBalance }` | 400 |
| `GET /api/report/credit-card-commitment` | (nenhum) | `CreditCardCommitmentResponse { fromMonth, fromYear, totalValue, cards: CardCommitmentTotalResponse[], months: CommitmentMonthResponse[] }`; `CardCommitmentTotalResponse { creditCardId, name, lastFourDigits, totalValue }`; `CommitmentMonthResponse { month, year, totalValue, cards: CardCommitmentValueResponse[] }`; `CardCommitmentValueResponse { creditCardId, name, value }` | — |
| `GET /api/accounts` (só service + model neste ticket; a tela é do FE-3/FE-4) | (nenhum) | `BankAccountResponseList { bankAccountResponses: BankAccountResponse[], totalBalance, creditCardBalance }`; `BankAccountResponse { bankAccountId, bankConnectionId, institutionName, name, type: BankAccountType, number?, balance, currencyCode, updatedAt }` | — |

Enums (trafegam como **número**, ver "Enums" do contrato; o `CLAUDE.md` ainda fala em string, o contrato prevalece):
- Já existente: `TransactionType { Entrada = 0, Saida = 1 }`.
- Novos, adicionados por este ticket em `enums.model.ts` exatamente nesta ordem: `TransactionSource { Manual = 0, OpenFinance = 1 }`, `BankAccountType { Corrente = 0, Poupanca = 1, CartaoCredito = 2, Outro = 3 }`, `BankConnectionStatus { Pendente = 0, Atualizando = 1, Ativa = 2, AcaoNecessaria = 3, Erro = 4 }`, `OpenFinanceProviderType { None = 0, Fake = 1, Pluggy = 2 }`.

Regras de cálculo são do backend (o frontend **não recalcula** nada): transferências internas não entram; parcelas de cartão contam como saída no mês da fatura quando `includeCreditCardInstallments=true`; `accumulatedBalance` é o resultado registrado no app, **não** saldo bancário (R7 de `01-relatorios.md`: rotular "Resultado acumulado").

## Decisões de PO
- **D1 — Mês sempre explícito.** O frontend sempre envia `month`/`year` (e `from`/`to`) calculados a partir da data **local** do navegador, nunca depende do default UTC da API. Evita divergência na virada do mês (ex.: 31/12 21h em Brasília já é 01/01 UTC).
- **D2 — `includeCreditCardInstallments` sempre enviado** (`true` ou `false`), para os testes não dependerem do default.
- **D3 — Sem meses futuros na navegação.** O botão "Próximo mês" fica desabilitado no mês atual. Compromissos futuros já têm seção própria (comprometimento do cartão).
- **D4 — Cores só com tokens existentes, sem paleta categórica nova.** Entradas = `var(--mm-color-income)`; Saídas = `var(--mm-color-primary)`; "Sem categoria" = `var(--mm-color-text-muted)`; trilho das barras = `var(--mm-color-border)`. Cartões no comprometimento: ciclo fixo `[--mm-color-primary, --mm-color-accent, --mm-color-income, --mm-color-text-muted, --mm-color-primary-dark]` pela posição do cartão em `CreditCardCommitmentResponse.cards`. Todas as cores têm contraste ≥ 3:1 sobre branco (WCAG 1.4.11). A cor nunca é o único meio de informação: todo valor também aparece como texto. Diverge do mockup (uma cor por categoria) de propósito: o contrato não tem cor de categoria.
- **D5 — Largura da barra por categoria é relativa à maior categoria** (a maior ocupa 100% do trilho), e o texto mostra o **% do total** vindo de `percentage`. Assim categorias pequenas continuam visíveis.
- **D6 — Variação percentual com texto, sem cor.** Aumento de gasto é ruim e aumento de entrada é bom; para não confundir, a variação é exibida em cor neutra (`--mm-color-text-muted`) com seta e texto.
- **D7 — Respostas atrasadas são descartadas.** Ao trocar mês/toggle/período rapidamente, só a resposta da última requisição de cada seção é exibida (ex.: `switchMap`).
- **D8 — FE-2 cria a rota `/accounts` e o link "Contas"**, apontando para um `AccountsComponent` placeholder mínimo, que o FE-3 substitui. FE-3 não toca rotas nem NavBar.
- **D9 — Base compartilhada no FE-2.** `BankAccountService`/`bank-account.model.ts` (usados pelo FE-3 e pelo FE-4), os 4 enums novos, o utilitário de mês, o seletor de mês e o componente de barras por categoria são criados aqui. FE-3 e FE-4 só os **leem**. O nome do service segue `MoneyMonkeyDocs/02-open-finance-arquitetura.md` (`bank-account.service.ts`, classe `BankAccountService`).

## Base compartilhada (consumida por FE-3 e FE-4, que não podem alterá-la)

### `src/app/core/models/enums.model.ts`
Adiciona os 4 enums novos listados em "Endpoints/DTOs", com os valores numéricos do contrato.

### `src/app/core/models/report.model.ts` (novo)
Interfaces com **exatamente** os nomes e campos do contrato: `MonthlySummaryResponse`, `MonthlyTotalsResponse`, `SpendingByCategoryResponse`, `CategorySpendingResponse`, `CashFlowResponse`, `CashFlowMonthResponse`, `CreditCardCommitmentResponse`, `CardCommitmentTotalResponse`, `CommitmentMonthResponse`, `CardCommitmentValueResponse`. Campos "ausente/null" do contrato tipados como `?: number | null` (`incomeChangePercent`, `expenseChangePercent`, `CategorySpendingResponse.categoryId`).

### `src/app/core/models/bank-account.model.ts` (novo)
`BankAccountResponse` e `BankAccountResponseList`, exatamente como no contrato (`number?: string`).

### `src/app/core/services/report.service.ts` (novo)
URLs a partir de `environment.apiBaseUrl` (padrão do `auth.service.ts`). Assinaturas:
- `getMonthlySummary(month: number, year: number, includeCreditCardInstallments: boolean): Observable<MonthlySummaryResponse>`
- `getSpendingByCategory(from: string, to: string, type: TransactionType, includeCreditCardInstallments: boolean): Observable<SpendingByCategoryResponse>`
- `getCashFlow(from: string, to: string, includeCreditCardInstallments: boolean): Observable<CashFlowResponse>`
- `getCreditCardCommitment(): Observable<CreditCardCommitmentResponse>`

### `src/app/core/services/bank-account.service.ts` (novo)
- `getAll(): Observable<BankAccountResponseList>` → `GET <apiBaseUrl>/api/accounts`.

### `src/app/core/utils/month.ts` (novo)
Tipo só do frontend `YearMonth { year: number; month: number }` (month 1-12) e funções puras:
- `currentYearMonth(): YearMonth`: mês/ano **locais** (`new Date()`).
- `addMonths(value: YearMonth, delta: number): YearMonth`: com virada de ano nos dois sentidos.
- `compareYearMonth(a, b): number`: negativo, 0 ou positivo.
- `firstDayOfMonth(value): string` → `"yyyy-MM-01"`; `lastDayOfMonth(value): string` → último dia correto (28/29/30/31).
- `monthLabel(value): string` → `"dezembro de 2026"`; `shortMonthLabel(value): string` → `"dez/2026"`; `monthAbbreviation(value): string` → `"dez"`. Nomes vindos de listas fixas em pt-BR (`janeiro…dezembro`, `jan, fev, mar, abr, mai, jun, jul, ago, set, out, nov, dez`), **não** de `Intl` (que devolve `"dez."` com ponto e varia por navegador).
- `formatChangePercent(value: number | null | undefined): string | null` → `"▲ 4,2%"` (valor > 0), `"▼ 11,1%"` (< 0), `"= 0,0%"` (0), `null` (null/undefined). Uma casa decimal, vírgula pt-BR, valor absoluto.
- `changePercentAriaLabel(value, previous: YearMonth): string | null` → `"Aumento de 4,2% em relação a nov/2026"`, `"Queda de 11,1% em relação a nov/2026"`, `"Sem variação em relação a nov/2026"`, `null`.

### `src/app/shared/month-picker/` (novo, `MonthPickerComponent`, seletor `app-month-picker`)
- Entradas: `value: YearMonth` (obrigatória), `max?: YearMonth`. Saída: `valueChange: YearMonth`.
- Renderiza, nesta ordem: botão `‹` com `aria-label="Mês anterior"`, texto `monthLabel(value)` num elemento com `aria-live="polite"` (classe `month-picker__label`), botão `›` com `aria-label="Próximo mês"`.
- "Próximo mês" fica `disabled` quando `max` está definido e `value >= max`. "Mês anterior" nunca é desabilitado.
- Os botões só emitem `valueChange` (o componente não guarda estado próprio além do `value` recebido).

### `src/app/shared/charts/category-bars/` (novo, `CategoryBarsComponent`, seletor `app-category-bars`)
- Entradas: `categories: CategorySpendingResponse[]`, `type: TransactionType`, `limit?: number`.
- Renderiza uma `<ul>` (classe `category-bars`) com um `<li>` por categoria (as `limit` primeiras, na ordem recebida, se `limit` for informado). Cada item: nome (`categoryName`), valor (`CurrencyPipe` BRL), percentual (`percentage` com uma casa, ex.: `"35,3%"`) e a barra.
- Barra: elemento `.category-bars__fill` com `style.width` = `value / maior value da lista * 100` em %, arredondado a 2 casas. Lista com maior valor 0 → largura 0%.
- Cor (D4): `type === Saida` → classe `category-bars__fill--expense`; `Entrada` → `category-bars__fill--income`; categoria com `categoryId == null` → `category-bars__fill--uncategorized` (substitui a anterior).
- A barra é decorativa (`aria-hidden="true"`); o texto do item contém nome, valor e percentual, então a informação é acessível sem a barra.
- Não faz chamada HTTP, não tem estado de loading/erro/vazio (quem usa decide).

### Rota `/accounts` e placeholder
- `src/app/features/accounts/accounts.component.ts`: componente standalone `AccountsComponent`, seletor `app-accounts`, template inline mínimo com `<h1>Contas e conexões</h1>`, sem services. **FE-3 vai substituir este arquivo** (mantendo nome da classe, seletor e caminho).

## Tela de Relatórios (`/reports`, `ReportsComponent` em `src/app/features/reports/`)

Layout (de cima para baixo):
1. Cabeçalho: `<h1>Relatórios</h1>`, `app-month-picker` (`max` = mês atual) e o toggle "Incluir parcelas de cartão".
2. Seção "Resumo de {monthLabel}" (`<h2>`): 4 tiles.
3. Seção "Gastos por categoria" (`<h2>`), com seletor Saídas/Entradas.
4. Seção "Fluxo de caixa" (`<h2>`), com seletor 6/12 meses.
5. Seção "Próximas faturas dos cartões" (`<h2>`).

Cada seção 2–5 tem estado próprio de carregando/erro/vazio/sucesso, independente das outras.

## Critérios de aceite (Given/When/Then)

Testes de componente usam `provideHttpClient()` + `provideHttpClientTesting()`, `{ provide: LOCALE_ID, useValue: 'pt-BR' }` + `registerLocaleData(localePt)` e `jasmine.clock().mockDate(new Date(2026, 11, 15, 10, 0))` (15/12/2026, horário local) salvo indicação. `[inspeção]` = verificação visual manual pelo QA em ≥ 960px e em 375px.

### A. Base compartilhada
1. **Enums.** Given `enums.model.ts`, Then `TransactionSource.OpenFinance === 1`, `BankAccountType.CartaoCredito === 2`, `BankConnectionStatus.AcaoNecessaria === 3`, `BankConnectionStatus.Erro === 4`, `OpenFinanceProviderType.None === 0`, `OpenFinanceProviderType.Pluggy === 2` (teste simples de valores; os enums existentes não mudam).
2. **ReportService — monthly-summary.** When `getMonthlySummary(12, 2026, true)` é assinado, Then há exatamente 1 `GET <apiBaseUrl>/api/report/monthly-summary` com params `month=12`, `year=2026`, `includeCreditCardInstallments=true`; e `getMonthlySummary(1, 2027, false)` envia `includeCreditCardInstallments=false`. A resposta é repassada sem transformação.
3. **ReportService — spending-by-category.** When `getSpendingByCategory('2026-12-01', '2026-12-31', TransactionType.Entrada, true)`, Then `GET .../api/report/spending-by-category` com `from=2026-12-01`, `to=2026-12-31`, `type=0` (o `0` **é enviado**, não omitido), `includeCreditCardInstallments=true`. Com `TransactionType.Saida`, `type=1`.
4. **ReportService — cash-flow e commitment.** `getCashFlow('2026-07-01', '2026-12-31', false)` → `GET .../api/report/cash-flow?from=2026-07-01&to=2026-12-31&includeCreditCardInstallments=false`; `getCreditCardCommitment()` → `GET .../api/report/credit-card-commitment` **sem** query params.
5. **BankAccountService.** `getAll()` → 1 `GET <apiBaseUrl>/api/accounts` sem params; resposta repassada sem transformação.
6. **month.ts — aritmética.** `addMonths({year:2026,month:12}, 1)` = `{2027, 1}`; `addMonths({2026,1}, -1)` = `{2025, 12}`; `addMonths({2026,12}, -11)` = `{2026, 1}`; `addMonths({2026,3}, -24)` = `{2024, 3}`. `lastDayOfMonth({2028,2})` = `"2028-02-29"`, `{2026,2}` = `"2026-02-28"`, `{2026,4}` = `"2026-04-30"`, `{2026,12}` = `"2026-12-31"`; `firstDayOfMonth({2026,3})` = `"2026-03-01"`. `currentYearMonth()` com relógio em 31/12/2026 23:30 **local** = `{2026, 12}`.
7. **month.ts — rótulos e variação.** `monthLabel({2026,12})` = `"dezembro de 2026"`, `monthLabel({2027,3})` = `"março de 2027"`; `shortMonthLabel({2026,11})` = `"nov/2026"`; `monthAbbreviation({2026,5})` = `"mai"`. `formatChangePercent(4.2)` = `"▲ 4,2%"`, `(-11.12)` = `"▼ 11,1%"`, `(0)` = `"= 0,0%"`, `(null)` e `(undefined)` = `null`. `changePercentAriaLabel(-11.12, {2026,11})` = `"Queda de 11,1% em relação a nov/2026"`.
8. **MonthPickerComponent.** Given `value={2026,12}` e `max={2026,12}`, Then o rótulo mostra `"dezembro de 2026"` com `aria-live="polite"`, "Próximo mês" está `disabled`; When clica "Mês anterior", Then emite `{2026,11}` uma vez. Given `value={2026,11}`, `max={2026,12}`, When clica "Próximo mês", Then emite `{2026,12}`. Sem `max`, "Próximo mês" nunca fica desabilitado.
9. **CategoryBarsComponent.** Given `categories` = Moradia 2200 (35.31%), Mercado 1100 (17.65%), Sem categoria (`categoryId: null`) 412.3 (6.62%) e `type = Saida`, Then há 3 `<li>` na ordem recebida; o 1º contém `"Moradia"`, `"R$ 2.200,00"` e `"35,3%"`; as larguras de `.category-bars__fill` são `100%`, `50%` e `18.74%`; os dois primeiros têm `category-bars__fill--expense` e o 3º tem `category-bars__fill--uncategorized`; toda `.category-bars__fill` (ou o trilho que a contém) tem `aria-hidden="true"`. Com `type = Entrada`, a classe é `--income`. Com `limit = 2`, só 2 `<li>`.

### B. Rotas e NavBar
10. Given token válido (`storeValidSession()`), When navega para `/reports`, Then `ReportsComponent` é renderizado; When navega para `/accounts`, Then `AccountsComponent` (de `features/accounts/accounts.component.ts`) é renderizado. Sem token, as duas rotas levam a `/login?returnUrl=%2Freports` / `%2Faccounts` (o guard do FE-1). O teste existente do FE-1 que percorre `routes` exigindo `authGuard` continua passando sem alteração.
11. Given a NavBar renderizada, Then os links aparecem **nesta ordem**: Painel, Transações, Categorias, Cartões, Contas, Relatórios; "Contas" tem `href="/accounts"` e "Relatórios" tem `href="/reports"`, ambos com a mesma classe `nav-bar__link` e `routerLinkActive="nav-bar__link--active"` dos demais. Os testes atuais de `nav-bar.component.spec.ts` (CTA, avatar, Sair, CTA oculto em `/transactions`) continuam passando.
12. [inspeção] Em 960px e em 1440px, a NavBar com 6 links, CTA, avatar e "Sair" cabe numa linha sem sobreposição nem corte de texto; em 375px os links quebram linha ou rolam horizontalmente sem sobrepor a marca nem os botões. Em `/reports` o link "Relatórios" aparece no estado ativo (vinho, como "Painel" no mockup).

### C. Relatórios — carregamento inicial e controles
13. Given o relógio em 15/12/2026, When `/reports` abre, Then são feitas exatamente 4 requisições: `monthly-summary` com `month=12&year=2026&includeCreditCardInstallments=true`; `spending-by-category` com `from=2026-12-01&to=2026-12-31&type=1&includeCreditCardInstallments=true`; `cash-flow` com `from=2026-07-01&to=2026-12-31&includeCreditCardInstallments=true` (6 meses terminando no mês selecionado); `credit-card-commitment` sem params.
14. Given o seletor em dezembro/2026 (mês atual), Then "Próximo mês" está desabilitado. When o usuário clica "Mês anterior", Then o rótulo vira `"novembro de 2026"` e são refeitas **apenas** `monthly-summary` (`month=11&year=2026`), `spending-by-category` (`from=2026-11-01&to=2026-11-30`) e `cash-flow` (`from=2026-06-01&to=2026-11-30`); `credit-card-commitment` **não** é chamado de novo.
15. Given a tela carregada, Then existe um checkbox marcado com rótulo visível `"Incluir parcelas de cartão"` (associado por `<label for>` ou envolvendo o input) e o texto auxiliar `"Compras no cartão contam como saída no mês da fatura."`. When o usuário desmarca, Then `monthly-summary`, `spending-by-category` e `cash-flow` são refeitos com `includeCreditCardInstallments=false`, e `credit-card-commitment` não é refeito. When marca de novo, Then voltam com `true`.
16. **Respostas atrasadas (D7).** Given `monthly-summary` de dezembro ainda pendente, When o usuário vai para novembro e a resposta de novembro chega **antes** da de dezembro, Then o resumo exibe os valores de novembro e continua exibindo novembro depois que a resposta de dezembro chega (ou a requisição de dezembro é cancelada: `TestRequest.cancelled === true`). O mesmo vale para `spending-by-category` e `cash-flow` (pelo menos um teste por seção ou um teste parametrizado).

### D. Resumo do mês
17. Given `MonthlySummaryResponse` = `{ month: 12, year: 2026, totalIncome: 8500, totalExpense: 6230.4, creditCardExpense: 1830.4, balance: 2269.6, accumulatedBalance: 15420.1, transactionCount: 47, previousMonth: { month: 11, year: 2026, totalIncome: 8500, totalExpense: 7010, creditCardExpense: 2100, balance: 1490, transactionCount: 52 }, incomeChangePercent: 0, expenseChangePercent: -11.12 }`, Then a seção mostra 4 tiles, nesta ordem e com estes rótulos exatos: **"Entradas"** `R$ 8.500,00`; **"Saídas"** `R$ 6.230,40`; **"Resultado do mês"** `+ R$ 2.269,60`; **"Resultado acumulado"** `R$ 15.420,10`.
18. Variação: o tile Entradas mostra `"= 0,0% vs nov/2026"` e o tile Saídas `"▼ 11,1% vs nov/2026"`; o elemento da variação tem `aria-label` vindo de `changePercentAriaLabel` (ex.: `"Queda de 11,1% em relação a nov/2026"`). Quando `incomeChangePercent`/`expenseChangePercent` é `null` ou ausente, o tile mostra `"sem comparação com nov/2026"` no lugar da variação.
19. O tile "Resultado do mês" mostra também `"R$ 1.490,00 em nov/2026"` (de `previousMonth.balance`). Sinal do resultado: `balance > 0` → `"+ "` e classe `--positive`; `balance < 0` → `"− "` (U+2212) com o valor absoluto e classe `--negative`; `balance = 0` → `"R$ 0,00"` sem sinal e sem as duas classes.
20. O tile Saídas mostra `"inclui R$ 1.830,40 de faturas de cartão"` quando `creditCardExpense > 0`; quando `creditCardExpense = 0` (inclusive com o toggle desligado), essa linha não está no DOM. O tile "Resultado acumulado" mostra a legenda `"tudo o que está registrado no app até o fim de dezembro de 2026"` (R7: nunca a palavra "saldo em conta"). A seção mostra `"47 lançamentos no mês"` (`transactionCount`; `1` → `"1 lançamento no mês"`).
21. **Vazio.** Given `totalIncome = 0`, `totalExpense = 0` e `transactionCount = 0`, Then os 4 tiles mostram `R$ 0,00` e a seção mostra o texto `"Nenhum lançamento em dezembro de 2026."` (classe `empty-state`).
22. **Carregando/erro.** Enquanto `monthly-summary` está pendente, a seção mostra `"Carregando..."` (classe `loading-state`, padrão do UX-1) e nenhum tile. Given resposta 400, 500 ou erro de rede (`status 0`), Then a seção mostra `"Não foi possível carregar o resumo do mês."` com `role="alert"` e um botão `"Tentar novamente"`; When clicado, Then refaz **só** `monthly-summary` com os mesmos params. As outras seções não são afetadas pelo erro.

### E. Gastos por categoria
23. Given a resposta do critério 9 com `totalValue: 6230.4` e `type: 1`, Then a seção renderiza `app-category-bars` com todas as categorias (sem `limit`) e `type = Saida`, e mostra `"Total: R$ 6.230,40"`. "Sem categoria" aparece com esse texto exato (vem de `categoryName`).
24. Given um seletor com dois botões de opção (`role="radiogroup"` com `aria-label="Tipo"`, ou `<fieldset>` com `<legend>`), `"Saídas"` selecionado por padrão, When o usuário escolhe `"Entradas"`, Then `spending-by-category` é refeito com `type=0` (mesmo `from`/`to` e `includeCreditCardInstallments`), o título continua "Gastos por categoria" e o subtítulo muda de `"Saídas de dezembro de 2026"` para `"Entradas de dezembro de 2026"`; as barras usam `--income`.
25. **Vazio.** Given `categories: []`, Then a seção mostra `"Nenhuma saída registrada em dezembro de 2026."` (ou `"Nenhuma entrada registrada em …"` com Entradas selecionado), classe `empty-state`, e não renderiza `app-category-bars`.
26. **Carregando/erro.** Pendente → `"Carregando..."`. Erro (400/500/rede) → `"Não foi possível carregar os gastos por categoria."` com `role="alert"` e botão `"Tentar novamente"` que refaz só essa chamada.

### F. Fluxo de caixa
27. Given um seletor `"6 meses"` (padrão) / `"12 meses"` no mesmo padrão acessível do critério 24, When escolhe `"12 meses"` com dezembro/2026 selecionado, Then `cash-flow` é refeito com `from=2026-01-01&to=2026-12-31`. Com novembro/2026 e 12 meses: `from=2025-12-01&to=2026-11-30`.
28. Given `CashFlowResponse` com 6 meses (jul–dez/2026), Then o gráfico é um `<svg>` com `role="img"` e `aria-label` = `"Fluxo de caixa de jul/2026 a dez/2026: entradas R$ {totalIncome}, saídas R$ {totalExpense}, resultado {±}R$ {balance}."` (valores formatados em BRL pt-BR, ex.: `"…entradas R$ 25.500,00, saídas R$ 20.180,40, resultado + R$ 5.319,60."`). Para cada mês há dois `<rect>`: classe `cash-flow__bar--income` e `cash-flow__bar--expense`, ambos com `data-month="2026-07"` (formato `yyyy-MM`), na ordem cronológica de `months`.
29. Altura das barras: com a área útil de **160 unidades** do `viewBox`, a altura de cada `<rect>` = `valor / max(totalIncome, totalExpense entre todos os meses) * 160` (tolerância ±0,5). O maior valor do período tem altura 160; valor 0 tem altura 0. Abaixo de cada par de barras há o rótulo `monthAbbreviation` (`"jul"`, …, `"dez"`) e o resultado do mês com sinal, ex.: `"+ R$ 1.560,00"` / `"− R$ 200,00"` (mesma regra de sinal do critério 19). Há legenda visível com `"Entradas"` e `"Saídas"` e as cores do D4.
30. **Tabela alternativa.** Abaixo do gráfico há `<details>` com `<summary>Ver dados em tabela</summary>` contendo um `<table>` com `<caption>` `"Fluxo de caixa mês a mês"` e colunas `Mês` (`shortMonthLabel`), `Entradas`, `Saídas`, `Resultado`, `Resultado acumulado` (`accumulatedBalance`), uma linha por mês na ordem cronológica, e uma linha final `Total` com `totalIncome`, `totalExpense`, `balance` e célula vazia no acumulado. Cabeçalhos com `<th scope="col">`.
31. **Vazio.** Given todos os meses com `totalIncome = 0` e `totalExpense = 0`, Then não há `<svg>` e a seção mostra `"Sem entradas nem saídas de jul/2026 a dez/2026."` (classe `empty-state`).
32. **Carregando/erro.** Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar o fluxo de caixa."` com `role="alert"` e `"Tentar novamente"` que refaz só `cash-flow`.

### G. Próximas faturas dos cartões (comprometimento)
33. Given o exemplo de `01-relatorios.md` (`fromMonth: 12, fromYear: 2026, totalValue: 4380`, cards Nubank 1234 = 3180 e Inter 9876 = 1200, months dez/2026 = 1830.4 [Nubank 1430.4, Inter 400] e jan/2027 = 1350 [Nubank 950, Inter 400]), Then a seção mostra `"R$ 4.380,00 comprometidos a partir de dez/2026"`, uma legenda com um item por cartão de `cards`, na ordem recebida (`"Nubank •••• 1234 — R$ 3.180,00"`, `"Inter •••• 9876 — R$ 1.200,00"`), com marcador de cor do ciclo D4 pela posição em `cards` (1º = primary, 2º = accent).
34. Para cada item de `months` (ordem recebida) há uma linha com `shortMonthLabel` (`"dez/2026"`), o total do mês (`"R$ 1.830,40"`), uma barra empilhada (decorativa, `aria-hidden="true"`) cuja largura total = `totalValue do mês / maior totalValue entre os meses * 100%` e cujos segmentos têm largura proporcional ao `value` de cada cartão, com a cor do cartão (casada por `creditCardId` com a posição em `cards`), e, em texto visível, a divisão por cartão: `"Nubank R$ 1.430,40 · Inter R$ 400,00"`.
35. A seção não depende do mês selecionado nem do toggle (critérios 14 e 15) e mostra o texto auxiliar `"Parcelas lançadas nos cartões cadastrados no app. Cartões conectados pelo Open Finance não entram aqui."`.
36. **Vazio.** Given `cards: []`, Then mostra `"Você ainda não cadastrou cartões."` com link `"Cadastrar cartão"` para `/credit-cards`, sem legenda nem linhas. Given `cards` não vazio e `months: []`, Then mostra `"Nenhuma parcela futura nos seus cartões."` (sem linhas de mês; legenda pode ser omitida).
37. **Carregando/erro.** Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar as próximas faturas."` com `role="alert"` e `"Tentar novamente"` que refaz só `credit-card-commitment`.

### H. Acessibilidade, layout e regressão
38. A página tem um único `<h1>` "Relatórios"; cada seção é um `<section>` com `aria-labelledby` apontando para o seu `<h2>`. Todos os controles (seletor de mês, toggle, seletores de tipo e período, "Tentar novamente", `<summary>`) são alcançáveis por Tab e acionáveis por teclado, com foco visível (`:focus-visible`, contorno de 2px como no UX-10).
39. [inspeção] Em ≥ 960px: os 4 tiles do resumo ficam numa linha; "Gastos por categoria" e "Fluxo de caixa" lado a lado em duas colunas; "Próximas faturas" em largura total; o conteúdo usa o page shell (`mm-page-shell`) e os cards o estilo existente (`mm-card-base`), como no mockup `mock-completo.pdf` p. 7. Em 375px tudo empilha em uma coluna, o SVG escala para a largura do card (sem rolagem horizontal da página) e os tiles ficam 2×2 ou 1 por linha.
40. [inspeção] Contraste: textos ≥ 4,5:1 sobre o fundo; barras e marcadores ≥ 3:1 sobre branco (só tokens do D4). Nenhuma informação depende só de cor (todo valor também está em texto).
41. `npx ng test --watch=false --browsers=ChromeHeadless` passa com 0 falhas e `npm run build` termina sem erros (warnings de budget de estilo já aceitos no board continuam aceitáveis). Nenhuma dependência nova em `package.json`.

## Casos de borda
- **Virada de ano**: dezembro → "Mês anterior" → novembro; janeiro/2027 → dezembro/2026 (critério 6). Fluxo de 12 meses cruzando o ano (critério 27).
- **Fevereiro bissexto**: `to` = `2028-02-29` (critério 6).
- **`balance` negativo** e **`accumulatedBalance` negativo**: sinal "−" (U+2212) e valor absoluto; nunca `-R$`.
- **Categoria com `value` 0**: pode vir (ex.: arredondamento); barra 0% e texto `R$ 0,00`.
- **`percentage` com soma ≠ 100** (arredondamento do backend): exibir como vem, sem normalizar.
- **Cartão em `months[].cards` que não está em `cards`** (inconsistência): usar a última cor do ciclo e o `name` do próprio item.
- **Muitos cartões** (> 5): o ciclo de cores se repete; a legenda e o texto por mês desambiguam.
- **401**: o interceptor do FE-1 cuida (limpa sessão e vai ao login); a tela só mostra o erro da seção até a navegação, o que é aceitável (FE-1, "Casos de borda").
- **API sem BE-1 implementado (404)**: cai no estado de erro de cada seção. Não há fallback de cálculo no frontend.

## Fora de escopo
- Gráfico de rosca, gráfico de linha do acumulado, tooltips/hover com valores, animações de gráfico, exportar PDF/CSV.
- Escolher intervalo livre de datas (`from`/`to` arbitrários) para categorias; só o mês selecionado.
- Persistir mês, toggle, tipo ou período na URL ou no `localStorage`.
- Clicar numa categoria para ver as transações dela (pode virar ticket depois do FE-4).
- Cor própria por categoria (o contrato não tem); paleta categórica nova; alterações em `src/styles.scss` ou `src/styles/_shared.scss`.
- Orçamentos e Metas do mockup (não existem no contrato).
- A tela de Contas (FE-3) e as mudanças em Painel/Transações (FE-4).
- Lazy loading de rotas, rota curinga/404.

## Arquivos permitidos
Criar ou alterar **somente**:
- `src/app/app.routes.ts`, `src/app/app.routes.spec.ts` (**dono nesta rodada**)
- `src/app/shared/nav-bar/**` (**dono nesta rodada**)
- `src/app/features/reports/**` (novo: `reports.component.ts|.html|.scss|.spec.ts`; subcomponentes da tela também ficam aqui)
- `src/app/features/accounts/accounts.component.ts` (**só o placeholder**; sem `.html`/`.scss`/`.spec.ts` — o FE-3 cria os seus)
- `src/app/shared/month-picker/**` (novo), `src/app/shared/charts/**` (novo)
- `src/app/core/models/enums.model.ts`, `src/app/core/models/report.model.ts` (novo), `src/app/core/models/bank-account.model.ts` (novo)
- `src/app/core/services/report.service.ts` + `.spec.ts` (novos), `src/app/core/services/bank-account.service.ts` + `.spec.ts` (novos)
- `src/app/core/utils/month.ts` + `month.spec.ts` (novos)

**Somente leitura:** `src/styles.scss`, `src/styles/_shared.scss` (usar os mixins existentes), demais `core/**`, `app.config.ts`, `app.component.*`.

**Proibido:** `docs/api-contract.md`, `docs/board.md`, `package.json`/lockfile, `features/dashboard/**`, `features/transactions/**`, `features/categories/**`, `features/credit-cards/**`, `features/login/**`, `core/models/transaction.model.ts`, `core/services/transaction.service.ts`, qualquer arquivo de Open Finance (`core/open-finance/**`, `open-finance.model.ts`, `open-finance.service.ts`).

## Dependências externas / bloqueios conhecidos
- **BE-1** (endpoints `/api/report/*`) e **BE-2** (`/api/accounts`) no backend. O desenvolvimento e o QA são feitos com `HttpTestingController`; a validação manual no navegador só funciona depois que a API local tiver esses endpoints.
- **Ordem de execução**: FE-2 roda **primeiro e sozinho**. FE-3 e FE-4 dependem da base compartilhada daqui e só começam depois do FE-2 aprovado pelo QA.
