# UX-11 — Formulários sob demanda em Categorias, Cartões e Fatura; cor da bandeira Visa; pills de tipo mais legíveis

## História de usuário
Como usuário do MoneyMonkey, quero que Categorias, Cartões e Fatura mostrem primeiro a lista em largura total e só abram o formulário de criação quando eu pedir, do mesmo jeito que Transações, e que as cores e etiquetas dessas telas sejam fáceis de distinguir e ler, para navegar com consistência entre as telas.

## Origem do ticket
Pendências do QA na aprovação do UX-8/UX-9 (rodada de 2026-12-28), mais achados visuais do orquestrador:

| Achado | Severidade | Tela | Resumo |
|---|---|---|---|
| QA-06 | Baixo | Categorias, Cartões, Fatura | Transações abre o formulário sob demanda (UX-9), mas `Nova categoria`, `Novo cartão` e `Nova compra` continuam sempre visíveis. |
| V-3 | Visual | Cartões | O vermelho do Visa (`#a83236`) se confunde com o vinho da marca (`#7c2242`). |
| V-4 | Visual | Categorias | Os pills de tipo (`Entrada`/`Saída`) ficaram pequenos para a largura do card. |

Executado **em paralelo** com o UX-10 (Transações, NavBar e Painel), no mesmo working tree. Este ticket aplica o **mesmo padrão de painel inline** definido no UX-10 (`docs/specs/ux-10-transacoes-navbar-painel-ajustes.md`, seção "Padrão de formulário sob demanda"), reproduzido abaixo para que este ticket não dependa do código do UX-10.

## Arquivos permitidos
Somente:

- `src/app/features/categories/**` (`categories.component.ts|.html|.scss|.spec.ts`)
- `src/app/features/credit-cards/**` (`credit-cards.component.*` e `credit-card-detail.component.*`)

**Somente leitura (uso permitido, alteração proibida):** `src/styles.scss` (tokens, inclusive `--mm-color-income`, `--mm-color-income-soft`, `--mm-color-expense-soft` do UX-9), `src/styles/_shared.scss` (mixins, inclusive `mm-list-divider`, `mm-type-pill`, `mm-pill-button-secondary` do UX-9), `src/app/core/services/*.ts`, `src/app/core/models/*.ts`, `src/app/app.routes.ts`.

**Proibido:** `src/styles.scss`, `src/styles/_shared.scss`, services, models, rotas, `app.config.ts`, `app.component.*`, `src/index.html`, `features/transactions/**`, `shared/nav-bar/**`, `features/dashboard/**` (pertencem ao UX-10), `features/login/**`. `docs/board.md` é do orquestrador.

## Endpoints/DTOs envolvidos
Nenhum endpoint, DTO, campo ou método novo. Referência: `docs/api-contract.md`.

- **`GET /api/category`** / **`POST /api/category`** (`CategoryService`): `CategoryRequest { name, type: TransactionType }`, `CategoryResponse { categoryId, name, type }`.
- **`GET /api/creditcard`** / **`POST /api/creditcard`** (`CreditCardService`): `CreditCardRequest { name, brand: CardBrand, lastFourDigits, closingDay, dueDay, creditLimit? }`, `CreditCardResponse` inalterado.
- **`POST /api/creditcard/{creditCardId}/compra`** (`CreditCardService.createPurchase`) e **`GET /api/creditcard/{creditCardId}/fatura`** (`getInvoice`): payloads inalterados; após sucesso a fatura continua sendo recarregada pelo `GET` (regra do MVP-5).
- Enums trafegam como **número**: `TransactionType` (`Entrada = 0`, `Saida = 1`), `CardBrand` (`Visa = 0`, `Mastercard = 1`, `Elo = 2`, `Amex = 3`, `Outro = 4`).

## Decisões de PO

### D1 — Mesmo padrão do UX-10 nas três telas (QA-06)
Formulário inicia fechado e abre como **painel inline dentro do card principal, logo abaixo do cabeçalho**, com o card sempre em largura total. Mesmos motivos do UX-10 (D1): sem salto de largura, mesma posição no mobile e no desktop, retorno de foco perto do botão. Não há query param (`?nova=1`) nessas telas, porque não existe CTA global para elas.

### D2 — Botão do cabeçalho sempre presente
Como no UX-10 (D2): o botão `+ Nova …` fica visível e habilitado com o painel aberto (`aria-expanded="true"`); clicar nele com o painel aberto não reseta, só foca o primeiro campo.

### D3 — Fatura: cabeçalho com título e botão
Na Fatura, o botão `+ Nova compra` fica ao lado do título do cartão, num novo wrapper `.invoice__header` (título à esquerda, botão à direita, `flex-wrap`). O link `« Voltar aos cartões` continua acima, e `.invoice__nav` continua abaixo, separado do título (UX-8 crit. 17 preservado). O painel entra entre `.invoice__header` e `.invoice__nav`.

### D4 — Nova cor do Visa (V-3)
**`#1f3a93`** (azul royal), contraste com branco **10.07:1** (AA e AAA). Escolhido por: (1) azul é a cor associada à bandeira; (2) fica longe do vinho da marca (matiz oposto) e do Mastercard (`#722f1a`, marrom); (3) distingue-se do Amex (`#2f5d7c`, azul acinzentado mais claro e menos saturado) e do Elo (`#2b241d`, quase preto). As demais bandeiras não mudam.

### D5 — Pills de tipo maiores em Categorias (V-4)
Override **local** após `@include shared.mm-type-pill` em `.category-item__type`: `font-size: 0.875rem` (14px) e `padding: 0.375rem 0.875rem` (6px 14px). Mantêm-se `font-weight: 600`, `border-radius` pill e as cores do UX-9 (Entrada `#4b6b30` sobre `#dcebc8`, 4.87:1; Saída `#601932` sobre `#f6e1da`, 9.93:1). O mixin não muda.

## Padrão de formulário sob demanda (painel inline)
Cópia do contrato do UX-10, com os estilos **locais** a cada componente (não há arquivo compartilhado permitido nesta rodada).

**Estrutura**
- O card principal (`.categories-list`, `.credit-cards-list`, `.invoice`) é o único `section` filho do contêiner da página e ocupa sempre a largura total do `mm-page-shell` em desktop (`grid-column: 1 / -1`, regra local).
- Dentro do card, o cabeçalho tem o `h1` à esquerda e o botão `+ Nova …` à direita (`display: flex`, `justify-content: space-between`, `align-items: center`, `flex-wrap: wrap`, `gap: 1rem`).
- Com o formulário aberto, o painel é o **irmão imediatamente seguinte do cabeçalho**, antes de qualquer estado da lista/fatura. O painel mantém sua classe atual (`.category-form`, `.credit-card-form`, `.purchase-form`), recebe `id` igual à classe e mantém o título `h2` (`Nova categoria`, `Novo cartão`, `Nova compra`).
- O painel **não** usa a classe `.card`.

**Estilo do painel**
- `background: var(--mm-color-surface)`; `border: 1px solid var(--mm-color-border)`; `border-radius: var(--mm-radius-field)` (12px); `box-shadow: none`; `padding: 1.25rem`; `margin-bottom: 1.25rem`.
- Abaixo de 960px: campos empilhados (`mm-form-stack`).
- A partir de 960px: `form` em grid `grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr))`, `gap: 1rem 1.25rem`, `align-items: start`; `.form-error` e a linha de ações com `grid-column: 1 / -1`.
- Linha de ações alinhada à direita: `Cancelar` (`mm-pill-button-secondary`, `type="button"`) e o submit atual (`mm-pill-button`), com `margin-top: 0` no submit dentro da linha.
- Botão do cabeçalho: `mm-pill-button` com a versão compacta usada em Transações (`font-size: 0.9375rem`, `padding: 0.625rem 1.125rem`, `margin-top: 0`).
- Entrada do painel: `opacity` 0→1 e `transform: translateY(-4px)`→`none`, 150ms, `ease-out`; desativada em `@media (prefers-reduced-motion: reduce)`. Nada de animar largura/altura.

**Comportamento**
- Inicia fechado. Botão do cabeçalho `type="button"` com `aria-expanded` refletindo o estado e `aria-controls` = `id` do painel.
- Abrir: renderiza o painel e foca o primeiro campo.
- Botão clicado com o painel aberto: não reseta, só foca o primeiro campo.
- `Cancelar`: fecha, reseta (mesmos valores iniciais do `form.reset` atual), limpa `createError`, foca o botão do cabeçalho; nenhum `POST`.
- Sucesso: comportamento de lista/fatura atual, reseta, fecha, foca o botão do cabeçalho.
- Erro (`400` ou rede): painel continua aberto, com os dados e a mensagem `role="alert"` atuais; o foco não vai para o botão.

## Abordagem técnica

| Tela | Componente | Cabeçalho | Botão (classe / texto) | Painel (classe = `id`) | Primeiro campo | Cancelar |
|---|---|---|---|---|---|---|
| Categorias | `CategoriesComponent` | `.categories-list__header` (com `h1.categories-list__title`) | `.categories-list__new` / `+ Nova categoria` | `.category-form` / `category-form` | `#name` | `.category-form__cancel` |
| Cartões | `CreditCardsComponent` | `.credit-cards-list__header` (com `h1.credit-cards-list__title`) | `.credit-cards-list__new` / `+ Novo cartão` | `.credit-card-form` / `credit-card-form` | `#name` | `.credit-card-form__cancel` |
| Fatura | `CreditCardDetailComponent` | `.invoice__header` (com `h1.invoice__title`) | `.invoice__new-purchase` / `+ Nova compra` | `.purchase-form` / `purchase-form` | `#purchase-description` | `.purchase-form__cancel` |

- Em cada componente: `isFormOpen = false`, `openForm()`, `closeForm()` (reset + limpa erro + foco no botão), foco no primeiro campo ao abrir (ex.: `@ViewChild` com `setter`, mesmo padrão de Transações) e foco explícito quando o botão é clicado com o painel aberto. No `next` do `create`/`createPurchase`, chamar `closeForm()` no lugar do `form.reset(...)` direto (na Fatura, manter a chamada a `loadInvoice(...)` como hoje).
- Remover do contêiner da página o `section.card` do formulário; o painel vai para dentro do card principal.
- Fatura: os textos dos botões de navegação, o link de voltar e todas as classes `invoice__*`/`installment-*` continuam iguais; só o `h1` passa a ficar dentro de `.invoice__header`.
- `credit-cards.component.scss`: no mapa `$card-brand-backgrounds`, `visa: #1f3a93`; atualizar o comentário (menor contraste passa a ser Outro, 7.44:1).
- `categories.component.scss`: override do pill (D5) depois do `@include`.
- Opcional: a ordem `Cancelar` → submit na linha de ações segue Transações.

## Critérios de aceite (Given/When/Then)
Testáveis em Jasmine/Karma (que roda a 800px de largura), exceto os marcados **[inspeção]**, verificados pelo QA no SCSS e visualmente em ≥ 960px (referência ~1568px).

### HU-1 — Categorias com formulário sob demanda
1. **Fechado por padrão**
   Given o usuário acessa `/categories`
   When a tela renderiza
   Then `.category-form` não existe no DOM e `.categories-list__new` existe dentro de `.categories-list__header`, com `type="button"`, texto `+ Nova categoria`, `aria-expanded="false"` e `aria-controls="category-form"`.
2. **Abrir pelo botão**
   Given o formulário fechado
   When o usuário clica em `+ Nova categoria`
   Then `.category-form` é renderizado com `id="category-form"`, é descendente de `.categories-list`, seu `previousElementSibling` é `.categories-list__header`, o botão continua presente e habilitado com `aria-expanded="true"`, e `document.activeElement` é `#name`.
3. **Clique com o painel aberto não reseta**
   Given o painel aberto com `name` = `Rascunho`
   When o usuário clica de novo em `+ Nova categoria`
   Then existe um único `.category-form`, `name` continua `Rascunho` e o foco está em `#name`.
4. **Cancelar**
   Given o painel aberto com `name` preenchido
   When o usuário clica em `Cancelar` (`.category-form__cancel`, `type="button"`)
   Then o painel fecha, nenhum `POST /api/category` é feito, `document.activeElement` é `.categories-list__new` e, ao reabrir, `name` está vazio e `#type` exibe `Selecione` (valor `null`).
5. **Sucesso fecha e devolve o foco**
   Given o painel aberto com `name` = `Mercado` e `type` = `TransactionType.Saida` (`1`)
   When o `POST /api/category` responde `200`
   Then a categoria aparece no topo da lista, o painel não existe no DOM e `document.activeElement` é `.categories-list__new`.
6. **Erro mantém aberto**
   Given o painel aberto e válido
   When o `POST /api/category` responde `400` (em outro caso: erro de rede)
   Then o painel continua aberto, com os dados preenchidos e a mensagem atual em `role="alert"`, e `document.activeElement` não é `.categories-list__new`.
7. **Painel disponível em todos os estados**
   Given a lista está carregando (em outros casos: vazia; com erro)
   When o usuário clica em `+ Nova categoria`
   Then o painel é renderizado logo após `.categories-list__header` e o foco vai para `#name`.

### HU-2 — Cartões com formulário sob demanda
8. **Fechado por padrão**
   Given o usuário acessa `/credit-cards`
   When a tela renderiza
   Then `.credit-card-form` não existe no DOM e `.credit-cards-list__new` existe dentro de `.credit-cards-list__header`, com `type="button"`, texto `+ Novo cartão`, `aria-expanded="false"` e `aria-controls="credit-card-form"`.
9. **Abrir pelo botão**
   Given o formulário fechado
   When o usuário clica em `+ Novo cartão`
   Then `.credit-card-form` é renderizado com `id="credit-card-form"`, descendente de `.credit-cards-list` e irmão seguinte de `.credit-cards-list__header`, o botão continua com `aria-expanded="true"`, e `document.activeElement` é `#name`.
10. **Clique com o painel aberto não reseta**
    Given o painel aberto com `name` = `Nubank`
    When o usuário clica de novo em `+ Novo cartão`
    Then existe um único `.credit-card-form`, `name` continua `Nubank` e o foco está em `#name`.
11. **Cancelar**
    Given o painel aberto com campos preenchidos
    When o usuário clica em `Cancelar` (`.credit-card-form__cancel`)
    Then o painel fecha, nenhum `POST /api/creditcard` é feito, o foco vai para `.credit-cards-list__new` e, ao reabrir, os campos estão vazios e `#brand` exibe `Selecione` (valor `null`).
12. **Sucesso fecha e devolve o foco**
    Given o painel aberto e válido (`brand` = `CardBrand.Visa`, `0`)
    When o `POST /api/creditcard` responde `200`
    Then o cartão aparece no topo da lista, o painel não existe no DOM, o foco está em `.credit-cards-list__new` e, ao reabrir, `#brand` exibe `Selecione` (substitui o UX-8 crit. 11).
13. **Erro mantém aberto**
    Given o painel aberto e válido
    When o `POST /api/creditcard` responde `400` (em outro caso: erro de rede)
    Then o painel continua aberto com os dados e a mensagem `role="alert"`, e o foco não está em `.credit-cards-list__new`.
14. **Painel disponível em todos os estados**
    Given a lista está carregando (em outros casos: vazia; com erro)
    When o usuário clica em `+ Novo cartão`
    Then o painel é renderizado logo após `.credit-cards-list__header` e o foco vai para `#name`.

### HU-3 — Fatura com formulário sob demanda
15. **Fechado por padrão e cabeçalho com título e botão**
    Given o usuário acessa `/credit-cards/5`
    When a tela renderiza
    Then `.purchase-form` não existe no DOM; `.invoice__header` contém `h1.invoice__title` e `.invoice__new-purchase` (`type="button"`, texto `+ Nova compra`, `aria-expanded="false"`, `aria-controls="purchase-form"`); `.invoice__back-link` vem antes de `.invoice__header` e `.invoice__nav` depois; `.invoice__title` não é filho de `.invoice__nav` (UX-8 crit. 17).
16. **Abrir pelo botão**
    Given o formulário fechado
    When o usuário clica em `+ Nova compra`
    Then `.purchase-form` é renderizado com `id="purchase-form"`, descendente de `.invoice`, com `previousElementSibling` `.invoice__header` e antes de `.invoice__nav`; o botão continua com `aria-expanded="true"`; `document.activeElement` é `#purchase-description`.
17. **Clique com o painel aberto não reseta**
    Given o painel aberto com `description` = `Mercado`
    When o usuário clica de novo em `+ Nova compra`
    Then existe um único `.purchase-form`, `description` continua `Mercado` e o foco está em `#purchase-description`.
18. **Cancelar**
    Given o painel aberto com campos preenchidos
    When o usuário clica em `Cancelar` (`.purchase-form__cancel`)
    Then o painel fecha, nenhum `POST /api/creditcard/{id}/compra` é feito, o foco vai para `.invoice__new-purchase` e, ao reabrir, os campos estão nos valores iniciais (`isSubscription` = `false`, `categoryId` = `null`).
19. **Sucesso fecha, recarrega a fatura e devolve o foco**
    Given o painel aberto e válido, com a fatura `12/2026` exibida
    When o `POST /api/creditcard/5/compra` responde `200`
    Then `getInvoice` é chamado de novo com `(5, 12, 2026)`, o painel não existe no DOM e o foco está em `.invoice__new-purchase`.
20. **Erro mantém aberto**
    Given o painel aberto e válido
    When o `POST` de compra responde `400` (em outro caso: erro de rede)
    Then o painel continua aberto com os dados e a mensagem `role="alert"`, e o foco não está em `.invoice__new-purchase`.
21. **Painel disponível com a fatura carregando ou com erro**
    Given `GET .../fatura` ainda não respondeu (em outro caso: falhou)
    When o usuário clica em `+ Nova compra`
    Then o painel é renderizado logo após `.invoice__header` e o foco vai para `#purchase-description`.

### HU-4 — Estilo e layout comuns
22. **Estilo do painel inline**
    Given o painel aberto em cada uma das três telas
    When o estilo de `.category-form`, `.credit-card-form` e `.purchase-form` é computado
    Then `background-color` é `rgb(255, 255, 255)`, `border-top-style` é `solid`, `border-top-left-radius` é `12px`, `box-shadow` é `none`, e nenhum deles tem a classe `card`.
23. **Um único card por página**
    Given o painel aberto em cada tela
    When a tela renderiza
    Then `.categories-page`, `.credit-cards-page` e `.credit-card-detail-page` têm cada um exatamente um filho `section` (o card principal).
24. **Card principal sempre em largura total** **[inspeção]**
    Given viewport ≥ 960px
    When o painel é aberto e fechado em cada tela
    Then o card principal ocupa as duas colunas do `mm-page-shell` (`grid-column: 1 / -1`) nos dois estados e sua largura renderizada não muda.
25. **Campos em grade no desktop e entrada suave** **[inspeção]**
    Given viewport ≥ 960px e o painel aberto
    When a tela renderiza e o SCSS é revisado
    Then o `form` usa `grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr))` com `.form-error` e a linha de ações em linha inteira; o painel tem animação de entrada de `opacity`/`transform` de até 200ms, desativada com `prefers-reduced-motion: reduce`; nenhuma regra anima `width` ou colunas de grid. O resultado é visualmente igual ao painel de Transações do UX-10.

### HU-5 — Visual de Cartões e Categorias
26. **Nova cor do Visa**
    Given um cartão `CardBrand.Visa` e outro `CardBrand.Mastercard`
    When a lista é renderizada
    Then o `background-color` computado do mini cartão Visa é `rgb(31, 58, 147)`, o do Mastercard continua `rgb(114, 47, 26)`, e o `color` do nome é `rgb(255, 255, 255)` (substitui o valor do Visa no UX-8 crit. 3).
27. **Demais bandeiras inalteradas** **[inspeção]**
    Given `credit-cards.component.scss`
    When revisado
    Then Elo `#2b241d`, Amex `#2f5d7c` e Outro `#5c544a` não mudaram, e o comentário de contraste foi atualizado.
28. **Pills de tipo mais legíveis**
    Given uma categoria `TransactionType.Entrada` e outra `TransactionType.Saida`
    When o estilo de `.category-item__type` é computado
    Then `font-size` é `14px`, `padding-top` é `6px`, `padding-left` é `14px`, `font-weight` é `600`, `display` é `inline-block`, `border-radius` ≥ 999px, e as cores continuam `rgb(75, 107, 48)` sobre `rgb(220, 235, 200)` (Entrada) e `rgb(96, 25, 50)` sobre `rgb(246, 225, 218)` (Saída) (substitui o `font-size` 12px do UX-9 crit. 21).

### HU-6 — Regressão e escopo
29. **Validações e payloads sem regressão**
    Given os cenários de validação e envio do MVP-3, MVP-4, MVP-5, UX-6, UX-8 e UX-9 (nome obrigatório e limites, `type`/`brand` obrigatórios, `lastFourDigits` com 4 dígitos, dias entre 1 e 28, `totalValue > 0`, parcelas entre 1 e 48, enums como número, "Selecione" desabilitada)
    When a suíte roda com o painel aberto antes de cada interação com o formulário
    Then todos continuam passando.
30. **Só arquivos permitidos** **[inspeção]**
    Given o diff deste ticket
    When revisado
    Then só há alterações em `src/app/features/categories/**` e `src/app/features/credit-cards/**`; a suíte completa e o `ng build` passam (warnings de budget de estilo < 8kB aceitos; nenhum componente passa de 8kB).

## Casos de borda
- Fatura: navegar de mês com o painel aberto não fecha nem reseta o painel.
- Fatura: compra criada com sucesso enquanto o `GET` da fatura recarrega: o painel já está fechado; o estado de loading da fatura segue a regra atual.
- Painel aberto e usuário sai da tela: ao voltar, o componente é recriado e o painel começa fechado.
- `Cancelar` com mensagem de erro visível: o erro é limpo e o painel fecha.
- Bandeira fora do contrato: continua caindo em `--outro` (UX-8).
- Nome de categoria longo com pill maior: o pill não encolhe (`flex-shrink: 0` no slot) e o nome quebra linha.
- Sem redirecionamento automático em 401 (decisão de todos os tickets anteriores).

## Fora de escopo
- Query param `?nova=1` e CTA global para essas telas.
- Fechar o painel com `Esc`, confirmação ao descartar dados, edição/exclusão de categorias, cartões ou compras.
- Mudar as cores das outras bandeiras ou de tokens globais.
- Extrair o painel inline/pills para mixin ou componente compartilhado: ticket de consolidação futuro (junto com o UX-10).
- Transações, NavBar e Painel: UX-10.

## Dependências externas / bloqueios conhecidos
- UX-8 e UX-9 (`Done`, ainda não commitados): este ticket parte do working tree atual.
- **Mudança deliberada de testes:** os testes existentes de `categories.component.spec.ts`, `credit-cards.component.spec.ts` e `credit-card-detail.component.spec.ts` que interagem com o formulário (preencher, submeter, validar, "Selecione") precisam abrir o painel antes (clique no botão do cabeçalho ou `openForm()`). Também mudam por decisão deste ticket: a cor esperada do Visa (UX-8 crit. 3), o `font-size` do pill (UX-9 crit. 21) e o "Selecione volta após criar" (UX-8 crit. 11, agora verificado ao reabrir). Não são regressões.
- Paralelismo com UX-10: a suíte completa pode ficar vermelha por causa do outro ticket em andamento; o dev valida os specs de Categorias, Cartões e Fatura, e o QA roda a suíte completa ao final.
- API local `https://localhost:7002` com CORS habilitado (ver `docs/board.md`).

## Referência visual
- `docs/design/mock-completo.pdf`, p.3 ("Transações"): título à esquerda e botão pill `+ Nova …` à direita, lista em largura total; mesmo padrão aplicado aqui.
- `docs/design/mock-completo.pdf`, p.6 ("Contas e cartões"): mini cartões em fundo sólido escuro com texto branco; a cor do Visa muda para azul por decisão de PO (D4) para não competir com o vinho da marca.
