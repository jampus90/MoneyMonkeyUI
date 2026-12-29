# FE-5 — Polimento pós-QA: contraste, fluxo de caixa responsivo, foco, mensagens, alvos de toque, rolagem entre rotas, lazy loading e nota sobre saídas

## História de usuário
Como usuário do MoneyMonkey, quero que os textos secundários sejam legíveis, que o fluxo de caixa caiba na tela do celular, que o foco do teclado e as mensagens de retorno se comportem de forma previsível, que cada tela abra no topo e que eu entenda por que as Saídas de Transações e de Relatórios são diferentes, para usar o app sem esforço e sem confusão.

## Origem do ticket
Achados do QA final da entrega FE-1..FE-4 (branch `feat/relatorios-open-finance`): QA-01..QA-08, a sugestão de lazy loading e uma observação de UX sobre as Saídas. Nenhum endpoint, DTO ou enum novo: **nada em `docs/api-contract.md` muda**. Specs de referência: `fe-1-sessao-expirada.md` (guard), `fe-2-relatorios.md` (Relatórios, fluxo de caixa, seletor de mês), `fe-3-contas-open-finance.md` (Contas), `fe-4-transacoes-painel-insights.md` (Transações).

Um único dev faz o ticket inteiro. A ordem sugerida é a das seções abaixo, mas não é obrigatória.

Estado atual relevante (confirmado no código):
- `src/styles.scss`: `--mm-color-text-muted: #7d7568`, `--mm-color-bg: #f4ecdd`, `--mm-color-input-bg: #faf6ec`, `--mm-color-surface: #ffffff`, `--mm-color-accent: #a6883a`.
- `features/reports/cash-flow-chart/cash-flow-chart.component.scss`: `.cash-flow__scroll { overflow-x: auto }`, `.cash-flow__plot { min-width: calc(var(--cash-flow-months, 6) * 3rem) }`, `.cash-flow__month-balance { overflow-wrap: anywhere }`. Os testes do gráfico ficam em `features/reports/reports.component.spec.ts` (critérios 27 a 32 do FE-2).
- `features/accounts/accounts.component.scss`: `.of-on__demo { color: var(--mm-color-accent) }`.
- `features/accounts/accounts.component.ts`: `connectMessage` (seção Open Finance), `connectionsMessage` (seção Conexões) e `cardMessages` (por conexão) são independentes. Nenhuma ação limpa as mensagens das outras.
- `features/transactions/transactions.component.ts` `clearFilters()`: o botão "Limpar filtros" some (`hasActiveFilters` vira falso) e o foco vai para `<body>`. O mesmo acontece em `CategoryRulesComponent.remove()` (o `<li>` some) e em `AccountsComponent.confirmDisconnect()` (o painel de confirmação some).
- `shared/month-picker/month-picker.component.scss`: `.month-picker__button { width: 2.25rem; height: 2.25rem }` (36×36 px).
- `app.config.ts`: `provideRouter(routes)` sem opções de rolagem.
- `app.routes.ts`: todas as rotas usam `component` (import estático). O build aponta bundle inicial de cerca de 578 kB, acima do aviso de 500 kB do `angular.json`.
- `features/reports/reports.component.html`: o tile "Saídas" já mostra `inclui {{ creditCardExpense }} de faturas de cartão` quando `creditCardExpense > 0`. O toggle "Incluir parcelas de cartão" (`includeInstallments`) começa ligado.
- `features/transactions/transactions.component.html`: `.transactions-summary__hint` diz `em {mês} · transferências internas não entram`. Esse texto exato é verificado em `transactions.component.fe4.spec.ts:545` e **não deve mudar**.

## Decisões de PO
- **D1 (QA-01):** `--mm-color-text-muted` passa a ser **`#6b6458`**. Contraste: 4,98:1 sobre `#f4ecdd`, 5,42:1 sobre `#faf6ec`, 5,85:1 sobre `#ffffff`, e também ≥ 4,5:1 sobre os fundos suaves `#f6e1da` (4,65:1) e `#dcebc8` (4,67:1). A sugestão do QA (`#6e675b`) fica em 4,45:1 sobre esses fundos suaves, por isso foi escolhido um tom um pouco mais escuro. Nenhum teste atual confere a cor computada do token muted: busquei `rgb(125, 117, 104)` e `7d7568` em `src/**/*.spec.ts` e não há ocorrência. Os testes que conferem cor computada (`categories.component.spec.ts`, `credit-cards.component.spec.ts`, `credit-card-detail.component.spec.ts`, `dashboard.component.spec.ts`, `transactions.component.spec.ts`, `nav-bar.component.spec.ts`) usam `income`, `income-soft`, `expense-soft`, `primary`, `primary-dark`, `surface`, `text`, `accent` e as cores das bandeiras. Nenhum desses tokens muda neste ticket.
- **D2 (QA-03):** `--mm-color-accent` **não muda**, porque `nav-bar.component.spec.ts:255/265` confere `rgb(166, 136, 58)` como fundo. É criado o token novo **`--mm-color-accent-text: #765f22`** (6,12:1 sobre branco, 5,21:1 sobre `bg`), usado para texto na cor de destaque. `.of-on__demo` passa a usá-lo.
- **D3 (QA-02):** o gráfico de fluxo de caixa **nunca** rola na horizontal. As barras ocupam 100% da largura disponível. Embaixo delas fica um eixo só com a abreviação do mês (`aria-hidden="true"`, alinhado às barras). Os resultados por mês (`.cash-flow__month`, com abreviação e valor assinado) saem do alinhamento com as barras e viram uma grade responsiva abaixo do eixo (sugestão: `repeat(auto-fill, minmax(9rem, 1fr))`), com cada valor em uma linha só (`white-space: nowrap`) e sem `overflow-wrap: anywhere`. Assim o mesmo layout serve para 6 e 12 meses, em 375 px e na meia coluna do desktop, sem breakpoint por quantidade de meses. O texto de cada `.cash-flow__month` continua sendo `"<abrev> <valor assinado>"` (critério 29 do FE-2 continua valendo sem alteração).
- **D4 (QA-06):** a tabela "Ver dados em tabela" fica compacta: fonte 0,75rem, padding horizontal das células ≤ 0,375rem, cabeçalhos do `thead` com quebra de linha permitida (`white-space: normal`) e células de valor sem quebra (`nowrap`). Na largura de conteúdo da meia coluna em 1440 px (cerca de 498 px), ela cabe sem rolagem. Se ainda assim não couber, em larguras menores, o wrapper `.cash-flow__table-wrapper` rola na horizontal e é acessível por teclado: `tabindex="0"`, `role="region"` e `aria-label="Tabela de fluxo de caixa"`.
- **D5 (QA-04), destino do foco:**
  - Transações, "Limpar filtros": foco no campo de busca `#filterSearch`.
  - Contas, remover regra de categoria com sucesso (inclusive 404): foco no botão "Remover" da regra **seguinte**. Se não houver seguinte, vai para o da **anterior**. Se a lista ficar vazia, vai para o botão "+ Nova regra". Em caso de erro (não 404), o foco fica no próprio botão "Remover" da regra, que continua na tela.
  - Contas, confirmar desconexão com sucesso (inclusive 404): foco no título `h2#connections-title` ("Conexões"), que recebe `tabindex="-1"`. Em caso de erro, o foco fica no painel de confirmação, que continua aberto, sem mudança em relação ao FE-3.
- **D6 (QA-05):** na tela Contas, **iniciar** qualquer ação que muda dados limpa **todas** as mensagens de retorno anteriores (`connectMessage`, `connectionsMessage` e todas as `cardMessages`) antes de a própria ação definir a sua. As ações são: Conectar banco, Reconectar, Sincronizar e Confirmar desconexão. Abrir ou cancelar a confirmação de desconexão e abrir ou cancelar o painel do Fake **não** limpam mensagens. `disconnectError` continua com o comportamento do FE-3.
- **D7 (QA-07):** as setas do seletor de mês passam a ter alvo de no mínimo **44×44 px**. O visual circular pode ser mantido.
- **D8 (QA-08):** `provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' }))`. Toda navegação abre a tela no topo. Foi escolhido `'top'` e não `'enabled'` para ter um comportamento previsível também no "voltar".
- **D9 (lazy loading):** `/reports` e `/accounts` passam a usar `loadComponent: () => import(...).then(m => m.XComponent)` e mantêm `canActivate: [authGuard]`. As demais rotas continuam com `component`, e estender o lazy loading para elas está fora do escopo. `angular.json` (budgets) e `package.json` **não** mudam.
- **D10 (Saídas: Transações x Relatórios):**
  - Relatórios: quando `includeInstallments === true`, o tile "Saídas" mostra `<p class="summary-tile__scope">Inclui parcelas de cartão</p>`. Quando o toggle está desligado, o elemento não existe. A nota `inclui R$ X de faturas de cartão` continua como está.
  - Transações: o resumo ganha um elemento **novo** `<span class="transactions-summary__scope">Não inclui faturas de cartão</span>` dentro de `.transactions-summary__aside`, separado de `.transactions-summary__hint`, para não mudar o texto verificado no FE-4.
  - Os dois textos são visíveis, e não tooltip, porque o app não tem componente de tooltip acessível.

## Critérios de aceite (Given/When/Then)
Os critérios marcados com **[inspeção]** são verificados pelo QA no navegador (Claude in Chrome ou DevTools) e não exigem teste automatizado. O critério marcado com **[build]** é verificado pela saída de `npm run build`. Todos os outros exigem teste Jasmine/Karma.

### A. Contraste (QA-01, QA-03)
1. Dado o app carregado com `src/styles.scss`, quando um teste lê `getComputedStyle(document.documentElement).getPropertyValue('--mm-color-text-muted').trim()`, então o valor é `#6b6458`. O mesmo vale para `--mm-color-accent-text`, que deve ser `#765f22`. Teste novo em `src/app/design-tokens.spec.ts`.
2. Dada a tela Contas com `status.provider === OpenFinanceProviderType.Fake` e `enabled === true`, quando ela é renderizada, então `getComputedStyle(.of-on__demo).color` é `rgb(118, 95, 34)` e o texto continua `Modo de demonstração: os bancos e transações são fictícios.`
3. Dado o teste de `nav-bar.component.spec.ts`, quando a suíte roda, então ele continua passando sem alteração, o que comprova que `--mm-color-accent` (`rgb(166, 136, 58)`) não mudou.
4. **[inspeção]** Em `/transactions`, `/reports`, `/accounts` e `/dashboard`, todo texto que usa `--mm-color-text-muted` tem contraste ≥ 4,5:1 sobre o fundo onde aparece (bg, input-bg, surface, income-soft, expense-soft). A verificação é feita com o DevTools (Contrast ratio) em pelo menos um elemento muted de cada tela.

### B. Fluxo de caixa responsivo (QA-02)
5. Dado o fluxo de caixa carregado com 12 meses (seletor em 12) e o host `app-cash-flow-chart` com `style.width = '303px'` (largura de conteúdo do card em 375 px), quando o layout é calculado, então `host.scrollWidth <= host.clientWidth` e nenhum elemento descendente tem `getComputedStyle(el).overflowX` igual a `auto` ou `scroll`, exceto o `.cash-flow__table-wrapper` (D4).
6. Dado o mesmo cenário do critério 5, quando se leem os `.cash-flow__month-balance`, então `getComputedStyle(el).whiteSpace === 'nowrap'`, `overflowWrap !== 'anywhere'` e, para cada `.cash-flow__month`, `el.scrollWidth <= el.clientWidth`, ou seja, nenhum valor é cortado nem quebrado.
7. Dado o mesmo cenário com 6 meses e o host com `style.width = '498px'` (meia coluna em 1440 px), quando o layout é calculado, então valem as mesmas condições dos critérios 5 e 6.
8. Dado o fluxo de caixa carregado, quando é renderizado, então existe um eixo com uma abreviação de mês por par de barras (`.cash-flow__axis-label`, na mesma ordem de `.cash-flow__month`), dentro de um contêiner com `aria-hidden="true"`. Os testes existentes do FE-2 (critérios 27 a 32: query dos meses, alturas das barras, texto `jul + R$ 1.560,00`, tabela, empty-state, erro) continuam passando **sem alteração de expectativa**.
9. **[inspeção]** Em 375 px com 6 e com 12 meses, o card "Fluxo de caixa" não rola na horizontal, os valores não quebram no meio e a página não ganha rolagem horizontal. Em 1440 px o gráfico ocupa a meia coluna e as abreviações do eixo ficam alinhadas sob os pares de barras.

### C. Tabela do fluxo de caixa (QA-06)
10. Dado o fluxo de caixa com 6 meses, o `<details>` aberto (`details.open = true`) e o host com `style.width = '498px'`, quando o layout é calculado, então `table.scrollWidth <= .cash-flow__table-wrapper.clientWidth` e o texto do último `thead th` é `Resultado acumulado`.
11. Dado o mesmo cenário, quando se leem os estilos, então os `thead th` têm `whiteSpace` diferente de `nowrap`, os `tbody td` têm `whiteSpace === 'nowrap'` e o `font-size` computado da tabela é `12px`.
12. Dado o fluxo de caixa carregado, quando é renderizado, então `.cash-flow__table-wrapper` tem `tabindex="0"`, `role="region"` e `aria-label="Tabela de fluxo de caixa"`, e mantém `overflow-x: auto`.
13. **[inspeção]** Em 1440 px, com "Ver dados em tabela" aberto, a coluna "Resultado acumulado" aparece inteira, com cabeçalho legível e valores sem corte.

### D. Foco após ações que removem o controle (QA-04)
14. Dado `/transactions` com algum filtro ativo (o botão "Limpar filtros" visível), quando o usuário clica em "Limpar filtros", então, após `fixture.detectChanges()`, `document.activeElement` é `#filterSearch`.
15. Dado `CategoryRulesComponent` com as regras A, B e C, quando a remoção de B termina com 204, então `document.activeElement` é o botão `.rule__remove` de C.
16. Dado o mesmo componente com as regras A e B, quando a remoção de B (a última) termina com 204, então o foco vai para o `.rule__remove` de A. Quando a remoção de A, agora a única regra, termina com 404, então o foco vai para o botão "+ Nova regra" (`.rules__new`).
17. Dado `CategoryRulesComponent`, quando `DELETE` de uma regra falha com 500, então a regra continua na lista e `document.activeElement` é o próprio `.rule__remove` dessa regra.
18. Dada a tela Contas com a confirmação de desconexão aberta, quando "Confirmar desconexão" termina com 204, e também no caso de 404, então `document.activeElement` é `h2#connections-title`, que tem `tabindex="-1"`.
19. **[inspeção]** Nos três fluxos (critérios 14 a 18), usando só o teclado, o próximo `Tab` continua a partir do elemento focado e não do início da página.

### E. Mensagens de retorno em Contas (QA-05)
20. Dada a tela Contas mostrando `connectionsMessage` (`"Banco Aurora (fictício) foi desconectado."`), quando o usuário inicia "Conectar banco", então `.connections__message` deixa de existir antes da resposta de `connect-token`.
21. Dada a tela Contas mostrando `connectMessage` (`"Banco Aurora (fictício) conectado."`), quando "Confirmar desconexão" de outra conexão termina com 204, então `.connect-message` não existe e `.connections__message` mostra apenas `"<instituição> foi desconectado."`. Esse é o cenário exato do QA-05.
22. Dada a tela Contas com `connectMessage` e uma `cardMessages` na conexão X, quando o usuário clica "Sincronizar" na conexão Y, então `.connect-message` e a mensagem do card X deixam de existir, e ao fim do sync só o card Y mostra mensagem.
23. Dada a tela Contas com qualquer mensagem visível, quando o usuário apenas abre e cancela a confirmação de desconexão, ou abre e cancela o painel do Fake, então as mensagens continuam visíveis.
24. Os testes existentes de `accounts.component.spec.ts` (critérios 12 a 31 do FE-3 e contratos O3, O4, O7 e BE-3) continuam passando. Só podem mudar as expectativas que dependiam de uma mensagem antiga persistir após uma nova ação, e o dev deve listar no relatório final qualquer teste que tenha precisado mudar.

### F. Seletor de mês (QA-07)
25. Dado `MonthPickerComponent` renderizado, quando se mede `getBoundingClientRect()` de cada `.month-picker__button` (anterior e próximo), então `width >= 44` e `height >= 44`.
26. **[inspeção]** Em 375 px, o seletor de mês cabe na linha em `/reports`, `/transactions` e `/dashboard`, sem rolagem horizontal da página, e as setas continuam visualmente centradas no rótulo.

### G. Rolagem entre rotas (QA-08)
27. Dado o `appConfig` exportado de `app.config.ts`, quando um teste configura o `TestBed` com `appConfig.providers` (mais `provideHttpClientTesting()`), espiona `ViewportScroller.scrollToPosition` e navega de `/login` para `/login?x=1` (ou outra navegação sem guard), então `scrollToPosition` é chamado com `[0, 0]`. Se o `RouterScroller` não for ativado no `TestBed`, o dev registra isso no relatório e o critério passa a valer só como **[inspeção]** (critério 28).
28. **[inspeção]** Com o usuário logado, rolar `/reports` até o fim e clicar em "Contas" na NavBar abre `/accounts` no topo (`window.scrollY === 0`). O mesmo acontece de `/transactions` para `/dashboard`.

### H. Lazy loading de /reports e /accounts
29. Dado `routes` de `app.routes.ts`, quando se inspecionam as rotas `reports` e `accounts`, então cada uma tem `loadComponent` (função), não tem `component` e tem `canActivate` contendo `authGuard`. Além disso, `await route.loadComponent!()` resolve para `ReportsComponent` e `AccountsComponent`, respectivamente.
30. Dado `app.routes.spec.ts`, quando a suíte roda, então os testes FE-1 26 a 30 continuam passando para `/reports` e `/accounts`: sem token vai para `/login?returnUrl`, com token expirado mostra o aviso e, com token válido, `harness.navigateByUrl(url, component)` resolve para a instância do componente. O teste "toda rota exceto `''` e `login` tem authGuard" continua passando sem alteração. Testes que inspecionavam `route.component` dessas duas rotas, se houver, passam a inspecionar `loadComponent`.
31. Dado `app.routes.ts`, quando lido, então não há `import` estático de `ReportsComponent` nem de `AccountsComponent`.
32. **[build]** `npm run build` termina sem erro, gera chunks lazy separados para Relatórios e Contas, e o "Initial total" fica abaixo do bundle inicial atual (cerca de 578 kB). O ideal é ficar abaixo do aviso de 500 kB. Se continuar acima, o dev registra o valor no relatório, sem alterar os budgets.

### I. Nota sobre Saídas (Transações x Relatórios)
33. Dado `/reports` com o resumo carregado e `includeInstallments === true` (padrão), quando é renderizado, então o tile "Saídas" contém `.summary-tile__scope` com o texto exato `Inclui parcelas de cartão`.
34. Dado `/reports` com o resumo carregado, quando o usuário desmarca "Incluir parcelas de cartão" e o resumo recarrega, então `.summary-tile__scope` não existe. A nota `inclui R$ X de faturas de cartão` segue a regra atual (`creditCardExpense > 0`).
35. Dado `/transactions` com a lista do mês carregada, quando o resumo é renderizado, então `.transactions-summary__aside` contém `.transactions-summary__scope` com o texto exato `Não inclui faturas de cartão`, e `.transactions-summary__hint` continua com o texto do FE-4 (`em <mês> · transferências internas não entram`).
36. **[inspeção]** As duas notas usam o estilo de texto secundário (`--mm-color-text-muted`, ≥ 4,5:1) e, em 375 px, não quebram o layout do tile nem do resumo.

### J. Regressão
37. `npx ng test --watch=false --browsers=ChromeHeadless` passa com 0 falhas. Nenhum teste existente é removido. Testes alterados devem ser listados no relatório do dev com o motivo.

## Casos de borda
- Fluxo de caixa com valores de 6 dígitos (ex.: `− R$ 114.420,10`): os critérios 6 e 7 valem também com esse valor. O QA deve incluir esse caso em pelo menos um teste.
- Fluxo de caixa vazio (todos os meses zerados): continua mostrando o empty-state do FE-2. Sem eixo, sem grade e sem tabela.
- "Limpar filtros" disparado enquanto a lista recarrega: o foco vai para `#filterSearch` mesmo com "Carregando...".
- Remover regra enquanto outra remoção está em andamento: o foco é calculado a partir da lista **após** a remoção que terminou.
- Desconectar a última conexão: a lista mostra "Nenhum banco conectado." e o foco continua no `h2#connections-title`.
- Duas sincronizações simultâneas em cards diferentes: iniciar a segunda limpa a mensagem da primeira, se ela já existir. A mensagem da primeira, quando chegar, aparece normalmente no card dela, porque a regra D6 limpa só no **início** de cada ação.
- Navegação com `returnUrl` após o login: a página abre no topo (D8).

## Fora de escopo
- Mudar `--mm-color-accent`, `--mm-color-primary` ou qualquer outro token além de `--mm-color-text-muted` e do novo `--mm-color-accent-text`.
- Lazy loading das demais rotas, preloading strategy e mudança de budgets.
- Tooltip interativo e componente de tooltip.
- Abreviação numérica dos valores, como "1,6 mil". D3 resolve com layout, sem mudar o formato do valor.
- Qualquer mudança em API, models, services ou `docs/api-contract.md`.
- Atualizar `docs/board.md`, que é responsabilidade do orquestrador.

## Arquivos permitidos
Criar ou alterar **somente**:
- `src/styles.scss` (só `--mm-color-text-muted` e o novo `--mm-color-accent-text`)
- `src/app/design-tokens.spec.ts` (novo)
- `src/app/app.config.ts` e `src/app/app.config.spec.ts` (novo)
- `src/app/app.routes.ts` e `src/app/app.routes.spec.ts`
- `src/app/shared/month-picker/month-picker.component.scss` e `month-picker.component.spec.ts` (`.html`/`.ts` só se o alvo de 44 px exigir)
- `src/app/features/reports/cash-flow-chart/cash-flow-chart.component.{html,scss,ts}` e `cash-flow-chart.component.spec.ts` (novo, opcional)
- `src/app/features/reports/reports.component.{html,scss,spec.ts}` (`.ts` só se necessário)
- `src/app/features/accounts/accounts.component.{html,scss,ts,spec.ts}`
- `src/app/features/accounts/category-rules/category-rules.component.{html,ts,spec.ts}`
- `src/app/features/transactions/transactions.component.{html,scss,ts}`, `transactions.component.spec.ts` e `transactions.component.fe4.spec.ts`

**Proibido:** `angular.json`, `package.json`/lockfile, `docs/api-contract.md`, `docs/board.md`, `src/app/core/**` (models, services, guards, interceptors, utils), `src/styles/_shared.scss`, `shared/nav-bar/**`, `features/dashboard/**`, `features/categories/**`, `features/credit-cards/**`, `features/login/**`, `features/accounts/account-balances/**`, `features/accounts/fake-connect-panel/**`, `features/reports/card-commitment/**`.

## Dependências externas / bloqueios conhecidos
- Nenhuma dependência de backend. Todos os critérios automatizados usam `HttpTestingController`.
- Os critérios de layout (5 a 7 e 10 a 11) medem dimensões no Karma (ChromeHeadless). Eles dependem de o tamanho do host ser fixado no teste e não da viewport. Se a fonte do sistema no CI variar, o dev pode usar margem de 1 px na comparação (`<=` com `+ 1`).
