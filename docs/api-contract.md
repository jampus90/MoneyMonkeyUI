# MoneyMonkey API — Contrato

> Fonte da verdade para PO, Dev e QA. Não inferir/inventar endpoints, campos ou enums fora do que está aqui.
> Se o contrato real (Swagger) divergir deste documento, este documento deve ser atualizado primeiro — nenhum código é escrito contra um contrato desatualizado.

> **ARQ-1 (2026-12-29)**: este documento ganhou as seções **Reports**, **Open Finance** e **Bank Accounts**, novos campos em
> **Transactions** e quatro enums novos. Tudo o que foi acrescentado está marcado com **(novo em ARQ-1)**. Esses endpoints
> são o **desenho** acordado pelo Tech Lead; serão implementados nos tickets BE-1 (Reports) e BE-2 (Open Finance, Bank
> Accounts, alterações em Transactions). Detalhes de regra de cálculo em `MoneyMonkeyDocs/01-relatorios.md` e de arquitetura
> em `MoneyMonkeyDocs/02-open-finance-arquitetura.md`.

> **Ajustado pós-implementação (2026-12-29)**: as seções ARQ-1 foram reconciliadas com o código real da API (branch
> `feat/relatorios-open-finance`, BE-1 e BE-2). Cada ajuste está marcado com **(ajustado pós-implementação)**. Resumo das
> divergências e do motivo de cada uma: seção "Divergências reconciliadas" em `MoneyMonkeyDocs/01-relatorios.md` e
> `MoneyMonkeyDocs/02-open-finance-arquitetura.md`.

> **ARQ-2 (2026-12-29)**: **Investimentos** via Open Finance — seção nova **Investments**, endpoint
> `GET /api/report/net-worth` (patrimônio), quatro enums novos e campos novos (aditivos) em `SyncResultResponse` e
> `BankConnectionResponse`; o `DELETE` de conexão passa a remover também os investimentos. Tudo marcado com
> **(novo em ARQ-2)**. É **desenho** do Tech Lead, a implementar no BE-4 (API) e FE-6 (UI). Regras em
> `MoneyMonkeyDocs/05-investimentos.md`. Os dados vêm do provedor `Fake` em Development; o mapeamento da Pluggy não foi validado.

> **Ajustado em BE-4 (2026-12-29)**: implementado na API. Decisões do usuário: **FII ganhou tipo próprio** em `InvestmentType`
> (`Fii = 2`; `Acao`..`Outro` passaram a 3..7), cartão não é subtraído do patrimônio, desconectar sempre remove os
> investimentos e previdência entra no patrimônio como fatia própria da alocação. Valores do `Fake` (Aurora + Horizonte
> conectados): 8 investimentos ativos (9 com `includeClosed=true`), `totalBalance` **82.172,90**; `net-worth` =
> 16.297,57 (contas) + 82.172,90 = **98.470,47**, `creditCardBalance` 1.274,90. Marcas: **(ajustado em BE-4)**.

## Ambiente

- Base URL (http): `http://localhost:5217`
- Base URL (https): `https://localhost:7002`
- Swagger: `/swagger`
- Repositório: MoneyMonkey API (ASP.NET Core 8), repositório separado deste frontend.

## Autenticação

- JWT Bearer.
- `POST /api/auth/login` retorna o token.
- Todas as rotas exigem header `Authorization: Bearer <token>`, **exceto**:
  - `POST /api/auth/login`
  - `POST /api/user` (cadastro de usuário)
  - `POST /api/open-finance/webhook` **(novo em ARQ-1)** — chamado pelo provedor Open Finance, nunca pelo frontend.

## Convenções gerais

- Datas (`date`) trafegam como `"yyyy-MM-dd"`; datas-hora (`date-time`) como ISO 8601 UTC (`"2026-12-29T03:15:00Z"`).
- Valores monetários (`number`) são decimais em BRL, sempre **positivos** — o sentido vem do `type` (`Entrada`/`Saida`).
- Erros de negócio respondem `{ message: string }` (mesmo formato dos endpoints existentes).
- **(ajustado pós-implementação)** Erros de *binding/validação do ASP.NET* (query param que não converte — ex.: `type=abc`,
  `from=2026-13-01`, `month=x` —, corpo JSON malformado, campo `required` ausente, `[StringLength]`/`[Range]` violado)
  **não** usam `{ message }`: respondem **400** com o `ValidationProblemDetails` padrão do `[ApiController]`
  (`{ type, title, status, errors: { [campo]: string[] }, traceId }`). O frontend deve tratar os dois formatos de 400
  (usar `message` quando existir; senão uma mensagem genérica).
- **(ajustado pós-implementação)** Campos opcionais (`?` nos DTOs) trafegam como **`null`** quando vazios (a API não omite
  propriedades nulas). Tipar como `campo?: T | null`.

## Bloqueio conhecido (dependência externa)

⚠️ A API **não tem CORS configurado** hoje. Isso impede o frontend Angular (origem diferente) de consumir a API diretamente em dev/prod até que o backend habilite CORS. Este é um item de backlog do lado do backend — **não deve ser contornado no frontend** (ex.: proxies gambiarra, disable de segurança do browser, etc.). Rastrear como dependência bloqueante no board.

---

## Auth

### `POST /api/auth/login`
Sem autenticação.

**Request** `LoginRequest`
```ts
{
  username: string;
  password: string;
}
```

**Response 200** `LoginResponse`
```ts
{
  token: string;
  expiresAt: string; // date-time
  userId: number;     // int64
  firstName: string;
  lastName: string;
  userType: UserType;
}
```

**Response 401**: credenciais inválidas (sem corpo tipado assumido — tratar como erro genérico de autenticação).

---

## Users

### `POST /api/user`
Sem autenticação. Cadastro de usuário.

**Request** `UserRequest`
```ts
{
  firstName: string;
  lastName: string;
  userType: UserType;
  username: string;
  password: string;
}
```

**Response 200** `UserResponse`
```ts
{
  userId: number;     // int64
  firstName: string;
  lastName: string;
  userType: UserType;
}
```

### `GET /api/user` [auth]

**Response 200** `UserResponseList`
```ts
{
  userResponses: UserResponse[];
}
```

---

## Categories

### `GET /api/category` [auth]

**Response 200** `CategoryResponseList`
```ts
{
  categoryResponses: CategoryResponse[];
}
```

### `POST /api/category` [auth]

**Request** `CategoryRequest`
```ts
{
  name: string;       // max 50
  type: TransactionType;
}
```

**Response 200** `CategoryResponse`
```ts
{
  categoryId: number;  // int32
  name: string;
  type: TransactionType;
}
```

---

## Transactions

### `GET /api/transaction` [auth]

**Query params (novo em ARQ-1)** — todos **opcionais**; sem nenhum, o comportamento é o de antes (todas as transações do
usuário, ordenadas por `transactionDate` desc). Os filtros são combinados com **E**.

| Param | Tipo | Regra |
|---|---|---|
| `from` | `string` (date) | `transactionDate >= from` |
| `to` | `string` (date) | `transactionDate <= to`. Se `from > to` → **400** |
| `type` | `TransactionType` (número) | filtra por tipo. **(ajustado em BE-5)** número fora do enum (ex.: `2`, `-1`) ou texto que não é nome do enum → **400 ProblemDetails**; o nome do enum em texto também é aceito, sem diferenciar maiúsculas (ex.: `Saida`/`saida` = `1`) → 200 filtrando. O frontend deve continuar enviando o número |
| `categoryId` | `number` (int32) | filtra por categoria (não valida dono: categoria de outro usuário simplesmente não retorna nada) |
| `source` | `TransactionSource` (número) | `0` = só manuais, `1` = só importadas. **(ajustado em BE-5)** mesma regra de `type`: número fora do enum ou texto desconhecido → 400 ProblemDetails; nome do enum (`OpenFinance`, qualquer caixa) → 200 filtrando |
| `bankAccountId` | `number` (int32) | só transações importadas daquela conta bancária |

Exemplo: `GET /api/transaction?from=2026-12-01&to=2026-12-31&type=1&source=1`

**Response 200** `TransactionResponseList`
```ts
{
  transactionResponses: TransactionResponse[];
}
```

**Response 400** (novo em ARQ-1): `from` posterior a `to` → `{ message: "A data inicial não pode ser posterior à data final." }`.
Datas inválidas (não `yyyy-MM-dd`) → 400 ProblemDetails **(ajustado pós-implementação)**.

### `POST /api/transaction` [auth]

**Request** `TransactionRequest`
```ts
{
  transactionName: string;          // max 100
  value: number;                    // > 0.01
  type: TransactionType;
  paymentMethod?: PaymentMethod;
  categoryId?: number;              // int32, opcional
  transactionDate?: string;         // date, opcional
  isInternalTransfer?: boolean;     // (novo em ARQ-1) opcional, default false — ver nota abaixo
}
```

**Response 200** `TransactionResponse`
```ts
{
  transactionId: number;            // int32
  transactionName: string;
  value: number;
  type: TransactionType;
  paymentMethod?: PaymentMethod;
  categoryId?: number;              // int32
  transactionDate?: string;
  source: TransactionSource;        // (novo em ARQ-1) sempre presente; transações antigas = 0 (Manual)
  bankAccountId?: number;           // (novo em ARQ-1) int32; só em transações importadas e enquanto a conta existir
  externalCategory?: string;        // (novo em ARQ-1) categoria crua do provedor Open Finance (ex.: "Groceries"); só informativo
  isInternalTransfer: boolean;      // (novo em ARQ-1) true = movimentação entre contas próprias / pagamento de fatura
  isPending: boolean;               // (novo em 2026-12-29) compra de cartão importada, ainda em fatura não fechada
  installmentNumber?: number;       // (novo em 2026-12-29) cartão importado: parcela "3" de "3 de 10"
  installmentsCount?: number;       // (novo em 2026-12-29)
}
```

**(novo em 2026-12-29)** Compras do cartão importado contam no **dia da compra**; cada parcela seguinte, no seu próprio mês. Parcelas
com data futura não entram nesta lista nem nos relatórios até a data chegar (só nas faturas).

**Response 400**: quando `categoryId` não pertence ao usuário autenticado.

> **`isInternalTransfer` (novo em ARQ-1)**: transações marcadas assim **não entram nos relatórios** (`/api/report/*`), para
> evitar dupla contagem — ex.: o débito "Pagamento de fatura" na conta corrente quando as compras do cartão já estão
> registradas, ou uma transferência da corrente para a poupança. Continuam aparecendo na lista de transações. A sincronização
> Open Finance marca automaticamente; o usuário pode marcar em lançamentos manuais.

---

## Credit Cards

> Fluxo paralelo a Transactions — compras de cartão de crédito **não** criam `Transaction`. Elas vivem em `CreditCardPurchase` / `CreditCardInstallment` e aparecem via fatura (`fatura`).
> **(novo em ARQ-1)** Nos relatórios, as parcelas (`CreditCardInstallment`) contam como **saída no mês da fatura** — ver seção Reports.

### `GET /api/creditcard` [auth]

**Response 200** `CreditCardResponseList`
```ts
{
  creditCardResponses: CreditCardResponse[];
}
```

### `POST /api/creditcard` [auth]

**Request** `CreditCardRequest`
```ts
{
  name: string;            // max 50
  brand: CardBrand;
  lastFourDigits: string;  // exatamente 4 caracteres
  closingDay: number;      // 1-28
  dueDay: number;          // 1-28
  creditLimit?: number;
}
```

**Response 200** `CreditCardResponse`
```ts
{
  creditCardId: number;  // int32
  name: string;
  brand: CardBrand;
  lastFourDigits: string;
  closingDay: number;
  dueDay: number;
  creditLimit?: number;
}
```

### `POST /api/creditcard/{creditCardId}/purchases` [auth]

**Request** `CreditCardPurchaseRequest`
```ts
{
  description: string;       // max 100
  totalValue: number;        // > 0.01
  purchaseDate?: string;     // date, opcional
  installmentsCount?: number; // 1-48, opcional
  categoryId?: number;       // int32, opcional
  isSubscription: boolean;   // default false
}
```

**Response 200** `CreditCardInstallmentResponse` (ver formato abaixo em Fatura)

**Response 400**: quando o cartão ou a categoria não pertencem ao usuário autenticado.

### `GET /api/creditcard/{creditCardId}/fatura?month=&year=` [auth]

`month` e `year` são **opcionais** — default é mês/ano atual.

**Response 200** `CreditCardInvoiceResponse`
```ts
{
  creditCardId: number;      // int32
  invoiceMonth: number;
  invoiceYear: number;
  dueDate: string;           // date
  totalValue: number;
  installments: CreditCardInstallmentResponse[];
}
```

`CreditCardInstallmentResponse`
```ts
{
  creditCardInstallmentId: number; // int32
  description: string;
  categoryId?: number;             // int32
  isSubscription: boolean;
  installmentNumber: number;
  installmentsCount: number;
  value: number;
  purchaseDate: string;      // date
}
```

---

## Reports (novo em ARQ-1)

> Todos `[auth]`, escopados pelo usuário do token. Somente leitura. Regras de cálculo completas em
> `MoneyMonkeyDocs/01-relatorios.md`. Resumo das regras:
> - `Transaction` conta pela `transactionDate`; `Entrada` soma em entradas, `Saida` em saídas.
> - Transações com `isInternalTransfer = true` são **ignoradas**.
> - Parcelas de cartão (`CreditCardInstallment`) contam como **saída** no **mês da fatura** (`invoiceMonth/invoiceYear`),
>   com a categoria da compra — controlado por `includeCreditCardInstallments` (default `true`).
> - Os relatórios contam **dados registrados no app** (manuais + importados). Saldo real do banco é `GET /api/accounts`.

### `GET /api/report/monthly-summary?month=&year=&includeCreditCardInstallments=` [auth]

`month` (1-12) e `year` opcionais — default mês/ano atual (UTC). `includeCreditCardInstallments` opcional, default `true`.
**400** se `month` fora de 1-12 ou `year` fora de 2000-2100 → `{ message }`. Valor não numérico → 400 ProblemDetails
**(ajustado pós-implementação)**. Os defaults são aplicados **campo a campo** (ex.: só `month=3` → março do ano atual).

**Response 200** `MonthlySummaryResponse`
```ts
{
  month: number;                     // 1-12
  year: number;
  totalIncome: number;               // soma das Entradas do mês
  totalExpense: number;              // soma das Saídas do mês (inclui creditCardExpense)
  creditCardExpense: number;         // parte de totalExpense que veio de parcelas de fatura (0 se desligado)
  balance: number;                   // totalIncome - totalExpense
  accumulatedBalance: number;        // resultado acumulado de todo o histórico até o fim do mês
  transactionCount: number;          // nº de Transactions do mês (não conta parcelas)
  previousMonth: MonthlyTotalsResponse;
  incomeChangePercent?: number;      // variação % vs mês anterior; ausente/null se o mês anterior for 0
  expenseChangePercent?: number;     // idem
}
```

`MonthlyTotalsResponse`
```ts
{
  month: number;
  year: number;
  totalIncome: number;
  totalExpense: number;
  creditCardExpense: number;
  balance: number;
  transactionCount: number;
}
```

### `GET /api/report/spending-by-category?from=&to=&type=&includeCreditCardInstallments=` [auth]

`from`/`to` (date) opcionais — default: primeiro e último dia do mês atual. `type` opcional — default `1` (`Saida`).
**400** `{ message }` se `from > to` ou intervalo maior que 366 dias.

**(ajustado pós-implementação)**:
- Defaults aplicados **campo a campo**: só `from` → `to` = último dia do **mês atual**; só `to` → `from` = primeiro dia do
  **mês atual** (não do mês de `to`). Logo, `to` anterior ao mês atual sem `from` resulta em **400** (`from > to`).
  Recomendação para o frontend: **sempre enviar os dois**.
- Limite de 366 dias é **inclusivo** e conta os dois extremos: `to - from + 1 <= 366` (ex.: `2026-01-01..2026-12-31` = 365 ok;
  `2024-01-01..2024-12-31` = 366 ok; `2026-01-01..2027-01-01` = 366 ok; `2026-01-01..2027-01-02` = 367 → 400).
- **(ajustado em BE-5)** `type` numérico fora do enum (ex.: `5`) ou texto que não é nome do enum → 400 **ProblemDetails**
  (binding do ASP.NET, não `{ message }`); o nome do enum em texto (ex.: `Saida`, qualquer caixa) é aceito → 200.
- Transações/parcelas cujo `categoryId` não é uma categoria **do usuário** (ou não existe) caem no grupo
  "Sem categoria" (`categoryId: null`).
- Desempate da ordenação: `value` desc, depois `categoryName` asc.

Parcelas de cartão só entram quando `type = Saida`, com granularidade de **mês**: entra a parcela cuja fatura
(`invoiceYear/invoiceMonth`) está entre o mês de `from` e o mês de `to` (inclusive).

**Response 200** `SpendingByCategoryResponse`
```ts
{
  from: string;                      // date
  to: string;                        // date
  type: TransactionType;
  totalValue: number;
  categories: CategorySpendingResponse[]; // ordenado por value desc, depois categoryName asc (ajustado pós-implementação)
}
```

`CategorySpendingResponse`
```ts
{
  categoryId?: number;               // int32; ausente/null = "Sem categoria"
  categoryName: string;              // "Sem categoria" quando categoryId é null
  value: number;
  percentage: number;                // 0-100, 2 casas; soma ≈ 100
  transactionCount: number;          // nº de lançamentos (Transactions + parcelas) no grupo
}
```

### `GET /api/report/cash-flow?from=&to=&includeCreditCardInstallments=` [auth]

`from`/`to` (date) opcionais; só o **mês** de cada um importa (dias são ignorados). Default: últimos 6 meses incluindo o atual.
**400** `{ message }` se `from > to` ou mais de 24 meses no intervalo. Todos os meses do intervalo aparecem, mesmo zerados.

**(ajustado pós-implementação)**:
- `from > to` compara **só ano/mês**: `from=2026-12-31&to=2026-12-01` é válido (mesmo mês → 1 mês).
- 24 meses é inclusivo (`2025-01..2026-12` ok; `2025-01..2027-01` = 25 → 400).
- Defaults campo a campo: nenhum → `to` = hoje (UTC), `from` = `to` − 5 meses; só `to` → `from` = `to` − 5 meses
  (6 meses terminando em `to`); só `from` → `to` = hoje (UTC) (se `from` for de mês futuro → 400).

**Response 200** `CashFlowResponse`
```ts
{
  fromMonth: number;
  fromYear: number;
  toMonth: number;
  toYear: number;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  months: CashFlowMonthResponse[];   // ordem cronológica crescente
}
```

`CashFlowMonthResponse`
```ts
{
  month: number;
  year: number;
  totalIncome: number;
  totalExpense: number;              // inclui creditCardExpense
  creditCardExpense: number;
  balance: number;                   // totalIncome - totalExpense do mês
  accumulatedBalance: number;        // resultado acumulado de todo o histórico até o fim do mês
}
```

### `GET /api/report/credit-card-commitment` [auth]

Comprometimento futuro dos cartões cadastrados no app (fluxo `CreditCard`/`CreditCardPurchase`): soma das parcelas com fatura
**a partir do mês atual (inclusive)**. Contas de cartão importadas via Open Finance **não** entram (não têm parcelas futuras
no modelo). Sem parâmetros. "Mês atual" = mês corrente em **UTC**.

**Response 200** `CreditCardCommitmentResponse`
```ts
{
  fromMonth: number;                 // mês atual
  fromYear: number;
  totalValue: number;                // soma de tudo
  cards: CardCommitmentTotalResponse[];   // um por cartão do usuário (inclusive com totalValue 0); ordenado por name, depois creditCardId (ajustado pós-implementação)
  months: CommitmentMonthResponse[];      // só meses com valor > 0, ordem crescente
}
```

`CardCommitmentTotalResponse`
```ts
{
  creditCardId: number;              // int32
  name: string;
  lastFourDigits: string;
  totalValue: number;
}
```

`CommitmentMonthResponse`
```ts
{
  month: number;
  year: number;
  totalValue: number;
  cards: CardCommitmentValueResponse[];  // só cartões com valor > 0 no mês; ordenado por name, depois creditCardId (ajustado pós-implementação)
}
```

`CardCommitmentValueResponse`
```ts
{
  creditCardId: number;              // int32
  name: string;
  value: number;
}
```


### `GET /api/report/net-worth` [auth] (novo em ARQ-2)

Patrimônio atual = saldo em contas bancárias importadas (**sem cartões**) + investimentos ativos. Sem parâmetros.
Lê só o que já está gravado (não chama o provedor): com Open Finance desligado ou sem conexões, devolve tudo zerado.
Regras completas em `MoneyMonkeyDocs/05-investimentos.md` ("Regras de cálculo").

**Response 200** `NetWorthResponse`
```ts
{
  netWorth: number;                  // accountsBalance + investmentsBalance (cartão NÃO é subtraído)
  accountsBalance: number;           // soma de balance das contas Corrente, Poupanca e Outro em BRL (negativo entra negativo)
  investmentsBalance: number;        // soma de balance dos investimentos com status Ativo em BRL
  creditCardBalance: number;         // informativo: soma das contas CartaoCredito em BRL (fatura em aberto); não entra no netWorth
  investmentAllocation: InvestmentAllocationResponse[];  // por tipo; só tipos com saldo > 0; ordenado por balance desc, depois type
                                     // (ajustado em BE-4) previdência (Previdencia) e FII (Fii) aparecem como fatias próprias
  excludedNonBrlCount: number;       // contas (não cartão) + investimentos ativos em moeda ≠ BRL, deixados fora das somas
  staleConnectionCount: number;      // conexões com status AcaoNecessaria ou Erro (valores podem estar desatualizados)
  oldestUpdatedAt?: string | null;   // date-time; menor updatedAt entre as contas e investimentos somados; null se não houver nenhum
}
```

`InvestmentAllocationResponse`
```ts
{
  type: InvestmentType;
  balance: number;
  percentage: number;                // balance / investmentsBalance × 100, 2 casas (AwayFromZero); a soma pode dar 99,99–100,01
}
```

**Não há histórico**: a API guarda só o saldo atual de contas e investimentos, então não existe série de patrimônio por
mês. Não inferir/plotar evolução no frontend. (Histórico exigiria snapshots diários — ticket futuro, fora do BE-4.)

---

## Open Finance (novo em ARQ-1)

> Integração **pré-preparada**: o provedor ativo vem da configuração da API (`OpenFinance:Provider`).
> - `None` (padrão em produção): tudo desligado. `GET status` responde `enabled: false`; os endpoints que dependem do
>   provedor (`connect-token`, `POST connections`, `sync`) respondem **409** `{ message: "Open Finance não está configurado." }`.
>   `GET connections`, `DELETE connections/{id}` e as regras de categoria continuam funcionando (listas vazias, etc.).
> - `Fake` (padrão em Development): bancos e transações fictícios, determinísticos — para a UI funcionar ponta a ponta.
> - `Pluggy`: implementação real, **ainda não validada** contra a API da Pluggy.
>
> Todos `[auth]` e escopados pelo usuário, **exceto** o webhook.

### `GET /api/open-finance/status` [auth]

**Response 200** `OpenFinanceStatusResponse`
```ts
{
  provider: OpenFinanceProviderType;
  enabled: boolean;                  // false somente quando provider = None
  connectionCount: number;           // conexões do usuário
}
```

O frontend usa `provider` para escolher o adapter do widget de conexão (`Fake` → seletor fictício; `Pluggy` → Pluggy Connect).

### `POST /api/open-finance/connect-token` [auth]

Gera o token de curta duração que o widget de conexão do provedor precisa.

**Request** `ConnectTokenRequest` (corpo opcional)
```ts
{
  bankConnectionId?: number;         // int32; informe para reautenticar/atualizar uma conexão existente (modo "update")
}
```

**Response 200** `ConnectTokenResponse`
```ts
{
  provider: OpenFinanceProviderType;
  accessToken: string;               // repassar ao widget; não guardar
  itemId?: string | null;            // (novo em 2026-12-29) só com bankConnectionId: id da conexão no provedor, a repassar ao widget (Pluggy: updateItem)
  expiresAt?: string | null;         // date-time; (ajustado pós-implementação) Fake: agora + 30 min; Pluggy: sempre null
}                                    // (a resposta da Pluggy não traz expiração — gerar um token novo a cada abertura do widget)
```

**Response 400** `{ message }`:
- `bankConnectionId` não existe / não pertence ao usuário → `"Conexão bancária inválida para este usuário."`
- **(ajustado pós-implementação)** `bankConnectionId` de uma conexão criada com **outro provedor** (ex.: conexão `Fake` e API
  agora em `Pluggy`) → `"Esta conexão foi criada com outro provedor Open Finance e não pode ser usada com o provedor atual. Remova-a e conecte o banco novamente."`

**Response 409**: Open Finance não configurado (`"Open Finance não está configurado."`).
**Response 502**: falha ao falar com o provedor `{ message }`.

### `POST /api/open-finance/connections` [auth]

Registra a conexão criada pelo widget e dispara a **primeira sincronização** (síncrona, dentro da requisição).
Idempotente: se o usuário já tem conexão com o mesmo `itemId` **no provedor atual**, sincroniza a existente e a retorna.

**Request** `CreateBankConnectionRequest`
```ts
{
  itemId: string;                    // max 100; id da conexão no provedor (Fake: "fake-item-aurora" | "fake-item-horizonte")
}
```

**Response 200** `BankConnectionResponse`. **(ajustado pós-implementação)** 200 não significa `Ativa`: se o provedor
informar que o item precisa de ação ou está com erro, volta 200 com `status = AcaoNecessaria | Erro` e `statusMessage`.

**Response 400** `{ message }`: `itemId` vazio/só espaços (`"Informe o identificador da conexão (itemId)."`), desconhecido
no provedor, pertencente a outro usuário ou, exceto no `Fake`, sem usuário identificado pelo provedor (ajustado em 2026-12-29) (`"Conexão não encontrada no provedor Open Finance."`). `itemId` ausente ou com
mais de 100 caracteres → 400 **ProblemDetails** (ajustado pós-implementação).
**Response 409**: Open Finance não configurado. **Response 502**: falha ao falar com o provedor.
**(ajustado pós-implementação)** Se a falha (502) ocorrer **durante a primeira sincronização**, a conexão **já foi gravada**
(com `status = Erro`) e aparece em `GET connections` — a UI deve recarregar a lista também no 502.
**(ajustado em BE-3)** Chamadas **concorrentes** com o mesmo `itemId` (ex.: duplo clique) não dão mais 500: todas respondem
**200** com a **mesma** conexão. A que chegar enquanto outra já sincroniza recebe a conexão com `status = Atualizando`
(sem rodar uma segunda sincronização) — recarregar `GET connections` logo depois mostra o status final.

### `GET /api/open-finance/connections` [auth]

**Response 200** `BankConnectionResponseList`
```ts
{
  bankConnectionResponses: BankConnectionResponse[];   // ordenado por institutionName, depois bankConnectionId (ajustado pós-implementação)
}
```

`BankConnectionResponse`
```ts
{
  bankConnectionId: number;          // int32
  provider: OpenFinanceProviderType;
  institutionName: string;
  status: BankConnectionStatus;
  statusMessage?: string;            // detalhe do último erro, quando houver (texto amigável em pt-BR)
  lastSyncAt?: string;               // date-time
  consentExpiresAt?: string;         // date-time
  createdAt: string;                 // date-time
  accounts: BankAccountResponse[];   // (ajustado pós-implementação) ordenado por name
  investmentCount: number;           // (novo em ARQ-2) nº de investimentos com status Ativo desta conexão
  investmentsBalance: number;        // (novo em ARQ-2) soma de balance desses investimentos (BRL)
}
```

### `POST /api/open-finance/connections/{bankConnectionId}/sync` [auth]

Sincroniza agora: atualiza status do item, contas/saldos e importa transações novas (dedup por id externo).

**Response 200** `SyncResultResponse`
```ts
{
  bankConnectionId: number;          // int32
  status: BankConnectionStatus;
  lastSyncAt?: string | null;        // date-time; (ajustado pós-implementação) null quando a conexão nunca sincronizou com
                                     // sucesso e o provedor devolveu AcaoNecessaria/Erro (ou item inexistente)
  accountsCreated: number;
  accountsUpdated: number;
  transactionsCreated: number;
  transactionsUpdated: number;       // já existiam (mesmo id externo) e mudaram valor/data/descrição, ou foram
                                     // religadas à conta (bankAccountId estava null) (ajustado pós-implementação)
  transactionsSkipped: number;       // duplicadas sem mudança ou pendentes de conta (pendentes de cartão são importadas)
  investmentsCreated: number;        // (novo em ARQ-2) posições de investimento novas
  investmentsUpdated: number;        // (novo em ARQ-2) posições já existentes atualizadas
  investmentsClosed: number;         // (novo em ARQ-2) posições ativas que sumiram do provedor → status Encerrado
  investmentTransactionsCreated: number;  // (novo em ARQ-2) movimentações de investimento novas
  investmentTransactionsUpdated: number;  // (novo em ARQ-2) movimentações existentes que mudaram
                                     // (novo em ARQ-2) os 5 contadores de investimento são 0 quando a sincronização de
                                     // investimentos está desligada na API (OpenFinance:SyncInvestments=false)
}
```

**(ajustado pós-implementação)** Response 200 nem sempre é sucesso — conferir `status`:
- `Ativa`: sincronizou.
- `AcaoNecessaria` / `Erro` informados pelo provedor: 200, contadores zerados, `statusMessage` gravado na conexão.
- Item **inexistente no provedor** (removido lá): **200** com `status = Erro` e a conexão fica com `statusMessage =
  "A conexão não foi encontrada no provedor. Remova e conecte o banco novamente."` (não é 502).

- **(ajustado em BE-3)** Sincronização **já em andamento** para essa conexão (outro clique, outra aba ou webhook, iniciada
  há menos de 5 min): **200** com `status = Atualizando`, contadores zerados e `lastSyncAt` atual — nada é executado de novo.
  A UI pode mostrar "Atualizando…" e recarregar `GET connections` em seguida. Um `Atualizando` com mais de 5 min é tratado
  como travado e a sincronização roda normalmente.

Como `SyncResultResponse` não traz `statusMessage`, a UI deve recarregar `GET connections` após o sync para exibi-la.

**Response 404**: conexão não existe ou não é do usuário (`"Conexão bancária não encontrada."`).
**Response 409** `{ message }`: Open Finance não configurado (`"Open Finance não está configurado."`) **ou (ajustado
pós-implementação)** conexão criada com **outro provedor** (`"Esta conexão foi criada com outro provedor Open Finance e não
pode ser usada com o provedor atual. Remova-a e conecte o banco novamente."`). Diferenciar pela mensagem — ou, melhor,
comparar `connection.provider` com `status.provider` antes de oferecer "Sincronizar".
**Response 502**: falha de comunicação com o provedor (a conexão fica com `status = Erro` e
`statusMessage = "Não foi possível sincronizar com o banco. Tente novamente."`). **(ajustado em BE-3)** Erros internos
inesperados durante o sync também respondem **502** com `{ message: "Não foi possível sincronizar com o banco. Tente
novamente." }` (antes: 500) e deixam a conexão em `Erro` com essa mesma mensagem — nunca presa em `Atualizando`.

### `DELETE /api/open-finance/connections/{bankConnectionId}?deleteTransactions=` [auth]

Remove a conexão e suas contas bancárias e pede ao provedor que apague o item (melhor esforço — falha no provedor não impede
a remoção local). **(ajustado pós-implementação)** O provedor só é chamado se estiver habilitado **e** for o mesmo da
conexão; caso contrário (ex.: `None`, ou conexão `Fake` com API em `Pluggy`) a remoção é só local — sempre 204. `deleteTransactions` opcional, default `false`:
- `false`: transações importadas são **mantidas** como histórico (`bankAccountId` passa a ser nulo, `source` continua `1`).
- `true`: transações importadas das contas dessa conexão são **apagadas** (direito de exclusão — LGPD).
- **(novo em ARQ-2)** Em **ambos** os casos, os **investimentos** da conexão e suas movimentações são **sempre removidos**
  (são espelho do provedor; mantê-los distorceria o patrimônio). O diálogo de confirmação deve avisar isso.

**Response 204**: removida. **Response 404**: conexão não existe ou não é do usuário.

### `GET /api/open-finance/category-rules` [auth]

**Response 200** `CategoryRuleResponseList`
```ts
{
  categoryRuleResponses: CategoryRuleResponse[];   // (ajustado pós-implementação) ordenado por categoryRuleId
}
```

`CategoryRuleResponse`
```ts
{
  categoryRuleId: number;            // int32
  pattern?: string;                  // trecho da descrição (case-insensitive)
  externalCategory?: string;         // categoria do provedor (igualdade case-insensitive)
  categoryId: number;                // int32
  createdAt: string;                 // date-time
}
```

### `POST /api/open-finance/category-rules` [auth]

Regras são aplicadas **só na importação** de transações novas (não recategorizam o que já existe).

**Request** `CategoryRuleRequest`
```ts
{
  pattern?: string;                  // max 100
  externalCategory?: string;         // max 100
  categoryId: number;                // int32, deve pertencer ao usuário
}
```
Pelo menos um de `pattern`/`externalCategory` é obrigatório. **(ajustado pós-implementação)** Os valores são gravados com
`trim`; string vazia/só espaços vira `null`.

**Response 200** `CategoryRuleResponse`. **Response 400** `{ message }`: nenhum critério informado
(`"Informe um trecho da descrição ou uma categoria do banco."`) ou categoria de outro usuário
(`"Categoria inválida para este usuário."`). `categoryId` ausente ou texto > 100 caracteres → 400 ProblemDetails.

### `DELETE /api/open-finance/category-rules/{categoryRuleId}` [auth]

**Response 204**: removida. **Response 404**: não existe ou não é do usuário (`"Regra de categoria não encontrada."`).

### `POST /api/open-finance/webhook` (sem auth)

Uso exclusivo do provedor (Pluggy). **Não é chamado pelo frontend.** Responde sempre **200**; quando
`provider != Pluggy` ignora o corpo.

**(ajustado em BE-3)** Query param `?token=<segredo>`, comparado (tempo constante) com `OpenFinance:Pluggy:WebhookSecret`,
que agora é **obrigatório** com `Provider = Pluggy` (a API não sobe sem ele). Token ausente/diferente — ou segredo vazio —
→ evento **ignorado**, nada é alterado (ainda 200). Qualquer erro ao processar é logado e a resposta continua 200. Corpo esperado `{ event, itemId, ... }` (lido cru; payload inválido é ignorado).
A sincronização disparada roda **dentro** do request. Validação da origem pela Pluggy ainda pendente
(`TODO(validar-pluggy)`, ver `MoneyMonkeyDocs/03-como-conectar-pluggy.md`).

---

## Bank Accounts (novo em ARQ-1)

### `GET /api/accounts` [auth]

Contas bancárias importadas via Open Finance (de todas as conexões do usuário).

**Response 200** `BankAccountResponseList`
```ts
{
  bankAccountResponses: BankAccountResponse[];  // ordenado por institutionName, depois name
  totalBalance: number;              // soma de balance das contas Corrente, Poupanca e Outro
  creditCardBalance: number;         // soma de balance das contas CartaoCredito (dívida, positivo). Em bancos do Open Finance regulado é o
                                     // limite utilizado (inclui parcelas futuras), não a fatura em aberto
}
```

`BankAccountResponse`
```ts
{
  bankAccountId: number;             // int32
  bankConnectionId: number;          // int32
  institutionName: string;
  name: string;                      // ex.: "Conta Corrente", "Cartão Aurora Platinum"
  type: BankAccountType;
  number?: string;                   // sempre mascarado, ex.: "•••• 1234"
  balance: number;                   // pode ser negativo (cheque especial)
  currencyCode: string;              // ex.: "BRL"
  updatedAt: string;                 // date-time da última atualização do saldo
  creditLimit?: number | null;       // (novo em 2026-12-29) só CartaoCredito, quando o banco informa
  billClosingDate?: string | null;   // (novo em 2026-12-29) date; fechamento da fatura atual, quando o banco informa
  billDueDate?: string | null;       // (novo em 2026-12-29) date; vencimento da fatura atual, quando o banco informa
}
```

### `GET /api/accounts/{bankAccountId}/fatura?month=&year=` [auth] (novo em 2026-12-29)

Fatura de um cartão **importado** (conta `CartaoCredito`). Mês/ano são os do **vencimento**. Sem `month`/`year`: a fatura aberta.

**Response 200** `ImportedCardInvoiceResponse`
```ts
{
  bankAccountId: number;
  invoiceMonth: number;              // mês do vencimento
  invoiceYear: number;
  status: CardInvoiceStatus;
  closingDate: string;               // date
  dueDate: string;                   // date
  datesEstimated: boolean;           // true = o banco não informou as duas datas desta fatura; calculadas pelas demais
  totalValue: number;                // total do banco quando totalFromBank; senão, itemsTotal
  itemsTotal: number;                // compras menos estornos dos items
  totalFromBank: boolean;
  minimumPayment?: number | null;
  items: {
    transactionId?: number | null;   // null = parcela prevista
    description: string;
    categoryId?: number | null;
    externalCategory?: string | null;
    purchaseDate: string;            // date da compra original
    installmentNumber?: number | null;
    installmentsCount?: number | null;
    value: number;                   // negativo = estorno
    isForecast: boolean;             // true = parcela futura calculada ("3 de 10"), ainda não informada pelo banco
  }[];                               // ordenado por purchaseDate desc
}
```
Pagamentos de fatura não aparecem em `items`. **Response 400**: só um de `month`/`year`, ou fora de 1–12 / 2000–2100.
**Response 404**: conta inexistente, de outro usuário ou que não é cartão.

---

## Investments (novo em ARQ-2)

> Posições de investimento importadas via Open Finance (de todas as conexões do usuário), gravadas pela sincronização
> (`POST /api/open-finance/connections/{id}/sync` e conexão inicial). Todos `[auth]`, escopados pelo usuário, só leitura.
> Não dependem do provedor estar ligado (leem o banco). Não existe cadastro manual de investimento.
> Movimentações de investimento **não** são `Transaction`: não aparecem em `GET /api/transaction` nem nos relatórios.
> Valores: decimais em BRL (ou na `currencyCode` do item), **sempre positivos** nas movimentações (o sentido vem de `type`).
> Percentuais (`*Return`, `profitPercentage`, `unitValueChangePercentage`, `indexerPercentage`, `fixedRate`) em **pontos percentuais**: `1.05` = 1,05%.

### `GET /api/investments?type=&bankConnectionId=&includeClosed=` [auth]

**Query params** — todos opcionais, combinados com **E**:

| Param | Tipo | Regra |
|---|---|---|
| `type` | `InvestmentType` (número) | filtra por tipo. **(ajustado em BE-5)** número fora do enum (ex.: `99`, `-1`) ou texto que não é nome do enum (ex.: `abc`) → **400 ProblemDetails**; o nome do enum em texto também é aceito, sem diferenciar maiúsculas (ex.: `Fii`/`fii` = `2`) → 200 filtrando. O frontend deve continuar enviando o número |
| `bankConnectionId` | `number` (int32) | só investimentos dessa conexão (conexão de outro usuário simplesmente não retorna nada) |
| `includeClosed` | `boolean` | default `false`: só `status = Ativo`; `true` inclui `Encerrado` |

**Response 200** `InvestmentResponseList`
```ts
{
  investmentResponses: InvestmentResponse[];  // ordenado por type, depois balance desc, depois investmentId
  totalBalance: number;              // soma de balance dos itens DESTA resposta com status Ativo e currencyCode "BRL"
}
```

`InvestmentResponse`
```ts
{
  investmentId: number;              // int32
  bankConnectionId: number;          // int32
  institutionName: string;           // instituição da conexão
  name: string;                      // ex.: "CDB Aurora 110% CDI", "PETR4"
  type: InvestmentType;
  subtype?: string | null;           // rótulo em pt-BR (ex.: "CDB", "Tesouro Direto", "Multimercado", "VGBL"); null se desconhecido
  code?: string | null;              // ticker ou ISIN
  issuer?: string | null;            // emissor (ex.: banco emissor do CDB)
  status: InvestmentStatus;
  balance: number;                   // saldo atual informado pela instituição (Encerrado: último saldo conhecido)
  amountInvested?: number | null;    // valor aplicado
  profitAmount?: number | null;      // balance − amountInvested; null se amountInvested ausente ou 0 (lucro aproximado)
  profitPercentage?: number | null;  // profitAmount / amountInvested × 100, 2 casas; null idem
  quantity?: number | null;          // cotas / ações
  unitValue?: number | null;         // valor da cota / ação (cotação atual)
  averagePrice?: number | null;      // (novo em BE-6) preço médio = amountInvested / quantity, 2 casas (AwayFromZero).
                                     //   Calculado, não gravado. null se amountInvested ou quantity ausente ou <= 0
                                     //   (amountInvested 0 → null, nunca 0,00)
  unitValueChangePercentage?: number | null; // (novo em BE-6) variação da cotação sobre o preço médio, ver regras abaixo
  monthlyReturn?: number | null;     // rentabilidade no mês (%), informada pela instituição
  yearToDateReturn?: number | null;  // rentabilidade no ano (%)
  last12MonthsReturn?: number | null;// rentabilidade em 12 meses (%)
  indexer?: InvestmentIndexer | null;
  indexerPercentage?: number | null; // % do indexador (110 = 110% do CDI)
  fixedRate?: number | null;         // taxa prefixada % a.a. (pré puro, ou a parte fixa de "IPCA + 6,12%")
  purchaseDate?: string | null;      // date
  maturityDate?: string | null;      // date
  currencyCode: string;              // ex.: "BRL"
  updatedAt: string;                 // date-time da última atualização pela sincronização
}
```

Campos de rentabilidade/taxa `null` = **não informado** pela instituição (mostrar "—", nunca 0).

**Preço médio e variação da cotação (novo em BE-6)** — calculados pela API a cada leitura, para qualquer `type`:

| Situação | `averagePrice` | `unitValueChangePercentage` |
|---|---|---|
| `amountInvested > 0`, `quantity > 0`, `unitValue > 0` | `round(amountInvested / quantity, 2)` | `round((unitValue / (amountInvested / quantity) − 1) × 100, 2)` — usa o preço médio **sem arredondar**; só o resultado é arredondado |
| `quantity` ausente ou `<= 0` (zero ou negativa) | `null` | `null` |
| `amountInvested` ausente ou `<= 0` | `null` (não `0`) | `null` |
| preço médio calculável, mas `unitValue` ausente ou `<= 0` | calculado | `null` |

Arredondamento: 2 casas, `MidpointRounding.AwayFromZero` (10,005 → 10,01). Ex. (Fake, Banco Horizonte): PETR4
`quantity 200`, `amountInvested 6900`, `unitValue 38.45` → `averagePrice 34.5`, `unitValueChangePercentage 11.45`.

### `GET /api/investments/{investmentId}/transactions?from=&to=` [auth]

Movimentações importadas de um investimento. `from`/`to` opcionais (`date`); sem eles, todas as gravadas. A sincronização
importa só a janela recente (90 dias na 1ª vez), então movimentações antigas podem não existir.

**Response 200** `InvestmentTransactionResponseList`
```ts
{
  investmentTransactionResponses: InvestmentTransactionResponse[];  // ordenado por date desc, depois investmentTransactionId desc
}
```

`InvestmentTransactionResponse`
```ts
{
  investmentTransactionId: number;   // int32
  investmentId: number;              // int32
  type: InvestmentTransactionType;
  description: string;
  amount: number;                    // sempre positivo
  quantity?: number | null;
  unitValue?: number | null;
  date: string;                      // date
}
```

**Response 400** `{ message: "A data inicial não pode ser posterior à data final." }` quando `from > to`; datas inválidas →
400 ProblemDetails.
**Response 404** `{ message: "Investimento não encontrado." }`: não existe ou não é do usuário.

---

## Enums

> **Correção 2026-08-03**: trafegam como **número (int)** no JSON, não como string — a versão anterior deste documento estava incorreta e causou uma rejeição 400 real da API (`type: "Entrada"` não é aceito, só `type: 0`). Confirmado via `/swagger/v1/swagger.json` (schemas só trazem os inteiros, sem nomes) e por chamadas reais ao endpoint. O mapeamento nome↔número abaixo segue a ordem de declaração do documento original, que corresponde à ordem padrão de enum do C# (primeiro membro = 0); `UserType.Pf = 0` foi confirmado batendo com o retorno real de `POST /api/auth/login` para um usuário pessoa física de teste.

```ts
enum TransactionType {
  Entrada = 0,
  Saida = 1,
}

enum PaymentMethod {
  Pix = 0,
  Dinheiro = 1,
  CartaoCredito = 2,
  CartaoDebito = 3,
  Boleto = 4,
  Transferencia = 5,
  Outro = 6,
}

enum CardBrand {
  Visa = 0,
  Mastercard = 1,
  Elo = 2,
  Amex = 3,
  Outro = 4,
}

enum UserType {
  Pf = 0,
  Pj = 1,
  Staff = 2,
  Admin = 3,
}

// (novo em ARQ-1)
enum TransactionSource {
  Manual = 0,
  OpenFinance = 1,
}

// (novo em ARQ-1)
enum BankAccountType {
  Corrente = 0,
  Poupanca = 1,
  CartaoCredito = 2,
  Outro = 3,
}

// (novo em ARQ-1)
enum BankConnectionStatus {
  Pendente = 0,        // criada, ainda sem sincronização concluída
  Atualizando = 1,     // provedor ainda coletando dados
  Ativa = 2,           // última sincronização ok
  AcaoNecessaria = 3,  // usuário precisa reautenticar/consentir de novo (usar connect-token com bankConnectionId)
  Erro = 4,            // falha na última sincronização (ver statusMessage)
}

// (novo em ARQ-1)
enum OpenFinanceProviderType {
  None = 0,
  Fake = 1,
  Pluggy = 2,
}

// (novo em ARQ-2; ajustado em BE-4: Fii é tipo próprio, os seguintes foram renumerados)
enum InvestmentType {
  RendaFixa = 0,       // CDB, LCI, LCA, LC, LF, CRI, CRA, debêntures, Tesouro Direto
  Fundo = 1,           // fundos de investimento (sem FII)
  Fii = 2,             // fundos imobiliários (ajustado em BE-4)
  Acao = 3,            // ações, BDRs
  Etf = 4,
  Coe = 5,
  Previdencia = 6,     // PGBL / VGBL
  Outro = 7,
}

// (novo em 2026-12-29)
enum CardInvoiceStatus {
  Aberta = 0,
  Fechada = 1,
  Futura = 2,
}

// (novo em ARQ-2)
enum InvestmentStatus {
  Ativo = 0,
  Encerrado = 1,       // resgate total, vencido ou não veio mais do provedor
}

// (novo em ARQ-2)
enum InvestmentIndexer {
  PreFixado = 0,
  Cdi = 1,
  Selic = 2,
  Ipca = 3,
  Igpm = 4,
  Outro = 5,
}

// (novo em ARQ-2)
enum InvestmentTransactionType {
  Aplicacao = 0,
  Resgate = 1,         // inclui amortização
  Rendimento = 2,      // juros, cupom, dividendos, JCP
  Imposto = 3,         // IR, IOF, come-cotas
  Outro = 4,
}
```

> **Ordem dos membros é contrato**: no C# os enums novos devem ser declarados exatamente nesta ordem (o número é o índice).
> No banco eles são gravados como texto (`.HasConversion<string>()`), então reordenar no C# quebraria o JSON, não o banco.

Todo campo `*Id` (`userId`, `categoryId`, `transactionId`, `creditCardId`, `creditCardInstallmentId` e, **novos em ARQ-1**,
`bankConnectionId`, `bankAccountId`, `categoryRuleId`) também trafega como **número** (`int32`, exceto `userId` que é `int64`),
não como string — mesma correção, mesma causa raiz (o contrato original assumiu tipos que a API real não usa).
**Exceção (novo em ARQ-1)**: `itemId` (id externo do provedor) é `string`.
**(novo em ARQ-2)** `investmentId` e `investmentTransactionId` também são `int32`.

---

## Modelos TypeScript equivalentes

Os tipos acima devem ser espelhados em `src/app/core/models/` (um arquivo por domínio: `auth.model.ts`, `user.model.ts`, `category.model.ts`, `transaction.model.ts`, `credit-card.model.ts`, `enums.model.ts`; **novos em ARQ-1**: `report.model.ts`, `open-finance.model.ts`, `bank-account.model.ts`). Specs do PO referenciam este documento pelos nomes de DTO acima; o Dev implementa os `interface`/`type` exatamente com esses nomes e campos — sem adicionar, renomear ou remover campos sem atualizar este contrato primeiro.

**(novo em ARQ-2)**: `investment.model.ts` (novo: `InvestmentResponse`, `InvestmentResponseList`, `InvestmentTransactionResponse`, `InvestmentTransactionResponseList`, filtro `InvestmentFilter { type?, bankConnectionId?, includeClosed? }`); `report.model.ts` ganha `NetWorthResponse` e `InvestmentAllocationResponse`; `open-finance.model.ts` ganha os campos novos de `SyncResultResponse` e `BankConnectionResponse`; `enums.model.ts` ganha os quatro enums de investimento.

Filtro de transações (novo em ARQ-1) — tipo auxiliar só do frontend, para montar os query params de `GET /api/transaction`:
```ts
interface TransactionFilter {
  from?: string;          // date
  to?: string;            // date
  type?: TransactionType;
  categoryId?: number;
  source?: TransactionSource;
  bankAccountId?: number;
}
```
