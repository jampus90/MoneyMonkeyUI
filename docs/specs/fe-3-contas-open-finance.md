# FE-3 — Contas e conexões: status do Open Finance, saldos das contas, conexões com bancos e regras de categoria

## História de usuário
Como usuário do MoneyMonkey, quero uma tela "Contas e conexões" onde eu veja o saldo real das minhas contas conectadas, conecte, sincronize ou desconecte bancos e defina regras para categorizar automaticamente as transações importadas, para acompanhar meu dinheiro sem lançar tudo à mão. Enquanto a integração não estiver ligada, quero entender claramente que ela está pré-preparada.

## Origem do ticket
Pedido do usuário: "deixa pré-preparado para que eu possa conectar depois, não conecte nada do pluggy ainda". Desenho em ARQ-1: `docs/api-contract.md` (seções **Open Finance** e **Bank Accounts**, novas em ARQ-1) e `MoneyMonkeyDocs/02-open-finance-arquitetura.md` (seção "Frontend (FE-3 / FE-4)", adapter do widget). Checklist de ligação real em `MoneyMonkeyDocs/03-como-conectar-pluggy.md`.

Pré-requisito: **FE-2 aprovado**. O FE-2 já entrega, e este ticket só **lê**:
- rota `/accounts` (com `authGuard`) e link "Contas" na NavBar;
- placeholder `src/app/features/accounts/accounts.component.ts` (`AccountsComponent`, seletor `app-accounts`), que **este ticket substitui**;
- enums `TransactionSource`, `BankAccountType`, `BankConnectionStatus`, `OpenFinanceProviderType` em `enums.model.ts`;
- `bank-account.model.ts` (`BankAccountResponse`, `BankAccountResponseList`) e `BankAccountService.getAll()` (`GET /api/accounts`).

Roda **em paralelo** com o FE-4 (Transações/Painel). Os dois não têm arquivo em comum (ver "Arquivos permitidos").

## Endpoints/DTOs envolvidos
Todos `[auth]`. Nomes exatos de `docs/api-contract.md`. Enums como **número**.

| Método/path | Request | Response | Erros relevantes |
|---|---|---|---|
| `GET /api/open-finance/status` | — | `OpenFinanceStatusResponse { provider: OpenFinanceProviderType, enabled, connectionCount }` | — |
| `POST /api/open-finance/connect-token` | `ConnectTokenRequest { bankConnectionId? }` (corpo opcional) | `ConnectTokenResponse { provider, accessToken, expiresAt? }` | 400, 409, 502 |
| `POST /api/open-finance/connections` | `CreateBankConnectionRequest { itemId }` (string, max 100) | `BankConnectionResponse` | 400, 409, 502 |
| `GET /api/open-finance/connections` | — | `BankConnectionResponseList { bankConnectionResponses: BankConnectionResponse[] }` | — |
| `POST /api/open-finance/connections/{bankConnectionId}/sync` | — | `SyncResultResponse { bankConnectionId, status, lastSyncAt, accountsCreated, accountsUpdated, transactionsCreated, transactionsUpdated, transactionsSkipped }` | 404, 409, 502 |
| `DELETE /api/open-finance/connections/{bankConnectionId}?deleteTransactions=` | — | 204 | 404 |
| `GET /api/open-finance/category-rules` | — | `CategoryRuleResponseList { categoryRuleResponses: CategoryRuleResponse[] }` | — |
| `POST /api/open-finance/category-rules` | `CategoryRuleRequest { pattern?, externalCategory?, categoryId }` | `CategoryRuleResponse { categoryRuleId, pattern?, externalCategory?, categoryId, createdAt }` | 400 |
| `DELETE /api/open-finance/category-rules/{categoryRuleId}` | — | 204 | 404 |
| `GET /api/accounts` (via `BankAccountService` do FE-2) | — | `BankAccountResponseList { bankAccountResponses, totalBalance, creditCardBalance }` | — |
| `GET /api/category` (via `CategoryService` existente) | — | `CategoryResponseList` | — |

`BankConnectionResponse { bankConnectionId, provider, institutionName, status: BankConnectionStatus, statusMessage?, lastSyncAt?, consentExpiresAt?, createdAt, accounts: BankAccountResponse[] }`.

`POST /api/open-finance/webhook` **não** é chamado pelo frontend.

Comportamento por provedor (`OpenFinanceStatusResponse.provider`):
- `None` (0): `enabled = false`. `connect-token`, `POST connections` e `sync` respondem **409**. `GET connections`, `DELETE connections`, regras e `GET /api/accounts` funcionam.
- `Fake` (1): bancos fictícios `fake-item-aurora` ("Banco Aurora (fictício)") e `fake-item-horizonte` ("Banco Horizonte (fictício)").
- `Pluggy` (2): widget real ainda **não instalado** (stub).

## Decisões de PO
- **D1 — A API decide o adapter.** O widget de conexão é escolhido por `OpenFinanceStatusResponse.provider`, nunca por flag de ambiente do Angular (`02-open-finance-arquitetura.md`).
- **D2 — Seletor fictício inline, não modal.** O adapter Fake mostra um painel inline na própria tela (mesmo padrão de "formulário sob demanda" do UX-10/UX-11), sem overlay nem trap de foco.
- **D3 — Stub da Pluggy sem instalar nada.** `PluggyOpenFinanceConnectAdapter.open()` rejeita com `Error('pluggy-connect-sdk não instalado')` e mantém o código-alvo comentado (conforme `02-open-finance-arquitetura.md`). **Proibido** `npm i pluggy-connect-sdk` ou qualquer dependência nova.
- **D4 — Confirmação inline para desconectar**, sem `window.confirm`. Padrão: **manter** o histórico de transações importadas (D7 do ARQ-1, LGPD). `deleteTransactions` é **sempre enviado explicitamente** (`true` ou `false`).
- **D5 — Remover regra de categoria não pede confirmação** (é barato recriar). Desconectar banco pede (perde contas e possivelmente transações).
- **D6 — Saldos ficam numa seção só.** Os saldos vêm de `GET /api/accounts` na seção "Saldos". Os cards de conexão só listam os nomes das contas, para não mostrar o mesmo número duas vezes.
- **D7 — Mensagens de erro são textos fixos do frontend**, não o `message` da API. Exceção: `BankConnectionResponse.statusMessage` é exibido como vem (o contrato diz que é texto amigável em pt-BR).
- **D8 — Depois de qualquer ação que muda dados** (conectar, sincronizar, desconectar), a tela recarrega `status`, `connections` e `accounts`. Não tenta mesclar respostas localmente.

## Estrutura técnica (para o Dev)

### `src/app/core/models/open-finance.model.ts` (novo)
`OpenFinanceStatusResponse`, `ConnectTokenRequest`, `ConnectTokenResponse`, `CreateBankConnectionRequest`, `BankConnectionResponse`, `BankConnectionResponseList`, `SyncResultResponse`, `CategoryRuleRequest`, `CategoryRuleResponse`, `CategoryRuleResponseList`, com exatamente os campos do contrato. `BankConnectionResponse.accounts` usa `BankAccountResponse` importado de `bank-account.model.ts` (FE-2).

### `src/app/core/services/open-finance.service.ts` (novo, `OpenFinanceService`)
URLs a partir de `environment.apiBaseUrl` + `/api/open-finance`:
- `getStatus()`, `createConnectToken(request?: ConnectTokenRequest)`, `createConnection(request: CreateBankConnectionRequest)`, `getConnections()`, `syncConnection(bankConnectionId: number)`, `deleteConnection(bankConnectionId: number, deleteTransactions: boolean)`, `getCategoryRules()`, `createCategoryRule(request: CategoryRuleRequest)`, `deleteCategoryRule(categoryRuleId: number)`.

### `src/app/core/open-finance/` (novo)
- `open-finance-connect.adapter.ts`: `interface OpenFinanceConnectResult { itemId: string }` e `abstract class OpenFinanceConnectAdapter { abstract open(accessToken: string): Promise<OpenFinanceConnectResult | null> }` (`null` = usuário cancelou).
- `fake-open-finance-connect.adapter.ts` (`@Injectable({ providedIn: 'root' })`): `open()` guarda o pedido e devolve uma Promise pendente; expõe `isOpen` (boolean ou signal), a lista fixa `FAKE_BANKS = [{ itemId: 'fake-item-aurora', label: 'Banco Aurora (fictício)' }, { itemId: 'fake-item-horizonte', label: 'Banco Horizonte (fictício)' }]`, `choose(itemId)` (resolve `{ itemId }`) e `cancel()` (resolve `null`). Chamar `open()` com um pedido já aberto resolve o anterior com `null`.
- `pluggy-open-finance-connect.adapter.ts` (`providedIn: 'root'`): `open()` rejeita com `new Error('pluggy-connect-sdk não instalado')`; código-alvo comentado, com `// TODO(validar-pluggy)` e referência a `MoneyMonkeyDocs/03-como-conectar-pluggy.md`.
- `open-finance-connect-adapter.resolver.ts` (`providedIn: 'root'`, `OpenFinanceConnectAdapterResolver`): `for(provider: OpenFinanceProviderType): OpenFinanceConnectAdapter | null` → `Fake` → instância do Fake; `Pluggy` → instância do Pluggy; `None` → `null`.

### `src/app/features/accounts/` (substitui o placeholder do FE-2)
`AccountsComponent` (mesmo nome de classe, seletor `app-accounts` e caminho `accounts.component.ts`), com `.html`, `.scss`, `.spec.ts`. Subcomponentes da tela (ex.: painel do banco fictício, card de conexão, formulário de regra) podem ficar em `features/accounts/**`.

Layout da página (de cima para baixo): `<h1>Contas e conexões</h1>` → seção "Open Finance" (status + botão "Conectar banco" + painel do Fake) → seção "Saldos" → seção "Conexões" → seção "Regras de categoria". Seções com `<section aria-labelledby>` e `<h2>`.

## Critérios de aceite (Given/When/Then)
Testes com `provideHttpClient()` + `provideHttpClientTesting()`, `LOCALE_ID` `pt-BR` + `registerLocaleData(localePt)`. Datas-hora nos fixtures em UTC; para os textos de data, os testes calculam o esperado com o mesmo `DatePipe`/fuso do ambiente (não fixar fuso). `[inspeção]` = checagem visual pelo QA em ≥ 960px e 375px.

### A. Service, models e adapters
1. **OpenFinanceService — leitura.** `getStatus()` → `GET <apiBaseUrl>/api/open-finance/status`; `getConnections()` → `GET .../api/open-finance/connections`; `getCategoryRules()` → `GET .../api/open-finance/category-rules`. Uma requisição cada, sem params, resposta repassada sem transformação.
2. **OpenFinanceService — escrita.** `createConnectToken()` → `POST .../connect-token` com corpo `{}`; `createConnectToken({ bankConnectionId: 7 })` → corpo `{ bankConnectionId: 7 }` (número). `createConnection({ itemId: 'fake-item-aurora' })` → `POST .../connections` com esse corpo. `syncConnection(7)` → `POST .../connections/7/sync`. `deleteConnection(7, false)` → `DELETE .../connections/7` com param `deleteTransactions=false`; `deleteConnection(7, true)` → `deleteTransactions=true`. `createCategoryRule({ pattern: 'ifood', categoryId: 3 })` → `POST .../category-rules` com corpo exatamente igual. `deleteCategoryRule(5)` → `DELETE .../category-rules/5`.
3. **Resolver.** `for(OpenFinanceProviderType.Fake)` devolve a instância de `FakeOpenFinanceConnectAdapter`; `for(Pluggy)` a de `PluggyOpenFinanceConnectAdapter`; `for(None)` devolve `null`.
4. **Fake adapter.** `open('tok')` deixa `isOpen` verdadeiro; `choose('fake-item-horizonte')` resolve a Promise com `{ itemId: 'fake-item-horizonte' }` e `isOpen` volta a falso; num novo `open()`, `cancel()` resolve `null`. `FAKE_BANKS` tem exatamente os 2 itens do contrato, nesta ordem.
5. **Pluggy stub.** `open('tok')` rejeita com um `Error` cuja mensagem é `'pluggy-connect-sdk não instalado'`. `package.json` não ganha nenhuma dependência (verificável por `git diff package.json` vazio).

### B. Carregamento inicial e status do provedor
6. When `/accounts` abre, Then são feitas exatamente 5 requisições: `GET status`, `GET connections`, `GET /api/accounts`, `GET category-rules` e `GET /api/category`. Nenhum `POST`/`DELETE`.
7. Enquanto `status` está pendente, a seção "Open Finance" mostra `"Carregando..."` (classe `loading-state`) e o botão "Conectar banco" não existe no DOM.
8. **Desligado.** Given `status = { provider: 0, enabled: false, connectionCount: 0 }`, Then a seção mostra o título `"Open Finance ainda não configurado"` e o texto `"A conexão com bancos está pré-preparada, mas nenhum provedor está ativo nesta API. Quando ela for configurada, você poderá conectar seus bancos aqui e ver saldos e transações importadas."`, num elemento com `role="status"`; **não** há botão "Conectar banco". As seções Saldos, Conexões e Regras continuam renderizando (com seus próprios estados).
9. **Fake.** Given `status = { provider: 1, enabled: true, connectionCount: 2 }`, Then há o botão `"Conectar banco"` e o aviso `"Modo de demonstração: os bancos e transações são fictícios."`.
10. **Pluggy.** Given `status = { provider: 2, enabled: true, … }`, Then há o botão `"Conectar banco"` e **não** há o aviso de demonstração.
11. **Erro.** Given `GET status` com erro (500/rede), Then a seção mostra `"Não foi possível verificar o Open Finance."` com `role="alert"` e botão `"Tentar novamente"` que refaz **só** `GET status`; não há botão "Conectar banco".

### C. Conectar banco
12. Given provider `Fake`, When clica "Conectar banco", Then é feito `POST connect-token` com corpo `{}`; ao responder `{ provider: 1, accessToken: 'fake-connect-token-1' }`, o adapter Fake é aberto com `'fake-connect-token-1'` e aparece um painel inline (`id="fake-connect-panel"`, apontado por `aria-controls` do botão, que fica com `aria-expanded="true"`) com o título `"Escolha um banco fictício"`, dois botões, `"Banco Aurora (fictício)"` e `"Banco Horizonte (fictício)"`, e `"Cancelar"`. O foco vai para o primeiro botão de banco.
13. When o usuário clica `"Banco Aurora (fictício)"`, Then é feito `POST connections` com `{ itemId: 'fake-item-aurora' }`; enquanto pendente, o botão "Conectar banco" fica `disabled` com o texto `"Conectando…"` e o painel fecha. Given 200 com `BankConnectionResponse.institutionName = "Banco Aurora (fictício)"`, Then aparece `"Banco Aurora (fictício) conectado."` com `role="status"`, e são refeitos `GET status`, `GET connections` e `GET /api/accounts` (D8). O foco volta para "Conectar banco".
14. When o usuário clica `"Cancelar"` no painel, Then o painel fecha, **nenhum** `POST connections` é feito, nenhuma mensagem aparece e o foco volta para "Conectar banco".
15. Given provider `Pluggy`, When clica "Conectar banco" e `connect-token` responde 200, Then o adapter Pluggy é chamado, a rejeição é tratada (sem erro não capturado no console) e aparece, com `role="alert"`: `"A conexão com a Pluggy está pré-preparada, mas o widget ainda não foi instalado neste app (pacote pluggy-connect-sdk). Veja MoneyMonkeyDocs/03-como-conectar-pluggy.md."`. Nenhum `POST connections` é feito.
16. **Erros do connect-token e do POST connections** (`role="alert"`, botão volta a habilitado com o texto "Conectar banco"): 409 → `"O Open Finance não está configurado nesta API."` (e `GET status` é refeito); 502 → `"O provedor de Open Finance não respondeu. Tente novamente em instantes."`; 400 (só no `POST connections`) → `"Não foi possível conectar este banco."`; outros/rede → `"Erro de conexão. Tente novamente."`.

### D. Saldos (`GET /api/accounts`)
17. Given `BankAccountResponseList` com 3 contas — Banco Aurora (fictício)/"Conta Corrente" (`type 0`, `number "•••• 1234"`, `balance 4832.17`), Banco Aurora (fictício)/"Cartão Aurora Platinum" (`type 2`, `balance 1274.9`), Banco Horizonte (fictício)/"Poupança" (`type 1`, `balance 10250`) — e `totalBalance 15082.17`, `creditCardBalance 1274.9`, Then a seção "Saldos" mostra em destaque `"Saldo total em contas"` `R$ 15.082,17` e, ao lado, `"Faturas de cartões conectados"` `R$ 1.274,90`.
18. Cada conta aparece como um item com: `name`, `institutionName`, rótulo do tipo (`Corrente` → `"Conta corrente"`, `Poupanca` → `"Poupança"`, `CartaoCredito` → `"Cartão de crédito"`, `Outro` → `"Outra conta"`), `number` quando presente (como vem, já mascarado; ausente → nada), `balance` em BRL e `"Atualizado em dd/MM/yyyy HH:mm"` de `updatedAt` (DatePipe, fuso local). Ordem: a recebida da API.
19. Conta com `balance < 0` (não cartão) mostra `"− R$ 120,50"` (U+2212, valor absoluto) com classe `--negative`. Conta `CartaoCredito` mostra o valor com o sufixo `"em aberto"` (é dívida, não saldo).
20. Given ao menos uma conta `CartaoCredito`, Then a seção mostra o aviso (R4 de `01-relatorios.md`): `"Se você conectou um cartão pelo Open Finance, pare de lançar as compras dele manualmente ou em Cartões, para não contar o mesmo gasto duas vezes."`. Sem conta cartão, o aviso não está no DOM.
21. **Vazio.** Given `bankAccountResponses: []`, Then a seção mostra `"Nenhuma conta conectada ainda."` (classe `empty-state`) e não mostra os totais. Se o provider estiver habilitado, acrescenta `"Use “Conectar banco” para trazer seus saldos."`.
22. **Carregando/erro.** Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar suas contas."` com `role="alert"` e `"Tentar novamente"` que refaz só `GET /api/accounts`.

### E. Conexões
23. Given `GET connections` com 2 conexões, Then cada uma aparece como um card (`<article>` ou `<li>`) com: `institutionName` (título), pill de status com texto (`Pendente` → `"Pendente"`, `Atualizando` → `"Atualizando"`, `Ativa` → `"Ativa"`, `AcaoNecessaria` → `"Ação necessária"`, `Erro` → `"Erro"`) e classe por status (`connection__status--ativa`, `--acao-necessaria`, `--erro`, `--pendente`, `--atualizando`); `"Última sincronização: dd/MM/yyyy HH:mm"` de `lastSyncAt`, ou `"Ainda não sincronizada"` se ausente; `"Consentimento válido até dd/MM/yyyy"` quando `consentExpiresAt` existe; e a lista de nomes de `accounts` (`"Conta Corrente · Cartão Aurora Platinum"`), ou `"Nenhuma conta"` se vazia.
24. Given `statusMessage` presente, Then ele aparece no card, como vem, logo abaixo da pill. Com status `Erro` ou `AcaoNecessaria`, esse texto fica num elemento com `role="alert"`.
25. **Sincronizar.** Given provider habilitado, Then cada card tem o botão `"Sincronizar"`. When clicado, Then `POST connections/{id}/sync`; enquanto pendente, **só** esse botão fica `disabled` com `"Sincronizando…"`. Given 200 `{ transactionsCreated: 12, transactionsUpdated: 1, transactionsSkipped: 3, … }`, Then o card mostra, com `role="status"`, `"Sincronizado: 12 novas, 1 atualizada, 3 ignoradas."` (singular/plural: `1 nova`/`N novas`, `1 atualizada`/`N atualizadas`, `1 ignorada`/`N ignoradas`), e são refeitos `GET connections`, `GET /api/accounts` e `GET status`.
26. **Erros do sync** (no card, `role="alert"`): 502 → `"Não foi possível sincronizar com o banco. Tente novamente."` e `GET connections` é refeito (a conexão fica com status Erro na API); 404 → `"Esta conexão não existe mais."` e `GET connections` é refeito; 409 → `"O Open Finance não está configurado nesta API."` e `GET status` é refeito; rede → `"Erro de conexão. Tente novamente."`.
27. Given provider `None` (desligado), Then os cards **não** mostram "Sincronizar" nem "Reconectar", mas mostram "Desconectar" (o `DELETE` funciona em `None`).
28. **Reconectar.** Given conexão com status `AcaoNecessaria` e provider habilitado, Then o card mostra também `"Reconectar"`. When clicado, Then `POST connect-token` com `{ bankConnectionId: <id> }` e o mesmo fluxo dos critérios 12–16 (adapter → `POST connections` com o `itemId` devolvido → mensagem → recarregar).
29. **Desconectar — confirmação inline.** When clica `"Desconectar"`, Then, **dentro do card**, aparece uma região (`role="group"`, `aria-labelledby` no texto) com o texto `"Desconectar Banco Aurora (fictício)? As contas desta conexão deixam de aparecer no app."`, um checkbox **desmarcado** `"Apagar também as transações importadas desta conexão"` com a ajuda `"Se não marcar, elas continuam no seu histórico."`, e os botões `"Cancelar"` e `"Confirmar desconexão"`. O foco vai para "Cancelar". `window.confirm` **nunca** é chamado (verificável com `spyOn(window, 'confirm')` → `not.toHaveBeenCalled()`).
30. When "Cancelar", Then a região some, nenhum `DELETE` é feito e o foco volta para "Desconectar". When "Confirmar desconexão" com o checkbox desmarcado, Then `DELETE connections/{id}?deleteTransactions=false`; marcado → `deleteTransactions=true`. Enquanto pendente, "Confirmar desconexão" fica `disabled` com `"Desconectando…"`. Given 204, Then aparece na seção (fora do card, que vai sumir) `"Banco Aurora (fictício) foi desconectado."` com `role="status"`, e são refeitos `GET connections`, `GET /api/accounts` e `GET status`. Given 404, Then a mesma mensagem de sucesso e o mesmo recarregamento (a conexão já não existe). Outros erros → `"Não foi possível desconectar. Tente novamente."` com `role="alert"` dentro do card, e a região de confirmação continua aberta.
31. Só uma confirmação de desconexão fica aberta por vez: abrir em outro card fecha a anterior.
32. **Vazio.** Given `bankConnectionResponses: []`, Then a seção mostra `"Nenhum banco conectado."` (classe `empty-state`).
33. **Carregando/erro.** Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar suas conexões."` com `role="alert"` e `"Tentar novamente"` que refaz só `GET connections`.

### F. Regras de categoria
34. Given `GET category-rules` com `[{ categoryRuleId: 1, pattern: 'ifood', categoryId: 3 }, { categoryRuleId: 2, externalCategory: 'Groceries', categoryId: 5 }, { categoryRuleId: 3, pattern: 'uber', externalCategory: 'Taxi and ride-hailing', categoryId: 4 }]` e `GET /api/category` com as categorias 3 = "Alimentação", 4 = "Transporte", 5 = "Mercado", Then a lista mostra, na ordem recebida: `"Descrição contém “ifood” → Alimentação"`, `"Categoria do banco é “Groceries” → Mercado"`, `"Descrição contém “uber” e categoria do banco é “Taxi and ride-hailing” → Transporte"`. `categoryId` sem categoria correspondente → `"Categoria não encontrada"` (mesmo fallback do UX-2).
35. A seção mostra o texto `"As regras valem só para transações importadas a partir de agora. Elas não mudam transações que já estão no app."`.
36. **Nova regra (formulário sob demanda, padrão UX-11).** O botão `"+ Nova regra"` (`aria-expanded`, `aria-controls="category-rule-form"`) abre um painel inline com: `"Descrição contém"` (`pattern`, input texto, `maxlength` 100), `"Categoria do banco"` (`externalCategory`, input texto, `maxlength` 100, ajuda `"Ex.: Groceries, Eating out — como o banco classifica a transação."`), `"Categoria"` (`categoryId`, select obrigatório, opções de `GET /api/category` com o rótulo `"Nome (Entrada|Saída)"`, valor numérico via `[ngValue]`), e os botões `"Cancelar"` e `"Salvar regra"`. Ao abrir, o foco vai para "Descrição contém".
37. **Validação.** When envia com `pattern` e `externalCategory` vazios ou só com espaços, Then nenhum `POST` é feito e aparece `"Informe um trecho da descrição ou uma categoria do banco."`. Sem categoria → `"Categoria é obrigatória"`. Texto com mais de 100 caracteres → `"Máximo de 100 caracteres"` (no campo correspondente).
38. **Envio.** Given `pattern = "  iFood "`, `externalCategory` vazio e `categoryId = 3`, When envia, Then `POST category-rules` com o corpo **exatamente** `{ pattern: 'iFood', categoryId: 3 }` (aparado; campo vazio omitido, não enviado como `""` nem `null`). Given 200, Then a regra retornada entra **no fim** da lista, o painel fecha, o formulário é resetado e o foco volta para "+ Nova regra". Given 400 → `"Não foi possível salvar a regra. Verifique os dados informados."` (`role="alert"`, painel continua aberto, valores mantidos); rede → `"Erro de conexão. Tente novamente."`.
39. **Remover.** Cada regra tem um botão `"Remover"` com `aria-label="Remover regra: <texto da regra>"`. When clicado, Then `DELETE category-rules/{id}` (sem confirmação, D5); 204 ou 404 → a regra sai da lista; outros erros → `"Não foi possível remover a regra."` com `role="alert"` e a regra continua.
40. **Vazio/carregando/erro.** `[]` → `"Nenhuma regra criada. Transações importadas sem regra ficam como “Sem categoria”."` (classe `empty-state`). Pendente → `"Carregando..."`. Erro → `"Não foi possível carregar as regras."` com `role="alert"` e `"Tentar novamente"`. Falha em `GET /api/category` é silenciosa (padrão UX-2): a lista usa o fallback do critério 34 e o select de categoria fica só com a opção vazia `"Selecione"`.

### G. Acessibilidade, layout e regressão
41. Um único `<h1>` `"Contas e conexões"`; seções com `<h2>` `"Open Finance"`, `"Saldos"`, `"Conexões"`, `"Regras de categoria"`. Todos os botões são `<button type="button">` (exceto o submit do formulário), acessíveis por teclado, com foco visível (`:focus-visible`, padrão UX-10). Pills de status têm texto (a cor não é o único indicador). Mensagens de sucesso usam `role="status"` e erros `role="alert"`.
42. [inspeção] Em ≥ 960px: o título e o bloco "Open Finance" no topo; "Saldos" com o total em destaque e as contas em grade de 2–3 colunas (cards como os de "Conta Corrente"/"Poupança" do `mock-completo.pdf` p. 6); "Conexões" e "Regras de categoria" abaixo, em cards com o estilo existente (`mm-card-base`, `mm-page-shell`, pills `mm-type-pill`/`mm-pill-button`). Em 375px tudo em uma coluna, sem rolagem horizontal, botões com área de toque ≥ 44×44px.
43. `npx ng test --watch=false --browsers=ChromeHeadless` passa com 0 falhas e `npm run build` sem erros. O teste de rota do FE-2 para `/accounts` (instancia `AccountsComponent`) continua passando sem que este ticket altere `app.routes.spec.ts`.

## Casos de borda
- **`connect-token` ok, mas o usuário fecha o painel Fake**: nada é criado (critério 14).
- **Clique duplo em "Conectar banco" ou "Sincronizar"**: o botão fica desabilitado durante a requisição; não sai uma segunda requisição.
- **`POST connections` com o mesmo `itemId` de uma conexão existente**: a API sincroniza a existente (idempotente); a UI só mostra a mensagem e recarrega.
- **Primeira sincronização lenta** (síncrona no backend, janela de 90 dias): o estado "Conectando…" cobre; sem timeout próprio no frontend.
- **`lastSyncAt`/`consentExpiresAt` ausentes**: textos alternativos do critério 23 / linha omitida.
- **`statusMessage` longo** (até 300 caracteres): quebra linha, sem truncar.
- **`number` ausente**: linha omitida. **Nunca** exibir número de conta sem máscara (a API já entrega mascarado; o frontend não reconstrói nada).
- **Status `Atualizando`**: exibido; o botão "Sincronizar" continua disponível (a API decide).
- **Provider muda entre chamadas** (ex.: 409 no meio do fluxo): o critério 16 refaz `GET status` e a tela passa a mostrar o estado "desligado".
- **401**: tratado pelo interceptor do FE-1.

## Atualização (2026-12-29): widget da Pluggy integrado

Substitui D3 e os critérios 5 e 15, e o item do `pluggy-connect-sdk` em "Fora de escopo":

- `PluggyOpenFinanceConnectAdapter.open()` carrega o `pluggy-connect-sdk` sob demanda e abre o widget. Sucesso resolve `{ itemId }`; fechar sem conectar resolve `null`; fechar depois de um erro, ou falhar ao abrir, rejeita.
- `includeSandbox` vem de `environment.pluggyIncludeSandbox` (`true` só em desenvolvimento).
- Rejeição mostra, com `role="alert"`: `"A conexão com o banco não foi concluída. Tente novamente."`, sem `POST connections`.
- Reconectar: `ConnectTokenResponse.itemId` é repassado ao adapter, que o envia ao widget como `updateItem`.

## Atualização (2026-12-29): faturas do cartão importado

- `/credit-cards` lista também as contas `CartaoCredito` importadas (etiqueta "Importado", sem lançamento manual), com link para
  `/credit-cards/imported/:bankAccountId`, que mostra `GET /api/accounts/{id}/fatura` e navega entre meses.
- Datas e totais do banco prevalecem; a tela indica datas estimadas, parcelas previstas e diferença entre o total do banco e a soma das compras.
- Compras contam nas transações e nos relatórios no dia da compra (cada parcela seguinte, no seu mês).

## Fora de escopo
- Instalar ou integrar `pluggy-connect-sdk`, chamar a API da Pluggy, webhook, sandbox real.
- Editar regra de categoria (só criar e remover); reaplicar regras em transações já importadas.
- Recategorizar transações importadas nesta tela (isso é da tela de Transações, e hoje o contrato não tem `PUT`).
- Gráfico de evolução de saldo, histórico de sincronizações, agendamento automático de sync.
- Excluir a conta do usuário inteira.
- Rotas e NavBar (são do FE-2); Transações e Painel (FE-4).
- Mudanças em `docs/api-contract.md`, `src/styles.scss` ou `src/styles/_shared.scss`.

## Arquivos permitidos
Criar ou alterar **somente**:
- `src/app/features/accounts/**` (substitui o placeholder `accounts.component.ts` do FE-2, mantendo classe `AccountsComponent` e seletor `app-accounts`; cria `.html`, `.scss`, `.spec.ts` e subcomponentes)
- `src/app/core/open-finance/**` (novo: adapters, resolver e specs)
- `src/app/core/models/open-finance.model.ts` (novo)
- `src/app/core/services/open-finance.service.ts` + `open-finance.service.spec.ts` (novos)

**Somente leitura:** `core/models/enums.model.ts`, `core/models/bank-account.model.ts`, `core/services/bank-account.service.ts`, `core/services/category.service.ts`, `core/models/category.model.ts`, `src/styles.scss`, `src/styles/_shared.scss`, `shared/**`.

**Proibido:** `src/app/app.routes.ts`, `app.routes.spec.ts`, `shared/nav-bar/**`, `features/transactions/**`, `features/dashboard/**`, `features/reports/**`, `core/models/transaction.model.ts`, `core/services/transaction.service.ts`, `core/services/report.service.ts`, `core/models/report.model.ts`, `core/utils/**`, `package.json`/lockfile, `docs/api-contract.md`, `docs/board.md`.

## Dependências externas / bloqueios conhecidos
- **FE-2 aprovado** (rota, NavBar, placeholder, enums, `BankAccountService`).
- **BE-2** no backend (endpoints Open Finance e `/api/accounts`, provider `Fake` em Development) para validação manual. Desenvolvimento e QA com `HttpTestingController`.
- **Pluggy real**: fora deste ticket. Para ligar depois: `MoneyMonkeyDocs/03-como-conectar-pluggy.md`, seção 4 (instalar o SDK e descomentar o adapter).
- **Paralelo com FE-4**: arquivos disjuntos. Se os dois rodarem no mesmo working tree, a suíte de um pode quebrar por causa da compilação do outro em andamento. Recomendado: worktrees separadas, ou rodar a suíte final de cada um só depois que os dois terminarem.
