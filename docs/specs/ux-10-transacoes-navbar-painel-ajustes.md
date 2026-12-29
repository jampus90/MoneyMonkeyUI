# UX-10 — Ajustes pós-QA: formulário de Transações em painel inline com retorno de foco, NavBar (contraste do avatar e CTA sem duplicação) e mini-cards do Painel consistentes

## História de usuário
Como usuário do MoneyMonkey, quero que o formulário de Transações abra sem deslocar a lista, que o foco volte para onde eu estava ao fechá-lo, que a barra de navegação não repita o mesmo botão da página e seja legível, e que os mini-cards do Painel se comportem todos do mesmo jeito, para usar o app com teclado ou mouse sem surpresas.

## Origem do ticket
Pendências do QA na aprovação do UX-7/UX-9 (rodada de 2026-12-28), mais dois achados visuais do orquestrador:

| Achado | Severidade | Tela | Resumo |
|---|---|---|---|
| QA-01 | Médio (a11y) | Transações | Ao fechar o formulário (Cancelar ou sucesso), o foco cai em `<body>`. |
| QA-02 | Baixo (a11y) | NavBar | Avatar com texto branco sobre `--mm-color-accent` (#a6883a): contraste 3.38:1. |
| QA-03 | Baixo | NavBar/Transações | Em `/transactions` aparecem dois CTAs `+ Nova transação` idênticos. |
| QA-04 | Baixo | Transações | Abaixo de 960px, o formulário (`order: -1`) vai para antes do card inteiro da lista; a UX-9 pedia "abaixo do cabeçalho da lista". |
| V-1 | Visual | Transações | Ao abrir o formulário, a lista encolhe de 100% para ~60% da largura de uma vez. |
| QA-05 | Baixo | Painel | Só o mini-card Cartões é clicável; o hover dele usa o mesmo contorno do foco por teclado. |
| V-2 | Visual | Painel | Entradas/Saídas sobram espaço em branco embaixo porque esticam até a altura do Cartões (que tem a linha secundária). |

Executado **em paralelo** com o UX-11 (Categorias e Cartões/Fatura), no mesmo working tree. O UX-11 aplica o **mesmo padrão de painel inline** definido aqui, com cópia local dos estilos (ver "Padrão de formulário sob demanda").

## Arquivos permitidos
Somente:

- `src/app/features/transactions/**` (`transactions.component.ts|.html|.scss|.spec.ts`)
- `src/app/shared/nav-bar/**` (`nav-bar.component.ts|.html|.scss|.spec.ts`)
- `src/app/features/dashboard/**` (`dashboard.component.ts|.html|.scss|.spec.ts`)

**Somente leitura (uso permitido, alteração proibida):** `src/styles.scss` (tokens), `src/styles/_shared.scss` (mixins, inclusive os do UX-9: `mm-list-divider`, `mm-type-pill`, `mm-pill-button-secondary`), `src/app/core/services/*.ts`, `src/app/core/models/*.ts`, `src/app/app.routes.ts`.

**Proibido:** `src/styles.scss`, `src/styles/_shared.scss`, services, models, rotas, `app.config.ts`, `app.component.*`, `src/index.html`, `features/categories/**`, `features/credit-cards/**`, `features/login/**` (os dois últimos grupos pertencem ao UX-11 ou estão fora). `docs/board.md` é do orquestrador.

## Endpoints/DTOs envolvidos
Nenhum endpoint, DTO, campo ou método novo. Referência: `docs/api-contract.md`.

- **`GET /api/transaction`** / **`POST /api/transaction`** (`TransactionService`): `TransactionResponse { transactionId, transactionName, value, type: TransactionType, paymentMethod?, categoryId?, transactionDate? }`; `TransactionRequest` inalterado.
- Painel: os mesmos `GET /api/transaction`, `GET /api/creditcard` e `GET /api/creditcard/{id}/fatura` já consumidos no UX-7. A contagem de transações do mês (V-2) é derivada client-side dos dados já carregados, sem chamada nova.
- **`TransactionType`** trafega como **número**: `Entrada = 0`, `Saida = 1`.
- `AuthService.getFirstName()`: só leitura, como no UX-9.

## Decisões de PO

### D1 — Formulário de Transações vira painel inline dentro do card da lista (V-1 e QA-04)
Opções avaliadas:
- **(A) Manter as duas colunas e animar a largura da lista.** Suaviza, mas a lista continua perdendo ~40% da largura enquanto o usuário digita, e no mobile o problema do QA-04 continua.
- **(B) Drawer lateral sobreposto.** Exige overlay, trap de foco e tecla Esc; é um componente novo, grande para um ajuste.
- **(C) Painel inline dentro do card da lista, logo abaixo do cabeçalho, com a lista sempre em largura total.**

**Decisão: (C).** Motivos: (1) a lista nunca muda de largura, o que resolve V-1 sem animação de layout; (2) "abaixo do cabeçalho da lista" passa a valer em **todos** os tamanhos de tela, o que resolve o QA-04 pela raiz (some o `order: -1`); (3) o botão `+ Nova transação` fica no mesmo cabeçalho, logo acima do painel, então o retorno de foco (QA-01) leva o usuário para perto de onde ele estava; (4) não há sobreposição nem trap de foco; (5) é aplicável igualmente a Categorias, Cartões e Fatura (UX-11), mantendo as telas consistentes.

### D2 — Botão do cabeçalho sempre presente (QA-01)
O botão `+ Nova transação` do cabeçalho **não é mais ocultado** com o formulário aberto (muda a regra da UX-9 "fica oculto ou desabilitado"). Ele fica visível e habilitado, com `aria-expanded="true"`. Clicar nele com o painel já aberto **não reseta** o formulário: só move o foco para `#transactionName`. Ao fechar (Cancelar ou sucesso), o foco vai para esse botão. Em erro de criação, o painel continua aberto e o foco não é movido.

### D3 — CTA da NavBar escondido em `/transactions` (QA-03)
Opções: (a) a NavBar esconde o CTA quando a rota ativa é `/transactions`; (b) o botão da página vira estilo secundário. **Decisão: (a).** O botão da página é o controle contextual (fica junto do painel, tem `aria-expanded`/`aria-controls` e é o destino do foco do QA-01); o CTA da NavBar existe para chegar a Transações de outras telas. Para não deslocar os links da NavBar ao trocar de rota, o CTA é escondido com `visibility: hidden` (continua ocupando o espaço, sai da árvore de acessibilidade e da ordem de tabulação), e não removido do DOM. O botão da página mantém o estilo pill vinho primário.

### D4 — Contraste do avatar (QA-02)
Par escolhido: **texto `var(--mm-color-text)` (#2b241d) sobre fundo `var(--mm-color-accent)` (#a6883a)**, razão de contraste **4.52:1** (WCAG 2.1, cálculo por luminância relativa), o que atinge AA para texto normal (≥ 4.5:1). Mantém o dourado da marca e usa só tokens existentes. Referência: branco sobre o mesmo fundo dá 3.38:1 (reprovado). O texto do avatar continua em `font-weight: 700`.

### D5 — Mini-cards do Painel todos clicáveis, com hover distinto do foco (QA-05)
**Decisão:** os três mini-cards viram links. `Entradas do mês` e `Saídas do mês` levam a `/transactions` (sem query param; a lista de Transações não tem filtro de período, ver "Fora de escopo"); `Cartões · faturas do mês` continua em `/credit-cards`. Hover passa a ser **elevação** (sombra mais forte e deslocamento de 2px para cima), sem contorno; o contorno de 2px fica **exclusivo de `:focus-visible`**.

### D6 — Linha secundária em Entradas/Saídas (V-2)
**Decisão:** Entradas e Saídas ganham a linha secundária `.dashboard-summary__meta` com a **quantidade de transações do mês** daquele tipo, contadas com a mesma regra de mês já usada nas somas (UX-7: `transactionDate` com os 7 primeiros caracteres iguais a `YYYY-MM` do mês corrente). Assim os três cards têm a mesma estrutura (rótulo, valor, linha secundária) e a mesma altura, sem sobra em branco. Mantém-se `align-items: stretch` da UX-7.

## Padrão de formulário sob demanda (painel inline)
Este padrão é o contrato visual/comportamental compartilhado com o UX-11. Os estilos ficam **locais** a cada componente (não há arquivo compartilhado permitido nesta rodada; a extração para mixin fica para ticket futuro).

**Estrutura**
- O card da lista é o único `section` filho do contêiner da página e ocupa sempre a largura total do `mm-page-shell` em desktop (`grid-column: 1 / -1`, regra local), independente do estado do formulário.
- Dentro do card, a primeira linha é o cabeçalho (`h1` à esquerda, botão `+ Nova …` à direita, `flex-wrap`).
- Com o formulário aberto, o painel é renderizado como **irmão imediatamente seguinte do cabeçalho**, antes de qualquer estado da lista (carregando, erro, vazio, totais, itens). O painel tem o `id` referenciado pelo `aria-controls` do botão e mantém seu título `h2` (`Nova transação`).
- O painel **não** usa a classe `.card` (sem sombra de card aninhado).

**Estilo do painel**
- `background: var(--mm-color-surface)`; `border: 1px solid var(--mm-color-border)`; `border-radius: var(--mm-radius-field)` (12px); `box-shadow: none`; `padding: 1.25rem`; `margin-bottom: 1.25rem`. Fundo branco porque os inputs usam `--mm-color-input-bg` e precisam continuar distinguíveis.
- Abaixo de 960px: campos empilhados (`mm-form-stack`, como hoje).
- A partir de 960px: o `form` vira grid `grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr))`, `gap: 1rem 1.25rem`, `align-items: start`; a mensagem de erro (`.form-error`) e a linha de ações ocupam a linha inteira (`grid-column: 1 / -1`).
- Linha de ações alinhada à direita: `Cancelar` (`mm-pill-button-secondary`) e o submit (`mm-pill-button`), como na UX-9.
- Entrada do painel: animação CSS curta (`opacity` 0→1 e `transform: translateY(-4px)`→`none`, 150ms, `ease-out`). Com `@media (prefers-reduced-motion: reduce)`, sem animação. Nada de animar largura/altura da lista.

**Comportamento**
- Inicia fechado. O botão do cabeçalho (`type="button"`) tem `aria-expanded` refletindo o estado e `aria-controls` = `id` do painel.
- Abrir (botão, ou `nova=1` em Transações): renderiza o painel e foca o primeiro campo.
- Botão clicado com o painel aberto: não reseta, só foca o primeiro campo.
- `Cancelar`: fecha, reseta, limpa a mensagem de erro, foca o botão do cabeçalho.
- Sucesso: comportamento de lista atual, reseta, fecha, foca o botão do cabeçalho.
- Erro: painel continua aberto, com os dados e a mensagem `role="alert"` atuais; o foco não vai para o botão.

## Abordagem técnica

### Transações (`features/transactions/**`)
- Mover o `section.transaction-form` para dentro de `section.transactions-list`, logo após `.transactions-list__header`, como `div` ou `section` **sem** a classe `card`, mantendo `class="transaction-form"` e `id="transaction-form"`.
- Remover a regra `order: -1` e o modificador condicional `transactions-list--full`; a lista recebe `grid-column: 1 / -1` sempre (o modificador pode ser removido ou aplicado sempre; os testes não devem depender dele).
- O botão `.transactions-list__new` deixa de estar dentro de `@if (!isFormOpen)`. Clicar com o painel aberto chama a mesma rotina de foco do primeiro campo, sem reset.
- Retorno de foco: referência ao botão (ex.: `@ViewChild('newTransactionButton')`) e `focus()` ao final de `closeForm()`. Como o botão sempre existe, não é preciso esperar a detecção de mudanças. A navegação que remove `nova` (UX-9 crit. 15) continua igual.
- O `setter` que foca `#transactionName` quando o input aparece continua valendo para a abertura; para o clique com o painel já aberto, focar explicitamente.

### NavBar (`shared/nav-bar/**`)
- Avatar: `color: var(--mm-color-text)` (fundo continua `var(--mm-color-accent)`).
- CTA: classe `nav-bar__cta--hidden` (com `visibility: hidden`) aplicada quando o **caminho** da URL atual, sem query string e sem fragmento, é exatamente `/transactions`. A NavBar não é recriada entre navegações (fica em `app.component`), então o estado deve acompanhar a navegação: getter sobre `Router.url` com parse do caminho (ex.: `router.parseUrl(router.url)` e os segmentos da raiz) ou assinatura de `Router.events`/`NavigationEnd`, à escolha do dev. Não usar `routerLinkActive` no CTA para isso (o CTA tem `queryParams` e a correspondência ficaria dependente de `nova`).
- `/transactions/qualquer-coisa` não existe nas rotas; não há regra especial para subcaminhos.

### Painel (`features/dashboard/**`)
- Trocar os `div.dashboard-summary__card--entradas`/`--saidas` por `a` com `routerLink="/transactions"`, mantendo as classes, a ordem e os rótulos `h2`.
- Novos getters (ex.: `monthEntradasCount`, `monthSaidasCount`) reaproveitando o mesmo filtro de mês de `sumOfCurrentMonth`, e um formatador de rótulo: `0` → `Nenhuma transação`; `1` → `1 transação`; `n ≥ 2` → `{n} transações`.
- `.dashboard-summary__meta` renderizado nos dois cards **só no estado de sucesso** (mesmo `@else` do valor).
- SCSS: substituir a regra conjunta `a.dashboard-summary__card:hover, a.dashboard-summary__card:focus-visible` por:
  - `:hover` → `box-shadow: 0 16px 32px rgba(43, 36, 29, 0.14)` e `transform: translateY(-2px)`, com `transition: box-shadow 0.15s ease, transform 0.15s ease`; sem `outline`.
  - `:focus-visible` → `outline: 2px solid var(--mm-color-primary)` e `outline-offset: 2px`.
  - `@media (prefers-reduced-motion: reduce)` → sem `transform` e sem `transition`.

## Critérios de aceite (Given/When/Then)
Testáveis em Jasmine/Karma (que roda a 800px de largura), exceto os marcados **[inspeção]**, verificados pelo QA no SCSS e visualmente em ≥ 960px (referência ~1568px).

### HU-1 — Transações: painel inline e retorno de foco (QA-01, QA-04, V-1)
1. **Botão do cabeçalho continua presente com o painel aberto**
   Given o usuário está em `/transactions` e abre o formulário pelo botão `+ Nova transação`
   When a tela renderiza
   Then `.transactions-list__new` existe no DOM, não está `disabled`, exibe `+ Nova transação` e tem `aria-expanded="true"`.
2. **Clique com o painel já aberto não reseta**
   Given o painel aberto com `transactionName` = `Rascunho`
   When o usuário clica de novo em `+ Nova transação`
   Then existe exatamente um `.transaction-form`, `transactionName` continua `Rascunho` e `document.activeElement` é `#transactionName`.
3. **Foco volta ao botão após Cancelar**
   Given o painel aberto
   When o usuário clica em `Cancelar`
   Then `.transaction-form` não existe no DOM, `document.activeElement` é `.transactions-list__new` e ele tem `aria-expanded="false"`.
4. **Foco volta ao botão após sucesso**
   Given o painel aberto e válido
   When o `POST /api/transaction` responde `200`
   Then a transação aparece no topo da lista, `.transaction-form` não existe no DOM e `document.activeElement` é `.transactions-list__new`.
5. **Foco não vai ao botão em erro**
   Given o painel aberto e válido
   When o `POST /api/transaction` responde `400` (e, em outro caso, erro de rede)
   Then o painel continua aberto com os dados e a mensagem `role="alert"`, e `document.activeElement` não é `.transactions-list__new`.
6. **Foco volta ao botão também quando aberto via `nova=1`**
   Given o usuário acessou `/transactions?nova=1` (painel aberto)
   When clica em `Cancelar`
   Then `document.activeElement` é `.transactions-list__new` e `Router.navigate` é chamado com `queryParams: { nova: null }` e `replaceUrl: true` (UX-9 crit. 15 sem regressão).
7. **Painel logo abaixo do cabeçalho, dentro do card da lista**
   Given a lista carregada com transações e o painel aberto
   When a tela renderiza
   Then `.transaction-form` é descendente de `.transactions-list`, seu `previousElementSibling` é `.transactions-list__header`, e ele aparece no DOM antes de `.transactions-summary` e de `.transaction-list`.
8. **Painel disponível em todos os estados da lista**
   Given a lista está carregando (em outro caso: vazia; em outro: com erro de carregamento)
   When o usuário clica em `+ Nova transação`
   Then `.transaction-form` é renderizado como irmão seguinte de `.transactions-list__header` e o foco vai para `#transactionName`.
9. **Um único card na página**
   Given o painel aberto
   When a tela renderiza
   Then `.transactions-page` tem exatamente um filho `section` (`.transactions-list`), e `.transaction-form` não tem a classe `card`.
10. **Estilo do painel inline**
    Given o painel aberto
    When o estilo de `.transaction-form` é computado
    Then `background-color` é `rgb(255, 255, 255)`, `border-top-style` é `solid`, `border-top-left-radius` é `12px` e `box-shadow` é `none`.
11. **`aria-controls` aponta para o painel**
    Given o painel aberto
    When inspecionado
    Then o `aria-controls` de `.transactions-list__new` é igual ao `id` de `.transaction-form` (`transaction-form`).
12. **Lista sempre em largura total** **[inspeção]**
    Given viewport ≥ 960px
    When o painel é aberto e fechado
    Then `.transactions-list` ocupa as duas colunas do `mm-page-shell` (`grid-column: 1 / -1`) nos dois estados e sua largura renderizada não muda; o SCSS não contém mais `order: -1` para o formulário.
13. **Campos em grade no desktop** **[inspeção]**
    Given viewport ≥ 960px e o painel aberto
    When a tela renderiza
    Then o `form` usa `display: grid` com `grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr))`, os 6 campos ficam distribuídos em mais de uma coluna, e `.form-error` e `.transaction-form__actions` ocupam a linha inteira. Abaixo de 960px os campos ficam empilhados.
14. **Entrada suave e movimento reduzido** **[inspeção]**
    Given o SCSS de `transactions.component.scss`
    When revisado
    Then o painel tem animação de entrada de `opacity`/`transform` de até 200ms, desativada em `@media (prefers-reduced-motion: reduce)`, e nenhuma regra anima `width`, `grid-template-columns` ou `grid-column`.
15. **Sem regressão do formulário sob demanda e das validações**
    Given os critérios 8 a 15 e 17 a 20 da UX-9 e os cenários de validação/envio do MVP-2, MVP-6 e UX-2
    When a suíte roda
    Then todos continuam passando, exceto a regra "botão oculto/desabilitado enquanto aberto", substituída deliberadamente pelos critérios 1 e 2 deste ticket.

### HU-2 — NavBar (QA-02, QA-03)
16. **Avatar com contraste AA**
    Given `AuthService.getFirstName()` retorna `'ana'`
    When o estilo de `.nav-bar__avatar` é computado
    Then `color` é `rgb(43, 36, 29)` e `background-color` é `rgb(166, 136, 58)` (razão 4.52:1), e o avatar continua exibindo `A` com `aria-hidden="true"`.
17. **CTA escondido em `/transactions`**
    Given a NavBar renderizada
    When o router navega para `/transactions` (em outro caso: `/transactions?nova=1`) e a detecção de mudanças roda
    Then `a.nav-bar__cta` existe no DOM, tem a classe `nav-bar__cta--hidden` e `visibility` computado `hidden`.
18. **CTA visível nas demais rotas**
    Given a NavBar renderizada
    When o router navega para `/dashboard` (em outros casos: `/categories`, `/credit-cards`, `/credit-cards/5`)
    Then `a.nav-bar__cta` não tem a classe `nav-bar__cta--hidden`, tem `visibility` computado `visible` e `href` `/transactions?nova=1`.
19. **CTA acompanha a navegação sem recriar a NavBar**
    Given a mesma instância da NavBar, com o router em `/transactions` (CTA escondido)
    When o router navega para `/dashboard` e a detecção de mudanças roda
    Then o CTA passa a ter `visibility` `visible`; e ao voltar para `/transactions`, volta a `hidden`.
20. **Sem regressão da NavBar**
    Given os critérios 23 a 28 da UX-9 e os da UX-3/MVP-7 para a NavBar
    When a suíte roda
    Then todos continuam passando (os critérios 23/24 da UX-9 valem com a NavBar fora de `/transactions`).

### HU-3 — Painel (QA-05, V-2)
21. **Três mini-cards são links**
    Given o Painel renderizado
    When os `.dashboard-summary__card` são inspecionados
    Then os três são elementos `a`; `--entradas` e `--saidas` têm `href` `/transactions` e `--cartoes` tem `href` `/credit-cards`; a ordem e os rótulos continuam `Entradas do mês`, `Saídas do mês`, `Cartões · faturas do mês`.
22. **Quantidade de transações do mês**
    Given o mês corrente é dezembro de 2026 e `GET /api/transaction` retorna 3 `Entrada` com `transactionDate` em `2026-12`, 1 `Entrada` em `2026-11`, 1 `Saida` em `2026-12-15T10:00:00` e 1 `Saida` sem `transactionDate`
    When o Painel renderiza
    Then `.dashboard-summary__card--entradas .dashboard-summary__meta` exibe `3 transações` e `.dashboard-summary__card--saidas .dashboard-summary__meta` exibe `1 transação`.
23. **Mês sem movimentação**
    Given nenhuma transação do tipo no mês corrente
    When o Painel renderiza
    Then a linha secundária do card correspondente exibe `Nenhuma transação` e o valor continua `R$ 0,00`.
24. **Linha secundária só no estado de sucesso**
    Given `GET /api/transaction` ainda não respondeu (em outro caso: falhou)
    When o Painel renderiza
    Then `.dashboard-summary__meta` não existe em `--entradas` nem em `--saidas` (o card de Cartões segue as regras da UX-7).
25. **Hover distinto do foco** **[inspeção]**
    Given o SCSS de `dashboard.component.scss`
    When revisado e verificado no navegador em ≥ 960px
    Then nenhuma regra `:hover` de `.dashboard-summary__card` define `outline`; o hover aplica sombra mais forte e `translateY(-2px)`; `:focus-visible` aplica `outline: 2px solid` na cor `--mm-color-primary` com `outline-offset: 2px`; com `prefers-reduced-motion: reduce` não há `transform`. Os três cards reagem igual ao hover.
26. **Mesma altura sem sobra** **[inspeção]**
    Given viewport ≥ 960px, dados carregados
    When o Painel renderiza
    Then os três mini-cards têm a mesma altura e os três terminam na linha secundária, sem faixa vazia abaixo do conteúdo em Entradas/Saídas.
27. **Sem regressão do Painel**
    Given os critérios da UX-7 e os remanescentes do MVP-7
    When a suíte roda
    Then todos continuam passando.

### HU-4 — Escopo de arquivos
28. **Só arquivos permitidos** **[inspeção]**
    Given o diff deste ticket
    When revisado
    Then só há alterações em `src/app/features/transactions/**`, `src/app/shared/nav-bar/**` e `src/app/features/dashboard/**`; a suíte completa e o `ng build` passam (os 2 warnings de budget de estilo < 8kB já aceitos podem continuar; nenhum componente passa de 8kB).

## Casos de borda
- Usuário em `/transactions` com o painel aberto e clica em `Transações` na NavBar: nada muda (mesma rota, sem `nova`); o painel continua aberto.
- Painel aberto, usuário navega para outra tela e volta: o componente é recriado e o painel começa fechado (comportamento atual).
- `nova=1` com o painel já aberto (ex.: URL editada): não reseta o formulário.
- Clique em `Cancelar` com erro na tela: o erro é limpo, o painel fecha e o foco vai ao botão.
- Transação com `transactionDate` fora do formato `YYYY-MM...`: não entra na contagem nem na soma do mês (mesma regra da UX-7).
- `type` fora de 0/1: não conta em Entradas nem em Saídas.
- Avatar com inicial acentuada (`É`): mesmas cores do critério 16.
- Viewport estreita (< 600px): o cabeçalho com `flex-wrap` pode quebrar o botão para a linha de baixo; o painel continua imediatamente depois do cabeçalho.
- Sem redirecionamento automático em 401 (decisão de todos os tickets anteriores).

## Fora de escopo
- Filtro por tipo/mês ao clicar em Entradas/Saídas no Painel (ex.: `/transactions?tipo=0&mes=2026-12`): a tela de Transações não tem filtros e isso seria funcionalidade nova.
- Fechar o painel com a tecla `Esc` e confirmação ao descartar dados preenchidos: não pedidos.
- Drawer/modal para o formulário (descartado em D1).
- Extrair o padrão de painel inline para um mixin em `_shared.scss` ou para um componente compartilhado: proibido nesta rodada; ticket de consolidação futuro, junto com o UX-11.
- Mudar o token `--mm-color-accent` ou qualquer token global.
- Categorias, Cartões e Fatura: UX-11.

## Dependências externas / bloqueios conhecidos
- UX-7 e UX-9 (`Done`, ainda não commitados): este ticket parte do working tree atual.
- **Mudança deliberada de testes:** o teste da UX-9 que eventualmente verifique o botão `+ Nova transação` oculto/desabilitado com o painel aberto deve ser atualizado para os critérios 1 e 2; testes que dependam de `.transactions-list--full` ou de `.transaction-form` ter a classe `card` também. Testes do Painel que assumam `div` em Entradas/Saídas passam a esperar `a`. A NavBar precisa navegar com o `Router` nos testes (o spec atual já usa `provideRouter(routes)`; navegar com `router.navigateByUrl` não cria componentes de página, porque a NavBar não tem `router-outlet`).
- Paralelismo com UX-11: a suíte completa pode ficar vermelha por causa do outro ticket em andamento; o dev valida os specs de Transações, NavBar e Painel, e o QA roda a suíte completa ao final.
- API local `https://localhost:7002` com CORS habilitado (ver `docs/board.md`).

## Referência visual
- `docs/design/mock-completo.pdf`, p.3 ("Transações"): lista em largura total com o botão pill `+ Nova transação` no canto superior direito; o painel inline mantém essa largura.
- `docs/design/mockup.pdf`, p.1: NavBar com CTA pill vinho e avatar circular dourado; mini-cards de resumo do Painel lado a lado com rótulo, valor e linha secundária.
