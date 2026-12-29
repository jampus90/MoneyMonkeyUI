# UX-8 — Cartões e Fatura: mini cartões visuais, resumo da fatura com destaque e tabela de parcelas alinhada

## História de usuário
Como usuário do MoneyMonkey com mais de um cartão, quero reconhecer cada cartão de relance na listagem, ver na fatura o total como informação principal (com o mês por extenso) e ler as parcelas numa tabela alinhada, para encontrar rapidamente quanto vou pagar e em qual cartão.

## Origem do ticket
Revisão visual de 2026-12-28 (UI rodando contra a API real, desktop ~1568px). Achados cobertos: #6 (cabeçalho da tabela de parcelas desalinhado e badge "Assinatura" em linha própria), #7 (resumo da fatura como texto solto), #8 (máscara `****` na lista e `••••` no detalhe), #9 (lista de cartões só em texto). Também resolve, para a tela de Cartões, o achado antigo #9 de `docs/design/ux-review-2026-08-04.md` (opção "Selecione" habilitada no `<select>` de bandeira), porque o UX-9 não pode tocar em `features/credit-cards/**`. Retoma o achado #8 de 2026-08-04 (mês por extenso), que a UX-6 deixou fora de escopo. Ticket executado **em paralelo** com UX-7 e UX-9.

## Arquivos permitidos
Somente:

- `src/app/features/credit-cards/credit-cards.component.ts|.html|.scss|.spec.ts`
- `src/app/features/credit-cards/credit-card-detail.component.ts|.html|.scss|.spec.ts`
- (opcional) novos arquivos dentro de `src/app/features/credit-cards/**`

**Somente leitura:** `src/app/core/services/*.ts`, `src/app/core/models/*.ts`, `src/styles/_shared.scss` (mixins já existentes), `src/styles.scss` (tokens já existentes).

Proibido: qualquer outro arquivo, inclusive `_shared.scss`, `styles.scss`, services, models e rotas. Mixins/tokens que o UX-9 criar nesta rodada **não podem ser consumidos aqui**; cores novas ficam declaradas localmente nos `.scss` deste ticket com os valores literais desta spec.

## Endpoints/DTOs envolvidos
Nenhum endpoint, DTO ou método de service novo. Referência: `docs/api-contract.md`, seção "Credit Cards".

- **`GET /api/creditcard`** (`CreditCardService.getAll()`) → `CreditCardResponse { creditCardId, name, brand: CardBrand, lastFourDigits, closingDay, dueDay, creditLimit? }`.
- **`GET /api/creditcard/{creditCardId}/fatura?month=&year=`** (`CreditCardService.getInvoice()`) → `CreditCardInvoiceResponse { creditCardId, invoiceMonth, invoiceYear, dueDate, totalValue, installments }`; `CreditCardInstallmentResponse { creditCardInstallmentId, description, categoryId?, isSubscription, installmentNumber, installmentsCount, value, purchaseDate }`.
- **`CardBrand`** trafega como **número**: `Visa = 0`, `Mastercard = 1`, `Elo = 2`, `Amex = 3`, `Outro = 4`. Rótulos PT-BR continuam os de `CARD_BRAND_LABELS` (`Visa`, `Mastercard`, `Elo`, `Amex`, `Outro`).

## Abordagem técnica (decisões do PO)

### 1. Lista de cartões como "mini cartões" (achados #8 e #9)
Cada `li.credit-card-item` vira um cartão visual com cor de fundo pela bandeira, via **classe modificadora** calculada a partir de `brand`:

| `brand` | Classe | Fundo |
|---|---|---|
| `CardBrand.Visa` (0) | `credit-card-item--visa` | `#a83236` |
| `CardBrand.Mastercard` (1) | `credit-card-item--mastercard` | `#722f1a` |
| `CardBrand.Elo` (2) | `credit-card-item--elo` | `#2b241d` |
| `CardBrand.Amex` (3) | `credit-card-item--amex` | `#2f5d7c` |
| `CardBrand.Outro` (4) | `credit-card-item--outro` | `#5c544a` |

Texto branco (`#ffffff`) em todo o mini cartão. Todos os fundos acima têm contraste ≥ 4.5:1 com branco (o menor é Visa, ≈ 6.6:1). Texto secundário pode usar branco com opacidade ≥ 0.85, desde que mantenha ≥ 4.5:1.

Conteúdo, nesta ordem visual: linha superior com `name` (esquerda, negrito) e rótulo da bandeira (direita); número mascarado `•••• {lastFourDigits}` em destaque (fonte maior, `letter-spacing` aumentado); linha `Fecha dia {closingDay}` (esquerda) e `Vence dia {dueDay}` (direita); `Limite {creditLimit | currency:'BRL'}` somente quando `creditLimit != null`; ação `Ver fatura` como link-pill com contorno branco, alinhado à direita/embaixo, com `aria-label="Ver fatura do cartão {name}"`.

A lista `.credit-card-list` vira `display: grid` com `gap: 1rem` e `grid-template-columns: repeat(auto-fill, minmax(260px, 1fr))`. Mini cartões com `border-radius: var(--mm-radius-card)` e `min-height` ≈ 9rem.

**Máscara padronizada:** sempre `•••• ` (4 × U+2022 + espaço) antes de `lastFourDigits`, igual ao detalhe. A string `****` deixa de existir no template.

### 2. Opção "Selecione" desabilitada no formulário de cartão
`<option [ngValue]="null" disabled>Selecione</option>` no `<select id="brand">`. Continua sendo a opção exibida quando o controle vale `null` (estado inicial e após `form.reset`), mas não pode ser escolhida de volta pelo usuário. A validação `required` do campo continua igual.

### 3. Resumo da fatura com hierarquia (achado #7)
Reestruturação do topo de `.invoice`:
1. link `« Voltar aos cartões` (inalterado);
2. título `h1.invoice__title` com a identificação do cartão (regra UX-6 inalterada, já usa `•••• `), agora **em linha própria**, sem os botões ao lado;
3. **navegador de meses** `.invoice__nav`: `[« Mês anterior]  {Mês por extenso} de {ano}  [Próximo mês »]`, com o rótulo central `.invoice__month` exibindo ex. `Dezembro de 2026`;
4. bloco de resumo `.invoice__summary`:
   - rótulo `Total da fatura` (pequeno, `--mm-color-text-muted`);
   - `.invoice__total` com `invoice.totalValue | currency:'BRL'`, `font-size` ≥ `2rem`, `font-weight: 700`: o maior texto da seção;
   - `.invoice__due` (secundário, `--mm-color-text-muted`, ≤ `0.875rem`): `Vence em {dueDate | date:'dd/MM/yyyy'}`.

O texto `Mês/Ano: 12/2026` é removido (substitui o critério 8 da UX-6).

**Nome do mês:** derivado de `invoice.invoiceMonth` (1–12) por uma constante local de 12 nomes capitalizados (`Janeiro` … `Dezembro`), **sem** construir `Date` (evita fuso e locale). Formato: `{nome} de {invoiceYear}`. Enquanto `invoice` é `null` (carregando inicial ou erro), `.invoice__month` não é renderizado.

### 4. Tabela de parcelas alinhada, badge inline (achado #6)
Causas observadas: (a) `.installment-item` tem `gap: 0.5rem` (que no grid vira `column-gap`) e o cabeçalho não tem gap; (b) o cabeçalho tem `padding: 0 0.25rem` e as linhas não; (c) o `<span class="installment-item__subscription">` é o **5º filho** do grid de 4 colunas, por isso cai numa linha própria.

Decisões:
- **Ordem das colunas passa a ser** `Descrição`, `Parcela`, `Data`, `Valor`, com Valor por último e alinhado à direita, como no mock (`mock-completo.pdf` p.6). Isso substitui a ordem dos critérios 9/12 da UX-6. A ordem no DOM das linhas acompanha: `__description`, `__installments`, `__date`, `__value`.
- Cabeçalho e linhas compartilham **a mesma** variável SCSS de `grid-template-columns`, **o mesmo** `column-gap` e **o mesmo** `padding` horizontal (declarados uma vez e aplicados aos dois seletores).
- A coluna Valor (`.installment-item__value` e o 4º rótulo do cabeçalho) usa `text-align: right` / `justify-self: end`.
- Cada `.installment-item` tem **exatamente 4 filhos diretos**. O badge vai **dentro** de `.installment-item__description`, depois do texto: `<span class="installment-item__description"><span class="installment-item__description-text">{{ description }}</span> @if (isSubscription) {<span class="installment-item__subscription">Assinatura</span>}</span>`.
- Badge como pill pequeno inline: `display: inline-block`, `border-radius: var(--mm-radius-pill)`, `font-size: 0.6875rem`, `font-weight: 600`, `padding` ≈ `0.125rem 0.5rem`, fundo `#efe6cc`, texto `#5a4a1c` (contraste ≈ 7:1), `margin-left: 0.5rem`, `vertical-align: middle`.
- Divisória `border-bottom: 1px solid var(--mm-color-border)` entre linhas (todas exceto a última) e abaixo do cabeçalho; padding vertical das linhas ≈ `0.625rem`. Substitui o `gap` vertical da `<ul>`.
- Abaixo de 960px o cabeçalho continua oculto (UX-6 crit. 10) e a linha continua em `flex-wrap`, mas o badge fica junto da descrição porque agora é filho dela.

## Critérios de aceite (Given/When/Then)
Testáveis em Jasmine/Karma. Critérios **[inspeção]** dependem de viewport ≥ 960px e são verificados pelo QA no SCSS e visualmente em ~1568px (o ChromeHeadless do Karma usa 800px de largura por padrão).

### Lista de cartões
1. **Máscara padronizada**
   Given `GET /api/creditcard` retorna um cartão com `lastFourDigits: '4242'`
   When a lista é renderizada
   Then o item contém o texto `•••• 4242`
   And o HTML renderizado da lista não contém `****`.
2. **Classe de bandeira por `brand`**
   Given cartões com `brand` 0, 1, 2, 3 e 4
   When a lista é renderizada
   Then cada `.credit-card-item` tem, respectivamente, a classe `credit-card-item--visa`, `--mastercard`, `--elo`, `--amex`, `--outro`, e nenhuma outra classe de bandeira.
3. **Cor de fundo do mini cartão**
   Given um cartão `CardBrand.Visa` e outro `CardBrand.Mastercard`
   When a lista é renderizada
   Then o `background-color` computado é `rgb(168, 50, 54)` no primeiro e `rgb(114, 47, 26)` no segundo, e o `color` computado do nome é `rgb(255, 255, 255)`.
4. **Conteúdo do mini cartão**
   Given um cartão `{ name: 'Cartão Principal', brand: CardBrand.Mastercard, lastFourDigits: '4321', closingDay: 20, dueDay: 5, creditLimit: 8000 }`
   When a lista é renderizada
   Then o item exibe `Cartão Principal`, `Mastercard`, `•••• 4321`, `Fecha dia 20`, `Vence dia 5` e `R$ 8.000,00`.
5. **Cartão sem limite**
   Given um cartão sem `creditLimit`
   When a lista é renderizada
   Then nenhum texto de limite é exibido nesse item (condição `creditLimit != null` mantida).
6. **Ação "Ver fatura"**
   Given um cartão `{ creditCardId: 7, name: 'Nubank' }`
   When a lista é renderizada
   Then o item contém um link com texto `Ver fatura`, `href` terminando em `/credit-cards/7` e `aria-label="Ver fatura do cartão Nubank"`.
7. **Grid de mini cartões** **[inspeção]**
   Given 3 cartões e viewport ≥ 960px
   When a lista é renderizada
   Then `.credit-card-list` tem `display: grid` com `grid-template-columns: repeat(auto-fill, minmax(260px, 1fr))` e os cartões aparecem lado a lado com `gap` de `1rem`.
8. **Estados da lista sem regressão**
   Given `GET /api/creditcard` pendente / com erro / vazio
   When a tela renderiza
   Then aparecem, respectivamente, `.loading-state`, `.list-error` (`role="alert"`) e `Nenhum cartão cadastrado ainda`, como hoje.

### Formulário de cartão
9. **"Selecione" desabilitada**
   Given o formulário de novo cartão
   When o `<select id="brand">` é renderizado
   Then a opção com texto `Selecione` tem a propriedade `disabled === true` e é a opção selecionada enquanto `form.controls.brand.value === null`.
10. **Validação de bandeira inalterada**
    Given o usuário submete o formulário sem escolher bandeira
    When `onSubmit()` roda
    Then `POST /api/creditcard` não é chamado e a mensagem `Bandeira é obrigatória` aparece.
11. **"Selecione" volta após criar**
    Given um cartão foi criado com sucesso
    When o formulário é resetado
    Then o `<select id="brand">` volta a exibir `Selecione` (valor `null`).

### Resumo da fatura
12. **Mês por extenso no navegador de meses**
    Given a fatura retorna `invoiceMonth: 12, invoiceYear: 2026`
    When o resumo é renderizado
    Then `.invoice__month` exibe exatamente `Dezembro de 2026`, entre os botões `Mês anterior` e `Próximo mês` dentro de `.invoice__nav`
    And o texto `Mês/Ano:` não aparece em lugar nenhum da tela.
13. **Nomes dos 12 meses**
    Given `invoiceMonth` de 1 a 12 com `invoiceYear: 2027`
    When `.invoice__month` é renderizado
    Then exibe `Janeiro de 2027`, `Fevereiro de 2027`, `Março de 2027`, `Abril de 2027`, `Maio de 2027`, `Junho de 2027`, `Julho de 2027`, `Agosto de 2027`, `Setembro de 2027`, `Outubro de 2027`, `Novembro de 2027`, `Dezembro de 2027`.
14. **Navegação atualiza o rótulo**
    Given a fatura atual é `12/2026`
    When o usuário clica em `Próximo mês` e a API responde `invoiceMonth: 1, invoiceYear: 2027`
    Then `getInvoice` foi chamado com `(id, 1, 2027)` e `.invoice__month` exibe `Janeiro de 2027`.
15. **Total como destaque**
    Given a fatura retorna `totalValue: 1240.75`
    When o resumo é renderizado
    Then `.invoice__total` exibe `R$ 1.240,75`, precedido do rótulo `Total da fatura`
    And o `font-size` computado de `.invoice__total` é maior que o de `.invoice__title`, de `.invoice__month` e de `.invoice__due`, com `font-weight` 700.
16. **Vencimento como informação secundária**
    Given a fatura retorna `dueDate: '2027-01-10'`
    When o resumo é renderizado
    Then `.invoice__due` exibe `Vence em 10/01/2027` e seu `font-size` computado é ≤ 14px.
17. **Título do cartão em linha própria**
    Given o cartão da rota foi identificado (UX-6 crit. 1)
    When a tela renderiza
    Then `.invoice__title` não é filho de `.invoice__nav` e continua exibindo nome, bandeira e `•••• {lastFourDigits}` (ou o fallback `Fatura`).
18. **Sem rótulo de mês antes de a fatura carregar**
    Given `GET .../fatura` ainda não respondeu pela primeira vez, ou falhou
    When a tela renderiza
    Then `.invoice__month` não existe no DOM e os dois botões de navegação continuam desabilitados (regra atual `[disabled]="!invoice"`).

### Tabela de parcelas
19. **Badge "Assinatura" inline dentro da descrição**
    Given uma parcela com `isSubscription: true`
    When a lista é renderizada
    Then `.installment-item__subscription` (texto `Assinatura`) é descendente de `.installment-item__description`
    And o `.installment-item` tem exatamente 4 filhos diretos.
20. **Sem badge quando não é assinatura**
    Given uma parcela com `isSubscription: false`
    When a lista é renderizada
    Then não existe `.installment-item__subscription` nesse item.
21. **Badge com estilo de pill**
    Given uma parcela com `isSubscription: true`
    When o badge é renderizado
    Then o estilo computado de `.installment-item__subscription` tem `display: inline-block`, `font-size` de 11px e `background-color` `rgb(239, 230, 204)`.
22. **Nova ordem das colunas**
    Given a fatura tem parcelas
    When a lista é renderizada
    Then `.installment-list__header` contém os rótulos `Descrição`, `Parcela`, `Data`, `Valor`, nesta ordem
    And os filhos diretos de cada `.installment-item` são, nesta ordem, `__description`, `__installments`, `__date`, `__value`.
23. **Cabeçalho e linhas com a mesma grade** **[inspeção]**
    Given viewport ≥ 960px
    When a tabela é renderizada
    Then `.installment-list__header` e `.installment-item` têm valores computados idênticos de `grid-template-columns`, `column-gap`, `padding-left` e `padding-right`
    And a coluna Valor (cabeçalho e linhas) é alinhada à direita.
24. **Divisórias entre linhas**
    Given a fatura tem 3 parcelas
    When a lista é renderizada
    Then os 2 primeiros `.installment-item` têm `border-bottom-style` computado `solid` e o último tem `none`.
25. **Formatação e estado vazio sem regressão**
    Given os cenários dos critérios 5, 6, 10, 11 e 13 da UX-6
    When a suíte roda
    Then continuam passando (valor e data com `CurrencyPipe`/`DatePipe`, cabeçalho oculto abaixo de 960px, valor em negrito, `Nenhuma compra nesta fatura` sem cabeçalho).

## Casos de borda
- `brand` fora de 0–4 (dado inesperado da API): o item recebe `credit-card-item--outro` e o rótulo `Outro`, sem quebrar a renderização.
- `name` longo (até 50 caracteres): quebra de linha ou `text-overflow: ellipsis` no mini cartão, a critério do dev, sem empurrar o rótulo da bandeira para fora do cartão.
- `invoiceMonth` fora de 1–12 (não esperado pelo contrato): exibir `{invoiceMonth}/{invoiceYear}` como fallback, sem lançar erro.
- Descrição longa (até 100 caracteres) com badge: o badge acompanha a quebra de linha do texto e nunca vira uma linha de grid própria.
- `dueDate` como `YYYY-MM-DD`: o `DatePipe` do Angular interpreta datas sem hora como data local, sem deslocamento de fuso.
- Navegação de mês com resposta ainda pendente: comportamento atual mantido (a UX-6/MVP-5 não definem cancelamento; fora de escopo).

## Fora de escopo
- **Barra de uso do limite** ("R$ 1.240,75 de R$ 8.000,00 usados" no mock p.6): o contrato não expõe limite utilizado. Usar `totalValue` da fatura do mês como "usado" seria enganoso, porque parcelas futuras também comprometem o limite. Além disso, exigiria uma chamada de fatura por cartão na listagem. Fica registrado como dependência de backend.
- **Coluna Categoria na tabela de parcelas** (o mock tem, e `categoryId` existe em `CreditCardInstallmentResponse`): melhoria válida, candidata a ticket futuro.
- Semântica ARIA de tabela (`role="table"` etc.), cancelamento de requisições na troca de mês, mensagem de sucesso pós-compra (achado #6 de 2026-08-04).
- Extrair `CARD_BRAND_LABELS`/nomes de meses/cores de bandeira para arquivos compartilhados fora de `features/credit-cards`.
- Logos oficiais das bandeiras (assets de marca de terceiros).
- Qualquer mudança no formulário de nova compra além do que já existe.

## Dependências externas / bloqueios conhecidos
- UX-6 (`Done`): esta spec **substitui** os critérios 8 (mês numérico) e a ordem de colunas dos critérios 9/12 da UX-6. Os testes existentes devem ser atualizados nesses pontos.
- MVP-4/MVP-5 (`Done`): reutiliza `CreditCardService.getAll()`/`getInvoice()` sem alteração.
- Paralelismo com UX-7/UX-9: a suíte completa pode ficar vermelha por outro ticket em andamento; o dev valida `credit-cards.component.spec.ts` e `credit-card-detail.component.spec.ts`, e o QA roda a suíte completa ao final.

## Referência visual
`docs/design/mock-completo.pdf`, página 6 ("Contas e cartões"): mini cartões de crédito lado a lado com fundo sólido escuro (marrom para Mastercard, vermelho para Visa) e texto branco. Topo: nome à esquerda e bandeira à direita. Centro: `•••• 4321` com espaçamento largo. Embaixo: "Fecha dia 20" à esquerda e "Vence dia 5" à direita. Abaixo, a tabela "Compras": cabeçalho em caixa alta cinza pequena (DESCRIÇÃO, CATEGORIA, DATA, PARCELAS, VALOR TOTAL), valor alinhado à direita em negrito, divisórias finas entre linhas e o pill pequeno `assinatura` (fundo oliva) inline ao lado da descrição "Spotify". A barra de uso do limite e a coluna Categoria do mock não entram neste ticket (ver "Fora de escopo"). O mock não tem a tela de fatura isolada; a hierarquia total > mês > vencimento segue o padrão de número herói do Painel (`mockup.pdf` p.1).
