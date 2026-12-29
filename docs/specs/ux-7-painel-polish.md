# UX-7 — Painel: hierarquia do saldo, data em pt-BR, mini-cards de resumo e transações recentes com sinal

## História de usuário
Como usuário do MoneyMonkey que abre o Painel logo após o login, quero ver meu saldo como o número principal da tela, um resumo do mês (entradas, saídas e faturas dos cartões) e as transações recentes com sinal e cor por tipo, para entender em poucos segundos como está minha situação financeira, sem ter que interpretar cards do mesmo tamanho e valores sem sinal.

## Origem do ticket
Revisão visual de 2026-12-28 (UI rodando contra a API real, desktop ~1568px), comparando o Painel entregue no MVP-7 com `docs/design/mockup.pdf`. Achados cobertos aqui: #1 (data com todas as palavras capitalizadas), #2 (saldo sem destaque), #3 (transações recentes sem sinal/cor/marcador/divisórias), #4 (espaçamentos e alturas desiguais), #5 (card de cartões pouco útil). Ticket executado **em paralelo** com UX-8 e UX-9 no mesmo working tree: ver "Arquivos permitidos".

## Arquivos permitidos
Somente estes arquivos podem ser criados/alterados por este ticket:

- `src/app/features/dashboard/dashboard.component.ts`
- `src/app/features/dashboard/dashboard.component.html`
- `src/app/features/dashboard/dashboard.component.scss`
- `src/app/features/dashboard/dashboard.component.spec.ts`
- (opcional) novos arquivos dentro de `src/app/features/dashboard/**`

**Somente leitura** (podem ser importados/injetados, nunca alterados): `src/app/core/services/*.ts`, `src/app/core/models/*.ts`, `src/styles/_shared.scss` (mixins já existentes), `src/styles.scss` (tokens já existentes).

Proibido neste ticket: qualquer arquivo de `features/transactions`, `features/categories`, `features/credit-cards`, `features/login`, `shared/nav-bar`, `src/index.html`, `src/styles.scss`, `src/styles/_shared.scss`, `app.routes.ts`, `app.config.ts`, services e models. Tokens/mixins novos que o UX-9 venha a criar em `_shared.scss`/`styles.scss` nesta mesma rodada **não podem ser consumidos aqui** (os tickets rodam em paralelo); cores novas são declaradas localmente no SCSS do dashboard com os valores literais definidos nesta spec.

## Endpoints/DTOs envolvidos
Referência: `docs/api-contract.md`. Nenhum endpoint, DTO ou método de service novo.

- **`GET /api/transaction`** `[auth]` (`TransactionService.getAll()`) → `TransactionResponseList { transactionResponses: TransactionResponse[] }`. Campos: `transactionId`, `transactionName`, `value`, `type` (`TransactionType`), `categoryId?`, `transactionDate?`.
- **`GET /api/creditcard`** `[auth]` (`CreditCardService.getAll()`) → `CreditCardResponseList { creditCardResponses: CreditCardResponse[] }`. Campos: `creditCardId`, `creditLimit?`.
- **`GET /api/creditcard/{creditCardId}/fatura?month=&year=`** `[auth]` (`CreditCardService.getInvoice(creditCardId, month, year)`, método já existente) → `CreditCardInvoiceResponse`. Campo usado: `totalValue`. **Uso novo no Painel** (o MVP-7 não chamava este endpoint).
- **`GET /api/category`** `[auth]` (`CategoryService.getAll()`) → mesmo mapa `categoryId → name` já existente no Painel.
- **`TransactionType`** trafega como **número** (correção de 2026-08-03 em `docs/api-contract.md`): `Entrada = 0`, `Saida = 1`. Comparar sempre com `TransactionType.Entrada`/`TransactionType.Saida`, nunca com string.

## Abordagem técnica (decisões do PO)

### 1. Data em pt-BR com capitalização correta
Causa do achado #1: `.dashboard-greeting__date` tem `text-transform: capitalize`, que capitaliza toda palavra ("De"). Decisão: remover qualquer `text-transform` da data e exibir a string produzida por `Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })` **sem alteração de caixa**, ou seja, em minúsculas: `segunda-feira, 28 de dezembro de 2026`. Ela aparece na mesma linha da saudação, depois de um travessão, como no mock ("Olá, Ana — terça, 3 de agosto"): `Olá, Ana — segunda-feira, 28 de dezembro de 2026`. O ano é mantido (o critério 7 do MVP-7 exige "data completa").

### 2. Hierarquia: bloco herói no topo
O topo do Painel deixa de ser um card branco com a saudação e passa a ser um **bloco herói sem card** (sobre o fundo `--mm-color-bg`), ocupando a largura total, contendo nesta ordem:
1. linha de saudação + data (texto secundário, `--mm-color-text-muted`);
2. **saldo total** como número herói: `font-size` ≥ `2.75rem` em desktop (≥ 960px) e ≥ `2.25rem` abaixo disso, `font-weight: 700`;
3. legenda curta abaixo do saldo: `entradas − saídas de todas as transações` (o saldo continua sendo calculado sobre todas as transações, regra do MVP-7 inalterada);
4. linha de **3 mini-cards de resumo** (ver item 3).

O card separado "Saldo total" deixa de existir.

### 3. Mini-cards de resumo (substituem o card "Cartões · limite total")
Três mini-cards lado a lado (`.dashboard-summary` com 3 filhos `.dashboard-summary__card`), na ordem:

| Mini-card | Rótulo exato | Valor | Informação secundária |
|---|---|---|---|
| Entradas do mês | `Entradas do mês` | soma de `value` das transações `Entrada` do mês corrente | nenhuma |
| Saídas do mês | `Saídas do mês` | soma de `value` das transações `Saida` do mês corrente | nenhuma |
| Cartões | `Cartões · faturas do mês` | soma de `CreditCardInvoiceResponse.totalValue` das faturas do mês corrente de todos os cartões | `{n} cartão`/`{n} cartões` + ` · limite R$ X` (soma de `creditLimit`, mesma regra do MVP-7) |

**Mês corrente** = mês/ano do relógio do navegador (`new Date()`). Uma transação pertence ao mês corrente quando os 7 primeiros caracteres de `transactionDate` (`YYYY-MM`) são iguais ao ano-mês corrente. **Não** usar `new Date(transactionDate)` para isso: uma string date-only é interpretada como UTC e, em fuso UTC−3, `2026-12-01` vira 30/11 (erro de fronteira de mês). Transações sem `transactionDate` não entram nos mini-cards mensais, mas continuam no saldo total.

**Faturas do mês:** após `GET /api/creditcard` responder, o componente chama `CreditCardService.getInvoice(creditCardId, mesCorrente, anoCorrente)` uma vez por cartão, passando `month`/`year` **explícitos** (mês 1–12) para que o resultado seja determinístico e coerente com os mini-cards de transações. As chamadas são combinadas (ex. `forkJoin`) e o valor só é exibido quando todas terminarem. O mini-card inteiro é um link (`routerLink="/credit-cards"`).

**Cores dos valores:** Entradas usa `#4b6b30` (mesmo verde já usado em Transações), Saídas usa `var(--mm-color-primary-dark)`, faturas usa `var(--mm-color-primary-dark)` (como no mock). Os valores **não** levam prefixo de sinal; o rótulo já diz o tipo.

### 4. Grid alinhado
- Desktop (≥ 960px): container com `max-width: 1180px` (inalterado); seções empilhadas em uma coluna com **um único gap vertical** de `1.5rem` entre herói, mini-cards e Transações recentes. O grid de 2 colunas atual (que deixava cards de alturas diferentes lado a lado) é removido.
- `.dashboard-summary`: `display: grid` com `gap: 1rem`; em ≥ 960px `grid-template-columns: repeat(3, minmax(0, 1fr))` e `align-items: stretch` (os três mini-cards da linha com a mesma altura); abaixo de 960px uma coluna.
- Padding interno dos mini-cards uniforme (ex. `1rem 1.25rem`), menor que o dos cards grandes.

### 5. Transações recentes: sinal, cor, marcador e divisórias
Cada `.dashboard-recent__item` passa a ter:
- um marcador circular `.dashboard-recent__marker` (`aria-hidden="true"`, 2.25rem, `border-radius: 50%`) com modificador `--entrada` (fundo `#dcebc8`) ou `--saida` (fundo `#f6e1da`);
- linha principal: `transactionName`;
- linha secundária: `{nome da categoria} · {dd/MM}`; sem categoria, só `{dd/MM}` (todas as recentes têm data, MVP-7 crit. 19), via `| date:'dd/MM'`;
- valor com prefixo `+ ` para `Entrada` e `− ` (U+2212, mesmo caractere de `transactionSign()` em Transações) para `Saida`, seguido de `| currency:'BRL'` → ex. `+ R$ 6.200,00`, `− R$ 187,40`;
- cor do valor: `#4b6b30` para Entrada (hoje é `--mm-color-text`, corrigir) e `var(--mm-color-primary-dark)` para Saída;
- divisória `border-bottom: 1px solid var(--mm-color-border)` em todos os itens exceto o último, com `padding` vertical ≈ `0.75rem` (substitui o `gap` da lista).

A lógica de sinal é duplicada localmente no dashboard (padrão já aceito no projeto de não compartilhar helpers TS entre features); não importar `TransactionsComponent`.

### 6. Mascote
O placeholder circular atual pode permanecer no herói ou ser removido; não há critério de aceite para ele aqui. O painel de ilustração grande do mock fica fora de escopo (ver "Fora de escopo").

## Critérios de aceite (Given/When/Then)
Todos testáveis em Jasmine/Karma. Para datas, usar `jasmine.clock().install(); jasmine.clock().mockDate(new Date(2026, 11, 28))` (segunda-feira, 28/12/2026). Critérios que dependem de viewport ≥ 960px (marcados **[inspeção]**) são verificados pelo QA por inspeção do SCSS e visualmente em ~1568px, já que o ChromeHeadless do Karma roda em 800px de largura por padrão.

### Data e saudação
1. **Data em minúsculas, sem capitalização por palavra**
   Given a data do navegador é 28/12/2026
   When o Painel é renderizado
   Then o elemento da data contém exatamente `segunda-feira, 28 de dezembro de 2026`
   And `getComputedStyle(elementoDaData).textTransform` é `none`.
2. **Saudação e data na mesma linha**
   Given `AuthService.getFirstName()` retorna `'Ana'`
   When o Painel é renderizado
   Then um único elemento de linha do herói contém o texto `Olá, Ana`, seguido de `—` e da data do critério 1 (ex. `Olá, Ana — segunda-feira, 28 de dezembro de 2026`).
3. **Fallback sem nome continua funcionando**
   Given `AuthService.getFirstName()` retorna `null`
   When o Painel é renderizado
   Then a linha exibe uma saudação genérica sem nome, seguida da data, sem erro (regressão do MVP-7 crit. 6).

### Saldo herói
4. **Saldo é o número de maior destaque**
   Given `GET /api/transaction` retorna `[{ value: 500, type: TransactionType.Entrada }, { value: 120, type: TransactionType.Saida }]`
   When o Painel é renderizado
   Then o elemento do saldo exibe `R$ 380,00`, está dentro do bloco herói (não dentro de um `.card`) e tem `font-weight` 700
   And o `font-size` computado do saldo é maior que o de qualquer valor dos mini-cards.
5. **Legenda do saldo**
   Given o saldo carregou
   When o herói é renderizado
   Then abaixo do saldo existe o texto `entradas − saídas de todas as transações`.
6. **Loading e erro do saldo (regressão MVP-7 crit. 10/11)**
   Given `GET /api/transaction` ainda não respondeu / falhou
   When o herói é renderizado
   Then o lugar do saldo mostra `.loading-state` / a mensagem de erro (`role="alert"`), e os mini-cards de Entradas/Saídas mostram o mesmo estado; o mini-card de Cartões não é afetado.

### Mini-cards
7. **Três mini-cards na ordem definida**
   Given todas as chamadas responderam com sucesso
   When o Painel é renderizado
   Then `.dashboard-summary` tem exatamente 3 `.dashboard-summary__card`, com rótulos `Entradas do mês`, `Saídas do mês` e `Cartões · faturas do mês`, nesta ordem
   And não existe mais nenhum elemento com o texto `Cartões · limite total`.
8. **Entradas e saídas do mês por `YYYY-MM`**
   Given a data do navegador é 28/12/2026 e `GET /api/transaction` retorna: Entrada 1000 em `2026-12-01`, Entrada 200 em `2026-11-30`, Saida 300 em `2026-12-15`, Saida 50 sem `transactionDate`, Entrada 70 em `2025-12-10`
   When os mini-cards são calculados
   Then `Entradas do mês` exibe `R$ 1.000,00` e `Saídas do mês` exibe `R$ 300,00`
   And o saldo total continua `R$ 920,00` (1000 + 200 + 70 − 300 − 50).
9. **Fronteira de mês não depende de fuso**
   Given uma transação Entrada com `transactionDate: '2026-12-01'` e a data do navegador em 28/12/2026
   When o mini-card `Entradas do mês` é calculado
   Then ela é contada no mês de dezembro (teste deve passar independentemente do fuso da máquina; implementação compara a substring `YYYY-MM`, não `new Date(transactionDate)`).
10. **Mês sem movimentação**
    Given nenhuma transação tem `transactionDate` no mês corrente
    When os mini-cards são renderizados
    Then `Entradas do mês` e `Saídas do mês` exibem `R$ 0,00`, sem erro.
11. **Faturas do mês: uma chamada por cartão com mês/ano explícitos**
    Given a data do navegador é 28/12/2026 e `GET /api/creditcard` retorna os cartões `creditCardId` 1 e 2
    When o Painel carrega
    Then `CreditCardService.getInvoice` é chamado exatamente 2 vezes: `(1, 12, 2026)` e `(2, 12, 2026)`.
12. **Soma das faturas como valor principal**
    Given as faturas retornam `totalValue` 1240.75 (cartão 1) e 450 (cartão 2), e os cartões têm `creditLimit` 8000 e 3000
    When o mini-card de Cartões é renderizado
    Then o valor principal é `R$ 1.690,75`
    And a informação secundária contém `2 cartões` e `R$ 11.000,00`.
13. **Singular e cartão sem limite**
    Given há 1 cartão, sem `creditLimit`, com fatura `totalValue` 0
    When o mini-card de Cartões é renderizado
    Then o valor principal é `R$ 0,00` e a secundária contém `1 cartão` e `R$ 0,00` de limite.
14. **Nenhum cartão cadastrado**
    Given `GET /api/creditcard` retorna `creditCardResponses: []`
    When o mini-card de Cartões é renderizado
    Then `getInvoice` não é chamado, o valor principal é `R$ 0,00` e a secundária contém `0 cartões`.
15. **Loading das faturas**
    Given `GET /api/creditcard` respondeu mas ao menos uma chamada de fatura ainda não respondeu
    When o mini-card de Cartões é renderizado
    Then ele exibe `.loading-state` no lugar do valor principal (sem mostrar soma parcial).
16. **Erro em `GET /api/creditcard` ou em qualquer fatura**
    Given `GET /api/creditcard` falha, ou uma das chamadas de fatura falha
    When o mini-card de Cartões é renderizado
    Then ele exibe uma mensagem de erro (`role="alert"`) no lugar do valor principal, sem soma parcial, e o saldo, os outros mini-cards e as Transações recentes continuam funcionando.
17. **Mini-card de Cartões leva à tela de cartões**
    Given o mini-card de Cartões é renderizado (qualquer estado)
    When o usuário clica nele
    Then a navegação vai para `/credit-cards` (`routerLink="/credit-cards"` no elemento do mini-card).
18. **Grid alinhado** **[inspeção]**
    Given viewport ≥ 960px
    When o Painel é renderizado
    Then `.dashboard-summary` usa `display: grid`, `grid-template-columns: repeat(3, minmax(0, 1fr))`, `align-items: stretch`, e os três mini-cards têm a mesma altura renderizada
    And herói, mini-cards e Transações recentes estão empilhados em uma coluna com o mesmo gap vertical (`1.5rem`) entre si, sem o grid de 2 colunas anterior.

### Transações recentes
19. **Sinal e cor por tipo**
    Given as recentes incluem uma Entrada de 6200 e uma Saida de 187.40
    When a lista é renderizada
    Then os valores exibidos são `+ R$ 6.200,00` e `− R$ 187,40` (U+2212)
    And o valor da Entrada tem a classe `dashboard-recent__value--positive` com cor computada `rgb(75, 107, 48)` e o da Saída tem `dashboard-recent__value--negative`.
20. **Marcador circular por tipo**
    Given as mesmas transações do critério 19
    When a lista é renderizada
    Then cada item tem um `.dashboard-recent__marker` com `aria-hidden="true"`, com modificador `--entrada` (fundo computado `rgb(220, 235, 200)`) ou `--saida` (fundo computado `rgb(246, 225, 218)`) conforme `type`.
21. **Linha secundária com categoria e data `dd/MM`**
    Given uma recente com `categoryId` mapeado para `Alimentação` e `transactionDate: '2026-12-03'`, e outra sem `categoryId` com `transactionDate: '2026-12-02'`
    When a lista é renderizada
    Then a primeira exibe `Alimentação · 03/12` e a segunda exibe só `02/12` (sem `·` sobrando).
22. **Divisórias entre itens**
    Given há 3 transações recentes
    When a lista é renderizada
    Then os 2 primeiros `.dashboard-recent__item` têm `border-bottom-style` computado `solid` e o último tem `none`.
23. **Regressões do MVP-7 preservadas**
    Given os cenários dos critérios 18–26 do MVP-7 (5 mais recentes por data decrescente, exclusão sem data, fallback `Categoria não encontrada`, link `ver todas` para `/transactions`, estados de loading/erro/vazio)
    When a suíte roda
    Then todos continuam passando (testes do MVP-7 atualizados apenas onde este ticket muda o texto/estrutura de forma deliberada: card de Cartões, card de saldo e formato da data).

## Casos de borda
- `transactionDate` pode vir como `YYYY-MM-DD` ou `YYYY-MM-DDTHH:mm:ss`; a comparação por `substring(0, 7)` atende os dois.
- Janeiro: com a data do navegador em 05/01/2027, o mês corrente é `2027-01` e as faturas são pedidas com `(id, 1, 2027)` (mês 1–12, não 0–11).
- Muitos cartões: uma chamada de fatura por cartão (N+1). Aceitável no uso pessoal; não há endpoint agregado no contrato.
- Um cartão de outro usuário não aparece em `GET /api/creditcard`; erro 400 de fatura é tratado pelo critério 16.
- O mini-card de Cartões depende só de `GET /api/creditcard` + faturas; Entradas/Saídas dependem só de `GET /api/transaction`. Falhas são independentes.
- Saldo negativo: o `CurrencyPipe` formata como `-R$ 50,00` (regra MVP-7, inalterada); o herói não muda de cor por sinal neste ticket.
- Sem redirecionamento automático em 401 (mesma decisão de todos os tickets anteriores).

## Fora de escopo
- **Variação percentual do saldo** (`▲ 4,2% este mês` do mock): continua fora pelo mesmo motivo do MVP-7 (sem definição de período no contrato).
- **Conta Corrente / Poupança / Orçamentos / Metas / Contas recorrentes:** sem endpoint em `docs/api-contract.md`. Os mini-cards Entradas/Saídas do mês ocupam o lugar visual de Conta Corrente/Poupança do mock sem fingir ser contas.
- **Painel de ilustração/mascote grande** à direita do herói: depende de asset que não existe; pode virar ticket futuro.
- **Faturas de meses diferentes do corrente**, seletor de período e saldo filtrado por mês.
- **"Uso do limite" no Painel** (fatura ÷ limite): limite comprometido inclui parcelas futuras, que o contrato não expõe de forma agregada; mostrar fatura ÷ limite seria enganoso.
- **CTA "+ Nova transação" e avatar do usuário na NavBar:** são do UX-9.
- Extrair `transactionSign`/cores para helpers ou tokens compartilhados: fica para um ticket de consolidação depois que UX-7/8/9 estiverem `Done`.

## Dependências externas / bloqueios conhecidos
- MVP-7 (`Done`): este ticket altera a tela entregue lá; os critérios 13–17 do MVP-7 (card "Cartões · limite total") são **substituídos** pelos critérios 7 e 11–17 desta spec.
- API local em `https://localhost:7002` com CORS habilitado (ver `docs/board.md`).
- Paralelismo: UX-8 e UX-9 alteram outros arquivos no mesmo working tree. A suíte completa pode ficar vermelha temporariamente por causa de outro ticket em andamento; o dev deste ticket valida seus próprios specs (`dashboard.component.spec.ts`) e o QA roda a suíte completa ao final.

## Referência visual
`docs/design/mockup.pdf`, página 1 (e `docs/design/mock-completo.pdf`, página 2, mesma tela): na faixa superior, à esquerda, a linha "Olá, Ana — terça, 3 de agosto" em texto secundário pequeno; abaixo, o saldo `R$ 15.529,43` em fonte muito grande e negrito; abaixo, a legenda "entradas – saídas do período"; abaixo, 3 mini-cards brancos de mesma altura em linha (rótulo pequeno em cima, valor em negrito embaixo; o de cartões com valor em vinho). Na parte de baixo, o card "Transações recentes" em largura total: título à esquerda, link "ver todas" à direita, linhas com círculo claro (rosa para saída, verde para entrada), nome em cima, "Categoria · dd/MM" em cinza embaixo, valor com sinal à direita ("− R$ 187,40" escuro, "+ R$ 6.200,00" verde) e divisória fina entre linhas. Orçamentos, Metas, Contas recorrentes, o badge de variação e o painel de ilustração do mock não têm dados no contrato e não entram.
