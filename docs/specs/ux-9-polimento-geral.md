# UX-9 — Polimento geral: título da aba, Transações (tipo, totais, formulário sob demanda), Categorias (badge de tipo), selects e NavBar com CTA e usuário

## História de usuário
Como usuário do MoneyMonkey, quero que a aba do navegador mostre o nome certo do app, que a lista de Transações mostre visualmente o tipo de cada lançamento e os totais, que o formulário só ocupe espaço quando eu quiser lançar algo, que o tipo de cada categoria seja legível e que eu possa criar uma transação de qualquer tela pela barra de navegação, para usar o app com menos esforço e menos ambiguidade.

## Origem do ticket
Revisão visual de 2026-12-28 (UI rodando contra a API real, desktop ~1568px). Achados cobertos: #10 (título da aba "MonkeyMoneyUi"), #11 (marcador igual para todos os tipos, sem divisórias, sem totais), #12 (formulário sempre aberto ocupando metade da tela), #13 (opção "Selecione" habilitada, achado antigo #11 de `docs/design/ux-review-2026-08-03.md`), #14 (tipo da categoria em texto colorido pequeno), #15 (NavBar sem CTA e sem usuário), #16 (logo/mascote placeholder, opcional). Ticket executado **em paralelo** com UX-7 e UX-8.

## Arquivos permitidos
Somente:

- `src/app/features/transactions/**` (`transactions.component.ts|.html|.scss|.spec.ts`)
- `src/app/features/categories/**` (`categories.component.ts|.html|.scss|.spec.ts`)
- `src/app/features/login/**` (somente para o item opcional do mascote, HU-7)
- `src/app/shared/nav-bar/**` (`nav-bar.component.ts|.html|.scss|.spec.ts`)
- `src/index.html`
- `src/styles.scss`
- `src/styles/_shared.scss`

**Somente leitura:** `src/app/core/services/*.ts` (inclusive `AuthService.getFirstName()`, que já existe), `src/app/core/models/*.ts`.

**Regras para arquivos globais (usados por todas as telas, inclusive as de UX-7/UX-8):**
- `src/styles/_shared.scss`: **somente adições** (novos mixins). Nenhum mixin existente (`mm-card-base`, `mm-form-stack`, `mm-field-group`, `mm-form-field-input`, `mm-field-error`, `mm-page-shell`, `mm-card-width`, `mm-pill-button`) pode ter assinatura, parâmetros padrão ou propriedades alterados.
- `src/styles.scss`: **somente adições** de tokens em `:root`. Nenhum token existente e nenhuma regra de `html`/`body` pode mudar de valor.
- UX-7 e UX-8 não consomem o que for adicionado aqui nesta rodada; a consolidação vem depois.

Proibido: `features/dashboard/**`, `features/credit-cards/**`, services, models, `app.routes.ts`, `app.config.ts`, `app.component.*`.

## Endpoints/DTOs envolvidos
Nenhum endpoint, DTO ou método novo. Referência: `docs/api-contract.md`.

- **`GET /api/transaction`** / **`POST /api/transaction`** (`TransactionService`): `TransactionResponse { transactionId, transactionName, value, type: TransactionType, paymentMethod?, categoryId?, transactionDate? }`, `TransactionRequest` inalterado.
- **`GET /api/category`** / **`POST /api/category`** (`CategoryService`): `CategoryResponse { categoryId, name, type: TransactionType }`.
- **`LoginResponse.firstName`**: já persistido por `AuthService` desde o MVP-7 (chave `auth_first_name`) e exposto por `AuthService.getFirstName(): string | null`. A NavBar só **lê**; `AuthService` não muda.
- **`TransactionType`** trafega como **número**: `Entrada = 0`, `Saida = 1`.

## Decisão de PO: formulário de Transações sob demanda (achado #12)
Opções avaliadas:
- **(A) Manter duas colunas sempre visíveis, só melhorando a hierarquia.** O formulário continua tomando ~40% da largura em desktop o tempo todo, inclusive quando o usuário só quer consultar.
- **(B) Botão "+ Nova transação" que revela o formulário.** A lista ocupa a largura toda por padrão; o formulário aparece sob demanda.

**Decisão: (B).** Motivos: (1) o mock de Transações (`mock-completo.pdf` p.3) mostra a lista em largura total com um botão pill "+ Nova transação" no canto superior direito e nenhum formulário fixo; (2) o uso mais frequente da tela é consultar; (3) a NavBar ganha um CTA "+ Nova transação" (HU-6) que precisa abrir o formulário diretamente, e isso só faz sentido se o formulário tiver um estado fechado.

Comportamento:
- Estado inicial: formulário **fechado**; `.transactions-list` ocupa a largura total do `mm-page-shell` em desktop (`grid-column: 1 / -1`, regra local em `transactions.component.scss`).
- No cabeçalho da lista, à direita do título `Transações`, um botão `+ Nova transação` (`type="button"`, estilo pill vinho, `aria-expanded` refletindo o estado e `aria-controls` apontando para o `id` do card do formulário).
- Ao abrir: o card do formulário aparece na coluna da direita em desktop (layout de 2 colunas atual) ou abaixo do cabeçalho da lista em < 960px, e o foco vai para o input `#transactionName`. Enquanto aberto, o botão do cabeçalho fica oculto ou desabilitado.
- O card do formulário ganha um botão secundário `Cancelar` (`type="button"`) que fecha e reseta o formulário.
- Após **criar com sucesso**: a transação entra na lista (comportamento atual), o formulário é resetado **e fechado**.
- Com **erro** de criação: o formulário continua aberto, com a mensagem de erro atual.
- **Abertura via URL:** se a rota tiver o query param `nova=1` (vindo do CTA da NavBar), o formulário abre. O componente reage a mudanças de `ActivatedRoute.queryParamMap` (não só ao snapshot), para que o CTA funcione mesmo com o usuário já em `/transactions`. Ao fechar (Cancelar ou sucesso), o componente remove o param com `router.navigate([], { relativeTo: route, queryParams: { nova: null }, queryParamsHandling: 'merge', replaceUrl: true })`, para que um novo clique no CTA volte a disparar a abertura.

## Abordagem técnica (demais decisões)

### Título da aba (achado #10)
`src/index.html`: `<title>MoneyMonkey</title>` e `<html lang="pt-BR">` (hoje `lang="en"`; ajuda leitores de tela e a hifenização, e a mudança é pequena).

### Transações: marcador por tipo, divisórias e totais (achado #11)
- `.transaction-item__avatar` ganha modificador `--entrada` (fundo `#dcebc8`) ou `--saida` (fundo `#f6e1da`) conforme `type`. São as mesmas cores definidas na UX-7 para o Painel.
- Divisória `border-bottom: 1px solid var(--mm-color-border)` entre itens (todos exceto o último), com padding vertical ≈ `0.75rem` no lugar do `gap` da lista.
- **Resumo de totais** `.transactions-summary` entre o cabeçalho e a lista, com dois blocos:
  - `Entradas` → `+ {soma de value das Entrada | currency:'BRL'}`, cor `#4b6b30`;
  - `Saídas` → `− {soma de value das Saida | currency:'BRL'}` (U+2212), cor `var(--mm-color-primary-dark)`.
  Calculado client-side sobre **todas** as transações carregadas (o contrato não tem filtro de período), por getters do componente; recalcula sozinho quando uma transação criada entra na lista. Rótulo auxiliar pequeno: `todas as transações`. Só é renderizado quando a lista tem ao menos 1 transação (não aparece em loading, erro ou vazio).

### Selects com "Selecione" desabilitada (achado #13)
Em `transactions.component.html` (`#type`) e `categories.component.html` (`#type`): `<option [ngValue]="null" disabled>Selecione</option>`. As opções `Não informado`/`Nenhuma` dos campos **opcionais** (`paymentMethod`, `categoryId`) continuam habilitadas, porque são escolhas válidas. A opção de bandeira em Cartões é tratada pelo UX-8.

### Categorias: tipo como badge e divisórias (achado #14)
`.category-item__type` vira um pill: `display: inline-block`, `border-radius: var(--mm-radius-pill)`, `font-size: 0.75rem`, `font-weight: 600`, `padding` ≈ `0.25rem 0.625rem`. Mantêm-se as classes modificadoras atuais: `--positive` (Entrada) com fundo `#dcebc8` e texto `#4b6b30` (contraste ≈ 4.9:1) e `--negative` (Saída) com fundo `#f6e1da` e texto `var(--mm-color-primary-dark)` (≈ 9.9:1). O texto continua `Entrada`/`Saída` (rótulos atuais). Divisórias entre itens iguais às de Transações.

### NavBar: CTA e usuário (achado #15)
- Entre os links e o `Sair`: link `<a class="nav-bar__cta" routerLink="/transactions" [queryParams]="{ nova: 1 }">+ Nova transação</a>`, em estilo pill vinho (fundo `var(--mm-color-primary)`, texto branco, hover `--mm-color-primary-dark`, `focus-visible` com outline).
- Bloco de usuário `.nav-bar__user` ao lado do `Sair`: avatar circular `.nav-bar__avatar` (`aria-hidden="true"`, ~2rem, fundo `var(--mm-color-accent)`, texto branco) com a **inicial maiúscula** do primeiro nome, seguido do nome `.nav-bar__user-name`. Abaixo de 960px, o nome pode ser ocultado visualmente (o avatar fica).
- O nome vem de `AuthService.getFirstName()` lido por **getter** (não guardado no construtor), para refletir a sessão atual.
- `getFirstName()` nulo ou vazio (sessão anterior ao MVP-7): `.nav-bar__user` não é renderizado; CTA e `Sair` continuam.
- Nome com espaços nas pontas: aplicar `trim()` antes de exibir e de extrair a inicial.

### Mixins/tokens novos (opcional, aditivo)
Se o dev quiser evitar duplicar estilos entre Transações e Categorias, pode criar em `_shared.scss` mixins **novos** (ex. `mm-list-divider`, `mm-type-pill`) e/ou tokens **novos** em `styles.scss` (ex. `--mm-color-income: #4b6b30`, `--mm-color-income-soft: #dcebc8`, `--mm-color-expense-soft: #f6e1da`), usados só pelos arquivos deste ticket.

### Logo/mascote (achado #16, Could)
Opcional e de baixa prioridade. Se feito: trocar as bolinhas sólidas `.nav-bar__logo` e `.login-brand__mascot` por um SVG **inline** simples (ex. rosto de macaco com círculos nas cores `--mm-color-accent`/`--mm-color-text`), com `aria-hidden="true"`, sem arquivos externos e sem fontes/ícones de terceiros. O mascote do Painel (`dashboard`) é do UX-7 e não entra aqui.

## Critérios de aceite (Given/When/Then)
Testáveis em Jasmine/Karma, exceto os marcados **[inspeção]** (verificados pelo QA no arquivo/SCSS e visualmente em ~1568px; o Karma usa 800px de largura por padrão).

### HU-1 — Aba do navegador
1. **Título e idioma** **[inspeção]**
   Given `src/index.html`
   When inspecionado
   Then contém `<title>MoneyMonkey</title>` e `<html lang="pt-BR">`, e a string `MonkeyMoneyUi` não aparece mais no arquivo.

### HU-2 — Lista de Transações
2. **Marcador por tipo**
   Given `GET /api/transaction` retorna uma `TransactionType.Entrada` e uma `TransactionType.Saida`
   When a lista é renderizada
   Then o `.transaction-item__avatar` da primeira tem a classe `transaction-item__avatar--entrada` e `background-color` computado `rgb(220, 235, 200)`, e o da segunda tem `--saida` e `rgb(246, 225, 218)`.
3. **Divisórias**
   Given 3 transações
   When a lista é renderizada
   Then os 2 primeiros `.transaction-item` têm `border-bottom-style` computado `solid` e o último `none`.
4. **Totais de entradas e saídas**
   Given transações Entrada 500 e 1000.50, e Saida 120 e 30
   When a lista é renderizada
   Then `.transactions-summary` exibe `Entradas` com `+ R$ 1.500,50` e `Saídas` com `− R$ 150,00` (U+2212)
   And a cor computada do total de entradas é `rgb(75, 107, 48)`.
5. **Totais atualizam após criar**
   Given os totais do critério 4 e o formulário aberto
   When o usuário cria com sucesso uma Saida de 50 (resposta `200` do `POST /api/transaction`)
   Then `Saídas` passa a exibir `− R$ 200,00`, sem nova chamada a `GET /api/transaction`.
6. **Totais ocultos fora do estado com dados**
   Given a lista está carregando, falhou ou veio vazia
   When a tela renderiza
   Then `.transactions-summary` não existe no DOM.
7. **Totais com só um tipo**
   Given só existem transações Entrada
   When a lista é renderizada
   Then `Saídas` exibe `− R$ 0,00`.

### HU-3 — Formulário de Transações sob demanda
8. **Fechado por padrão**
   Given o usuário acessa `/transactions` sem query params
   When a tela renderiza
   Then o card do formulário (`.transaction-form`) não existe no DOM e existe um botão `+ Nova transação` no cabeçalho da lista com `aria-expanded="false"`.
9. **Abrir pelo botão**
   Given o formulário fechado
   When o usuário clica em `+ Nova transação`
   Then `.transaction-form` é renderizado com `id` igual ao `aria-controls` do botão, e `document.activeElement` é o input `#transactionName`.
10. **Cancelar**
    Given o formulário aberto com `transactionName` preenchido
    When o usuário clica em `Cancelar`
    Then o formulário é fechado, nenhum `POST /api/transaction` é feito e, ao reabrir, `transactionName` está vazio.
11. **Fecha após sucesso**
    Given o formulário aberto e válido
    When o `POST /api/transaction` responde `200`
    Then a transação aparece no topo da lista, o formulário é fechado e resetado.
12. **Permanece aberto em erro**
    Given o formulário aberto e válido
    When o `POST /api/transaction` responde `400` ou erro de rede
    Then o formulário continua aberto, com os dados preenchidos, e exibe a mensagem de erro atual (`role="alert"`).
13. **Abre via query param**
    Given o usuário acessa `/transactions?nova=1`
    When a tela renderiza
    Then o formulário está aberto.
14. **Reage a mudança de query param na mesma rota**
    Given o usuário está em `/transactions` com o formulário fechado
    When `queryParamMap` emite `nova=1` (simulado no teste)
    Then o formulário abre sem recriar o componente.
15. **Remove o query param ao fechar**
    Given o formulário aberto via `nova=1`
    When ele é fechado por `Cancelar` ou por sucesso
    Then `Router.navigate` é chamado com `queryParams: { nova: null }` e `replaceUrl: true`.
16. **Lista em largura total com o formulário fechado** **[inspeção]**
    Given viewport ≥ 960px e formulário fechado
    When a tela renderiza
    Then `.transactions-list` ocupa as duas colunas do `mm-page-shell` (`grid-column: 1 / -1`); com o formulário aberto, volta ao layout de duas colunas lista + formulário.
17. **Validações e payload sem regressão**
    Given os cenários de validação e envio do MVP-2, MVP-6 e UX-2 (nome obrigatório e ≤ 100, `value > 0`, `type` obrigatório, `categoryId`/`paymentMethod`/`transactionDate` opcionais, enums como número)
    When a suíte roda com o formulário aberto antes de cada interação
    Then todos continuam passando.

### HU-4 — Selects
18. **"Selecione" desabilitada em Transações e Categorias**
    Given o formulário de Transações aberto e o formulário de Categorias
    When o `<select id="type">` de cada um é renderizado
    Then a opção `Selecione` tem `disabled === true` e é a selecionada enquanto o controle vale `null`.
19. **Validação de tipo inalterada**
    Given o usuário submete sem escolher o tipo
    When `onSubmit()` roda
    Then nenhum `POST` é feito e a mensagem `Tipo é obrigatório` aparece (nas duas telas).
20. **Opções opcionais continuam habilitadas**
    Given o formulário de Transações aberto
    When `#paymentMethod` e `#category` são renderizados
    Then as opções `Não informado` e `Nenhuma` têm `disabled === false`.

### HU-5 — Categorias
21. **Tipo como pill**
    Given uma categoria `TransactionType.Entrada` e outra `TransactionType.Saida`
    When a lista é renderizada
    Then cada `.category-item__type` exibe `Entrada`/`Saída`, mantém a classe `--positive`/`--negative`, e tem `display` computado `inline-block`, `font-size` 12px, `font-weight` 600 e `border-radius` ≥ 999px
    And o `background-color` computado é `rgb(220, 235, 200)` na Entrada e `rgb(246, 225, 218)` na Saída.
22. **Divisórias em Categorias**
    Given 3 categorias
    When a lista é renderizada
    Then os 2 primeiros `.category-item` têm `border-bottom-style` `solid` e o último `none`.

### HU-6 — NavBar
23. **CTA "+ Nova transação"**
    Given a NavBar renderizada
    When inspecionada
    Then existe `a.nav-bar__cta` com texto `+ Nova transação` cujo `href` é `/transactions?nova=1`, posicionado depois dos links de navegação e antes do bloco de usuário/`Sair`.
24. **CTA em estilo pill vinho**
    Given a NavBar renderizada
    When o estilo de `.nav-bar__cta` é computado
    Then `background-color` é `rgb(124, 34, 66)` (`--mm-color-primary`), `color` é `rgb(255, 255, 255)` e `border-radius` ≥ 999px.
25. **Usuário com inicial e nome**
    Given `AuthService.getFirstName()` retorna `'ana'`
    When a NavBar renderiza
    Then `.nav-bar__avatar` exibe `A` e tem `aria-hidden="true"`, e `.nav-bar__user-name` exibe `ana`.
26. **Sem nome persistido**
    Given `AuthService.getFirstName()` retorna `null` ou `'   '`
    When a NavBar renderiza
    Then `.nav-bar__user` não existe no DOM, e o CTA e o botão `Sair` continuam presentes.
27. **Nome lido a cada renderização**
    Given a NavBar já foi criada com `getFirstName()` retornando `null`
    When `getFirstName()` passa a retornar `'Bruno'` e a detecção de mudanças roda
    Then `.nav-bar__avatar` exibe `B` (getter, sem cache no construtor).
28. **Links e logout sem regressão**
    Given os critérios da UX-3 e MVP-7 para a NavBar (`Painel`, `Transações`, `Categorias`, `Cartões` com `routerLinkActive`; `Sair` chama `AuthService.logout()` e navega para `/login`)
    When a suíte roda
    Then todos continuam passando.

### HU-7 — Arquivos globais e mascote
29. **`_shared.scss` e `styles.scss` só com adições** **[inspeção]**
    Given o diff deste ticket em `src/styles/_shared.scss` e `src/styles.scss`
    When revisado
    Then só há linhas adicionadas (mixins/tokens novos); nenhum mixin, token ou regra existente foi alterado ou removido, e a suíte de Login, Cartões, Fatura e Painel continua passando.
30. **(Could) Mascote em SVG inline** **[inspeção]**
    Given o dev optou por implementar o item #16
    When `nav-bar.component.html`/`login.component.html` são inspecionados
    Then `.nav-bar__logo`/`.login-brand__mascot` contêm um `<svg>` inline com `aria-hidden="true"`, sem `<img>`, `url(...)` ou recurso externo. Se o item não for implementado, este critério é dispensado.

## Casos de borda
- Soma de valores decimais (`0.1 + 0.2`): o `CurrencyPipe` arredonda para 2 casas na exibição; não é preciso arredondamento extra.
- `type` fora de 0/1 (dado inesperado): o item não recebe modificador de marcador (fica com o fundo base atual) e não entra em nenhum total; nada quebra.
- `nova` com valor diferente de `1` (ex. `nova=0`): o formulário não abre.
- Usuário clica no CTA da NavBar estando em outra tela: navega para `/transactions?nova=1` e o formulário abre já na criação do componente (critério 13).
- `firstName` começando com caractere acentuado ou minúsculo (`'élio'`): a inicial é `É` (`toLocaleUpperCase('pt-BR')`).
- Lista longa de transações com totais: os totais ficam no topo e não são fixos (sem `position: sticky`).
- Sem redirecionamento automático em 401 (decisão de todos os tickets anteriores).

## Fora de escopo
- Busca e filtros (categoria, forma de pagamento, "Este mês") e a tabela em colunas da tela de Transações do mock p.3: não estão no contrato como filtros de API e não foram pedidos; o filtro client-side seria uma funcionalidade nova.
- Badges de categoria coloridos por categoria (mock p.3): o contrato não tem cor de categoria.
- Totais por período (mês corrente) em Transações: o Painel (UX-7) já mostra entradas/saídas do mês; aqui os totais são de todas as transações.
- Menu do usuário (dropdown no avatar), foto de perfil, `lastName`: não pedidos. `AuthService` não muda.
- Links `Orçamentos`, `Metas`, `Contas`, `Relatórios` da NavBar do mock: sem endpoint.
- Mascote do Painel e ilustração de boas-vindas do Login (mock p.1, painel listrado à direita): fora; só o logo/mascote pequeno do item #16 é opcional.
- Seletor de bandeira em Cartões ("Selecione"): coberto pelo UX-8.
- Refatorar UX-7/UX-8 para usar mixins/tokens novos deste ticket: ticket de consolidação futuro.

## Dependências externas / bloqueios conhecidos
- MVP-2, MVP-3, MVP-6, UX-2, UX-3 e MVP-7 (`Done`): os testes existentes de `transactions.component.spec.ts` que interagem com o formulário precisam abri-lo antes (botão ou `nova=1`). É uma mudança deliberada deste ticket, não uma regressão. O spec de Transações precisará prover `ActivatedRoute`/`Router` (ex. `provideRouter([])`).
- Paralelismo com UX-7/UX-8: a suíte completa pode ficar vermelha por outro ticket em andamento; o dev valida os specs de Transações, Categorias, NavBar e Login, e o QA roda a suíte completa ao final.
- API local `https://localhost:7002` com CORS habilitado (ver `docs/board.md`).

## Referência visual
- `docs/design/mockup.pdf`, página 1 (topo): NavBar com marca à esquerda, links no centro, botão pill vinho `+ Nova transação` e avatar circular à direita. Lista "Transações recentes" com círculo verde-claro para entrada e rosa-claro para saída e divisórias finas.
- `docs/design/mock-completo.pdf`, página 3 ("Transações"): título à esquerda e botão pill `+ Nova transação` à direita no topo; lista em largura total, sem formulário fixo; valores com sinal (`− R$ 187,40` escuro, `+ R$ 6.200,00` verde) e divisórias entre linhas. Busca, filtros e badges de categoria coloridos não entram (ver "Fora de escopo").
