# BE-6 / FE-7 — Preço médio e cotação dos ativos de renda variável

Pedido do usuário (2026-12-29): "seria bom ter o valor médio que pagou pelas ações, etfs, fiis, etc".

> Spec revisada e assumida pelo PO em 2026-12-29 (rascunho do orquestrador). A seção "Regra" e os critérios 1–5 do
> BE-6 **não mudaram** (o backend já está implementando com base neles). A parte FE-7 foi detalhada a partir do código
> atual de `features/investments`, `shared/investment-labels.ts`, `core/models/investment.model.ts`, da spec FE-6 e do
> `docs/api-contract.md` (§Investments). Lembrete: `InvestmentType` trafega como **número** (`Fii = 2`, `Acao = 3`,
> `Etf = 4`), como já é no FE-6, apesar do texto geral do `CLAUDE.md`.

## História de usuário

Como pessoa que investe em ações, ETFs e FIIs, quero ver na lista de posições quantas cotas/ações tenho, quanto paguei
em média por cada uma e a cotação atual com a variação, para saber se cada ativo está acima ou abaixo do que paguei sem
precisar fazer a conta.

## Regra

- **Preço médio** = `amountInvested / quantity`, quando os dois existem e `quantity > 0`; senão `null`.
  Arredondamento: 2 casas na resposta da API (`MidpointRounding.AwayFromZero`), cálculo em `decimal`.
- **Variação da cotação** = `(unitValue / averagePrice − 1) × 100`, 2 casas, quando `unitValue` e `averagePrice` existem
  e `averagePrice > 0`; senão `null`.
- **Ajuste do orquestrador (bordas, decidido após a revisão do PO):** a variação usa o preço médio **não arredondado** e
  só o resultado é arredondado; `quantity <= 0` → preço médio e variação `null`; `amountInvested <= 0` → preço médio
  `null` (nunca "0,00") e variação `null`; `unitValue` nulo ou `<= 0` → só a variação `null`.
- Tipos de **renda variável** (onde o bloco aparece em destaque na linha): `Acao` (3), `Etf` (4), `Fii` (2).
  Para os demais tipos os campos continuam vindo da API se calculáveis, mas a UI só mostra no "Detalhes".
- Pluggy: `amountInvested` de ações pode não ser o custo de aquisição (pode vir ausente ou ser o valor bruto atual).
  Marcar `TODO(validar-pluggy)` e registrar no checklist do `03-como-conectar-pluggy.md` (item novo: "preço médio —
  confirmar se `amountOriginal` é o custo de aquisição de ações/FIIs/ETFs; se não for, calcular a partir das
  movimentações de compra").

Valores esperados no Fake (Banco Horizonte):

| Ativo | Qtde | Aplicado | Preço médio | Cotação | Variação |
|---|---|---|---|---|---|
| PETR4 | 200 | 6.900,00 | 34,50 | 38,45 | +11,45% |
| BOVA11 | 50 | 6.000,00 | 120,00 | 128,30 | +6,92% |
| HGLG11 | 30 | 4.650,00 | 155,00 | 163,00 | +5,16% |

## BE-6 (API) — critérios

1. `InvestmentResponse` ganha `averagePrice: decimal?` e `unitValueChangePercentage: decimal?`, calculados no
   `InvestmentService` (não persistidos, sem migration).
2. `null` quando falta `quantity`, `amountInvested`, `unitValue` (só para a variação) ou quando o divisor é 0.
3. Isolamento e filtros existentes inalterados; suíte inteira verde.
4. Testes unitários cobrindo os três ativos do Fake, divisor zero, campos nulos e arredondamento.
5. Contrato (`docs/api-contract.md`, §Investments) atualizado com os dois campos, marcado "novo em BE-6".

## FE-7 (UI)

### Pré-requisito (bloqueante para o Dev começar)
O critério 5 do BE-6 precisa estar feito: `docs/api-contract.md` §Investments com `averagePrice` e
`unitValueChangePercentage` em `InvestmentResponse`. Pelo `CLAUDE.md`, o model só muda depois do contrato.

### Decisões de PO (FE-7)
- **D1. Onde aparece o bloco.** Só nos tipos `Fii` (2), `Acao` (3) e `Etf` (4), na própria linha, como 3 pares a mais do
  `<dl class="investment__values">` já existente, **depois** de "Rentabilidade" e **antes** de "Indexador"/"Vencimento".
  A primeira fileira da grade (Saldo, Aplicado, Lucro, Rentabilidade) não muda.
- **D2. Detalhe sem repetição.** Para esses 3 tipos, o "Detalhes" deixa de mostrar "Quantidade" e "Valor da cota" (agora
  estão na linha) e não mostra "Preço médio". Para os demais tipos, o detalhe continua como no FE-6 (critério 47, com
  "Valor da cota") e ganha "Preço médio" quando o campo vier preenchido. A variação **não** aparece para os demais tipos.
- **D3. A UI não calcula.** Preço médio e variação são exibidos como vêm da API (mesma linha do D5 do FE-6). Campo
  ausente (`undefined`, API anterior ao BE-6) é tratado como `null`.
- **D4. Formato da variação.** Igual ao percentual do lucro: entre parênteses, 2 casas, `+` nos positivos, U+2212 (`−`)
  nos negativos, sem sinal no zero. A cor reforça, mas o sinal está sempre no texto.
- **D5. Quantidade.** `Fii` usa a unidade "cota/cotas" (mesma regra de plural do critério 48 do FE-6: só exatamente `1`
  é singular). `Acao` e `Etf` mostram só o número. Formato `number: '1.0-6'` (frações de ação são possíveis).
- **D6. Explicação.** O rodapé da tela ganha a definição de preço médio e variação (vale como legenda para todos os
  usuários e para leitor de tela).

### Critérios de aceite
Mesmas convenções do FE-6: testes com `provideHttpClient()` + `provideHttpClientTesting()`, `provideRouter([])`,
`LOCALE_ID` `pt-BR`. **[inspeção]** = checagem do QA no navegador em 1280px e 375px, sem teste automatizado (exige BE-6
rodando com o provedor Fake). **[build]** = verificado na saída de `npm run build`. Os demais exigem teste Jasmine/Karma.
As fixtures novas usam os valores da tabela do Fake acima (o FII `HGLG11` entra como fixture nova, `type: 2`,
`subtype: "Fundo imobiliário (FII)"`, `balance: 4890`).

#### A. Model e rótulos
6. [build] `InvestmentResponse` (`core/models/investment.model.ts`) ganha, logo após `unitValue`,
   `averagePrice?: number | null` e `unitValueChangePercentage?: number | null` (comentário: "novo em BE-6; preço médio e
   variação da cotação em pontos percentuais, calculados pela API"). Nenhum outro campo muda. Build sem erro de tipo.
7. `shared/investment-labels.ts` exporta uma função (ex.: `hasQuoteBlock(type)`) que devolve `true` só para
   `InvestmentType.Fii`, `Acao` e `Etf`. Teste unitário cobrindo os 8 membros do enum (5 `false`, 3 `true`).
8. Formatação da quantidade (função pura em `investment-labels.ts`), teste unitário: `Fii` + `30` → `"30 cotas"`;
   `Fii` + `1` → `"1 cota"`; `Fii` + `0.5` → `"0,5 cotas"`; `Acao` + `200` → `"200"`; `Acao` + `1500` → `"1.500"`;
   `Etf` + `0.25` → `"0,25"`; qualquer tipo + `null`/`undefined` → `"—"`.
9. Formatação da variação (função pura, retorno `{ text, sign }` no mesmo formato de `ProfitView`), teste unitário:
   `11.45` → `"(+11,45%)"`, sign `positive`; `-3.2` → `"(−3,20%)"` com U+2212, sign `negative`; `0` → `"(0,00%)"`,
   sign `null`; `null`/`undefined` → `null` (nada é exibido).

#### B. Linha da posição (Ação, ETF, FII)
10. Given a lista do Fake, When a tela carrega, Then o `<li>` de **PETR4** (`type: 3`) tem os pares `"Quantidade"` =
    `"200"`, `"Preço médio"` = `"R$ 34,50"` e `"Cotação atual"` = `"R$ 38,45 (+11,45%)"`.
11. O `<li>` de **BOVA11** (`type: 4`) mostra `"50"`, `"R$ 120,00"` e `"R$ 128,30 (+6,92%)"`; o de **HGLG11**
    (`type: 2`) mostra `"30 cotas"`, `"R$ 155,00"` e `"R$ 163,00 (+5,16%)"`.
12. Ordem dos `<dt>` na linha de PETR4: `Saldo`, `Aplicado`, `Lucro aprox.`, `Rentabilidade`, `Quantidade`,
    `Preço médio`, `Cotação atual` (e depois `Indexador`/`Vencimento`, se existirem, como no FE-6).
13. Formatos: `"Preço médio"` usa `CurrencyPipe` com o `currencyCode` do item e 2 casas; `"Cotação atual"` usa o mesmo
    formato do "Valor da cota" do FE-6 (`currencyCode` do item, `'1.2-6'`, ex. `128.3` → `"R$ 128,30"`). Item com
    `currencyCode: "USD"`, `averagePrice: 34.5` → `"US$ 34,50"`.
14. A variação fica dentro do `<dd>` de "Cotação atual", num `<span class="investment__change">` com o texto do
    critério 9, visível (sem `aria-hidden`) e com `white-space: nowrap`. Classe `investment__change--positive` quando
    `> 0` (cor `--mm-color-income`, teste confere `getComputedStyle` = `rgb(75, 107, 48)`), `investment__change--negative`
    quando `< 0` (cor `--mm-color-primary`, `rgb(124, 34, 66)`) e nenhuma das duas no zero.
15. **Valores nulos** (um teste por linha):
    - `averagePrice: null` → "Preço médio" = `"—"` e "Cotação atual" sem o `<span class="investment__change">`
      (ex. `"R$ 38,45"`).
    - `unitValue: null` → "Cotação atual" = `"—"`, sem variação.
    - `quantity: null` → "Quantidade" = `"—"`.
    - Os três nulos → os 3 pares continuam existindo, todos com `"—"`.
    - Campos `averagePrice` e `unitValueChangePercentage` **ausentes** do objeto (API antes do BE-6) → mesmo resultado
      de `null`, sem erro no console.
    - `averagePrice` e `unitValue` preenchidos mas `unitValueChangePercentage: null` → sem variação (a UI não calcula).
16. **A UI não recalcula** (D3): Given PETR4 com `averagePrice: 34.5`, `unitValue: 38.45` e
    `unitValueChangePercentage: 99`, Then aparece `"(+99,00%)"`.
17. **Outros tipos sem bloco**: Given o `FUNDO` (`type: 1`) e a `PREV` (`type: 6`) com `quantity`, `unitValue`,
    `averagePrice` e `unitValueChangePercentage` preenchidos, Then as linhas deles **não** têm os pares "Quantidade",
    "Preço médio" nem "Cotação atual", nem `.investment__change`. O mesmo vale para `RendaFixa` (0), `Coe` (5) e
    `Outro` (7).
18. **Encerrado**: Given `includeClosed=true` e PETR4 com `status: 1`, Then o bloco aparece normalmente; a variação mantém
    a classe de sinal (a regra `dd` muted do encerrado não apaga a cor da variação, igual ao lucro no FE-6).

#### C. Detalhe
19. Given o detalhe de PETR4 aberto, Then a região `#investment-detail-21` **não** tem os pares "Quantidade",
    "Valor da cota", "Cotação atual" nem "Preço médio" (D2); "Código" = `"PETR4"` continua.
20. Given o detalhe da PREV aberto com `averagePrice: 1.31`, Then aparecem "Quantidade" `15.210,334`,
    "Valor da cota" `R$ 1,4714` (inalterados) e "Preço médio" = `"R$ 1,31"` logo após "Valor da cota", sem variação.
    Com `averagePrice: null` o par "Preço médio" não existe.

#### D. Rodapé
21. O rodapé (`.investments-footer`) passa a ser exatamente: `"Valores informados pelo seu banco via Open Finance.
    Rentabilidade calculada pela instituição; lucro aproximado = saldo − valor aplicado; preço médio = valor aplicado ÷
    quantidade, e a variação compara a cotação atual com o preço médio."` (U+2212 e U+00F7), em texto secundário.

#### E. Layout, acessibilidade e regressão
22. Com o host em `style.width = '1180px'` e a lista do Fake: na linha do CDB continua valendo o teste QA-03 do FE-6; na
    linha de PETR4, os `<dd>` de "Saldo", "Aplicado", "Lucro aprox." e "Rentabilidade" têm o mesmo `top`, os de
    "Quantidade", "Preço médio" e "Cotação atual" têm o mesmo `top` entre si e abaixo da primeira fileira, e o `<dd>` de
    "Cotação atual" tem altura menor que 1,5 linha (`"R$ 38,45 (+11,45%)"` sem quebrar).
23. Com o host em `style.width = '343px'` (conteúdo em 375px) e a lista do Fake com PETR4, BOVA11 e HGLG11 preenchidos
    e o detalhe de PETR4 aberto, `host.scrollWidth <= host.clientWidth + 1`.
24. [inspeção] Em 1280px a linha de PETR4 mostra a fileira Saldo/Aplicado/Lucro/Rentabilidade e, abaixo, Quantidade/
    Preço médio/Cotação atual lado a lado. Em 375px a grade fica em 2 colunas, sem rolagem horizontal; `"R$ 38,45"` e
    `"(+11,45%)"` podem ficar em linhas diferentes, mas nenhum dos dois é partido no meio.
25. [inspeção] Contraste ≥ 4,5:1 (DevTools) da variação positiva e negativa sobre `--mm-color-surface` e sobre o fundo da
    linha encerrada (`--mm-color-input-bg`).
26. Leitor de tela: o texto da variação é lido junto do valor ("Cotação atual, R$ 38,45 (+11,45%)"); não há informação
    só em cor nem só em `title`/tooltip (verificável no teste: o `textContent` do `<dd>` contém o sinal).
27. `npx ng test --watch=false --browsers=ChromeHeadless` com 0 falhas; nenhum teste removido. O único teste existente
    que muda é `investments.component.spec.ts` › `"criterio 52: rodape com texto secundario"` (texto novo do critério
    21). Os testes que fixam o "Valor da cota" (`"criterio 47"`, usa a PREV) e a grade (`"QA-03"`, usa o CDB) **não**
    mudam, porque esses tipos não têm o bloco. Qualquer outro teste alterado é listado no relatório do dev com o motivo.
28. [build] `npm run build` sem erro. O CSS do componente continua abaixo do erro de `anyComponentStyle` (8 kB; o
    aviso de 4 kB já existe e é aceito). Registrar o "Initial total" no relatório (referência: 525,7 kB no FE-6); budgets
    não são alterados.

### Casos de borda
- **`amountInvested: 0`** com `quantity > 0`: pelo ajuste da Regra a API devolve `averagePrice: null` → "Preço médio" =
  `"—"`, sem variação.
- **Pluggy com `amountInvested` = valor atual**: preço médio ≈ cotação e variação ≈ 0%; a UI não tem como detectar
  (risco registrado no `TODO(validar-pluggy)` do BE-6).
- **FII com fração de cota** (`0.5`): `"0,5 cotas"`.
- **Quantidade muito grande** (`1234567.123456`): `"1.234.567,123456"` quebra dentro da coluna, sem rolagem.
- **Item em outra moeda**: valores na moeda do item; fica fora dos totais como no FE-6.

### Fora de escopo
- Calcular preço médio a partir das movimentações de compra; IR, ganho de capital, proventos.
- Cotação em tempo real ou de fonte externa.
- Variação/preço médio na alocação, no resumo, no card do Painel ou em Contas.
- Mudar `docs/api-contract.md` (é do BE-6), `docs/board.md`, tokens ou estilos globais.

### Arquivos permitidos (UI)
Criar ou alterar **somente**:
- `src/app/core/models/investment.model.ts` (só os 2 campos do critério 6)
- `src/app/shared/investment-labels.ts` + `investment-labels.spec.ts`
- `src/app/features/investments/**` (`investments.component.{ts,html,scss,spec.ts}`)

**Somente leitura:** `core/models/enums.model.ts`, `features/reports/report-currency.ts`, `src/styles/_shared.scss`.

**Proibido:** todos os demais, em especial `src/styles.scss`, `src/styles/_shared.scss`, `angular.json`,
`package.json`/lockfile, `features/dashboard/**`, `features/accounts/**`, `docs/api-contract.md`, `docs/board.md`,
`CLAUDE.md`.

### Dependências
- **BE-6 critério 5** (contrato atualizado): bloqueante para o Dev.
- **BE-6 implementado** com o Fake: só para os critérios [inspeção]; os demais rodam com `HttpTestingController`.

### Dúvidas em aberto
| # | Dúvida | Suposição adotada | Bloqueia? |
|---|---|---|---|
| Q1 | No detalhe de Ação/ETF/FII, repetir Quantidade/Cotação/Preço médio que já estão na linha? | Não repetir (D2) | Não |
| Q2 | Mostrar a variação no detalhe dos demais tipos (ex. fundos, previdência)? | Não; só "Preço médio" | Não |
| Q3 | Ação/ETF com unidade ("200 ações")? | Só o número; "cotas" apenas em FII | Não |
| Q4 | Rodapé sempre com a definição de preço médio, mesmo sem ações na lista? | Sim, sempre (texto fixo, mais simples) | Não |
