# FE-1 — Sessão expirada: tratamento central de 401, aviso no login e proteção de rotas

## História de usuário
Como usuário do MoneyMonkey, quero ser levado de volta ao login com um aviso claro quando minha sessão expirar, e voltar para a tela em que estava depois de entrar de novo, para que eu não fique preso em telas que só dizem "Não foi possível carregar…" sem saber que basta entrar novamente.

## Origem do ticket
Problema observado em uso real: o JWT emitido por `POST /api/auth/login` vale 60 minutos. Depois disso toda rota autenticada responde **401**, e cada tela trata o 401 como erro genérico de carregamento (ex.: `dashboard.component.ts` "Não foi possível carregar suas transações. Tente novamente.", `categories.component.ts`, `credit-cards.component.ts`, `credit-card-detail.component.ts` critério 16 da MVP-5). Nada limpa a sessão nem leva o usuário ao login. A única saída hoje é clicar em "Sair" (UX-3).

Estado atual relevante (confirmado no código):
- `src/app/core/services/auth.service.ts`: `login()`, `getToken()`, `getFirstName()`, `logout()` (remove `auth_token` e `auth_first_name` do `localStorage`). Não existe nenhuma checagem de validade do token.
- `src/app/core/interceptors/auth.interceptor.ts`: `HttpInterceptorFn` que anexa `Authorization: Bearer <token>`, exceto em `POST /api/auth/login` e `POST /api/user`. Não trata respostas.
- `src/app/app.routes.ts`: nenhuma rota tem guard; `/dashboard` etc. abrem sem token.
- `src/app/features/login/login.component.ts`: após sucesso navega sempre para `/dashboard`; 401 no login mostra "Usuário ou senha inválidos".
- `src/app/app.component.ts`: `showNav` compara `router.url` **exatamente** com `['/', '/login']`. Com query params (ex.: `/login?sessionExpired=true`) a comparação falha e a NavBar apareceria na tela de login. Por isso este ticket precisa tocar `app.component.ts` (ver critério 22).

## Endpoints/DTOs envolvidos
Nenhum endpoint novo nem alterado. **O contrato da API não muda.**

- `POST /api/auth/login` (`docs/api-contract.md`, seção "Auth"): request `LoginRequest { username, password }`, response 200 `LoginResponse { token, expiresAt, userId, firstName, lastName, userType }`, **Response 401: credenciais inválidas**. Esse 401 continua significando "credenciais inválidas" e **não** dispara o fluxo de sessão expirada.
- `POST /api/user`: sem autenticação (excluído pelo interceptor). Também fora do fluxo de sessão expirada.
- Todas as demais rotas exigem `Authorization: Bearer <token>` (`docs/api-contract.md`, seção de autenticação). Um 401 em qualquer uma delas, enviada com o header, é tratado como sessão expirada/inválida.
- `LoginResponse.expiresAt` **não** é persistido nem usado por este ticket: a validade é lida da claim `exp` do próprio JWT (decisão D3), para funcionar também com sessões já gravadas antes deste ticket.

## Glossário (usado nos critérios)
- **Requisição autenticada**: requisição que saiu do `authInterceptor` com o header `Authorization: Bearer <token>` anexado (ou seja, havia token e a rota não está na lista de exclusão).
- **Limpar a sessão**: efeito de `AuthService.logout()` — `localStorage` sem `auth_token` e sem `auth_first_name`.
- **URL de sessão expirada**: `/login?sessionExpired=true&returnUrl=<url codificada>` (nomes de query param fixos: `sessionExpired` e `returnUrl`). Quando não há `returnUrl` válido, o parâmetro `returnUrl` é omitido.
- **returnUrl seguro**: string que começa com `/`, cujo segundo caractere não é `/` nem `\`, e cujo caminho não é `/login` nem começa com `/login?` ou `/login/`. Qualquer outro valor (vazio, ausente, `//evil.com`, `/\evil.com`, `https://evil.com`, `javascript:...`, `dashboard` sem barra, `/login...`) é inseguro e ignorado.
- **Token válido**: string não vazia com 3 partes separadas por `.`, cuja parte do meio decodifica (base64url) para JSON com `exp` numérico, e `exp * 1000 > Date.now()`. Qualquer outra situação (sem 3 partes, base64/JSON inválido, `exp` ausente ou não numérico, `exp * 1000 <= Date.now()`) é **token expirado**.

## Critérios de aceite (Given/When/Then)

### A. Validade do token (AuthService)
O `AuthService` passa a expor um método público síncrono (nome sugerido `isAuthenticated(): boolean`) que retorna `true` somente se houver token válido no storage. A decodificação do JWT é feita sem biblioteca externa (`atob` + troca `-`→`+`, `_`→`/` + padding). Nenhuma dependência nova em `package.json`.

1. Given `localStorage` sem `auth_token`, When `isAuthenticated()` é chamado, Then retorna `false`.
2. Given um token cujo payload tem `exp` = agora + 3600 s (teste controla o relógio com `jasmine.clock().mockDate(...)`), When `isAuthenticated()` é chamado, Then retorna `true`.
3. Given um token cujo payload tem `exp` = agora − 1 s, When `isAuthenticated()` é chamado, Then retorna `false`.
4. Given um token com `exp * 1000` exatamente igual a `Date.now()`, When `isAuthenticated()` é chamado, Then retorna `false` (limite é exclusivo).
5. Given tokens malformados — `"abc"`, `"a.b"`, `"a.%%%.c"` (base64 inválido), `"a.<base64url de 'não-json'>.c"`, payload JSON sem `exp`, payload com `exp: "123"` (string) — When `isAuthenticated()` é chamado para cada um, Then retorna `false` e **nenhuma exceção** é lançada.
6. Given um payload cujo base64url contém os caracteres `-` ou `_` e não tem padding `=`, com `exp` no futuro, When `isAuthenticated()` é chamado, Then retorna `true` (decodificação base64url correta).
7. Given qualquer chamada a `isAuthenticated()`, Then nenhuma requisição HTTP é feita (verificável com `HttpTestingController.verify()`), e o método **não** altera o `localStorage` (não limpa sessão por conta própria).

### B. Tratamento centralizado de 401 (interceptor)
Pode ser implementado no `authInterceptor` existente ou num novo `HttpInterceptorFn` registrado em `app.config.ts` depois do `authInterceptor`. Os testes usam `provideHttpClient(withInterceptors([...]))` + `provideHttpClientTesting()` e um `Router` espionado ou `provideRouter([])`.

8. Given há token no storage e a rota atual do app é `/transactions`, When uma requisição autenticada `GET <apiBaseUrl>/api/transaction` recebe 401, Then a sessão é limpa (`getToken()` e `getFirstName()` retornam `null`), And o app navega para `/login?sessionExpired=true&returnUrl=%2Ftransactions` (verificável pelo `UrlTree`/string passado ao `Router`, ou por `router.url` após `await fixture.whenStable()`).
9. Given o cenário do critério 8, Then o erro 401 **continua sendo propagado** ao assinante original (o `error` do `subscribe` do chamador recebe um `HttpErrorResponse` com `status === 401`). Isso preserva o comportamento já testado nos componentes (ex.: critério 16 da MVP-5).
10. Given há token `T1` no storage, When **três** requisições autenticadas enviadas com `T1` (ex.: `GET /api/transaction`, `GET /api/creditcard`, `GET /api/category`) recebem 401 em sequência, Then `AuthService.logout()` (ou a limpeza equivalente) ocorre **uma única vez** e o `Router` é acionado para a URL de sessão expirada **exatamente uma vez** (`toHaveBeenCalledTimes(1)`).
11. Given uma requisição autenticada enviada com token `T1` está pendente, And o usuário faz login de novo e o storage passa a ter `T2`, When a requisição antiga responde 401, Then a sessão com `T2` **não** é limpa e **não** há navegação (só reage ao 401 se o token atual no storage ainda for o mesmo enviado na requisição).
12. Given `POST <apiBaseUrl>/api/auth/login` responde 401, When o erro passa pelo interceptor, Then o storage **não** é alterado, **não** há navegação, e o erro chega ao `LoginComponent`, que continua exibindo "Usuário ou senha inválidos" (comportamento do MVP-1 inalterado).
13. Given `POST <apiBaseUrl>/api/user` responde 401, Then o storage não é alterado e não há navegação.
14. Given **não** há token no storage, When uma requisição (portanto sem `Authorization`) recebe 401, Then não há navegação nem alteração do storage.
15. Given há token, When uma requisição autenticada recebe 400, 403, 404, 500 ou erro de rede (`status 0`), Then o storage não é alterado, não há navegação e o erro é propagado sem mudança (fora de escopo tratar esses status).
16. Given a rota atual é `/credit-cards/7?x=1`, When ocorre o 401 do critério 8, Then `returnUrl` é a URL atual completa (`/credit-cards/7?x=1`), codificada no query param.
17. Given a rota atual é `/` ou `/login` (ex.: requisição autenticada disparada logo antes de uma navegação ao login), When ocorre o 401, Then a sessão é limpa e a navegação vai para `/login?sessionExpired=true` **sem** `returnUrl`.
18. Given o comportamento existente do `authInterceptor` (MVP-1 critério 1, UX-3 critério 5, exclusões por método+path), Then todos os testes atuais de `auth.interceptor.spec.ts` continuam passando sem alteração de asserções.

### C. Tela de login
19. Given o usuário chega em `/login?sessionExpired=true`, When `LoginComponent` renderiza, Then exibe o texto exato **"Sua sessão expirou. Entre novamente."** num elemento com `role="status"` (seletor estável sugerido: classe `login-form__notice`), acima dos campos ou do botão "Entrar", visível sem rolagem em viewport 375×667.
20. Given o usuário chega em `/login` sem `sessionExpired`, ou com `sessionExpired` diferente de `true` (ex.: `false`, vazio), Then o aviso do critério 19 **não** está no DOM.
21. Given o aviso do critério 19 está visível, When o usuário envia o formulário (submit válido ou inválido), Then o aviso é removido do DOM (a partir daí só aparecem os erros do próprio formulário/login, que continuam com `role="alert"`).
22. Given a URL é `/login?sessionExpired=true&returnUrl=%2Ftransactions` ou `/?returnUrl=%2Fdashboard`, When o app renderiza, Then a NavBar (`app-nav-bar`) **não** aparece: `AppComponent.showNav` passa a comparar só o caminho (sem query string nem fragmento) com `/` e `/login`. Em `/dashboard?x=1` a NavBar continua aparecendo.
23. Given o usuário está em `/login?returnUrl=%2Fcredit-cards%2F7`, When o login responde 200, Then o app navega para `/credit-cards/7` (via `navigateByUrl`, sem alterar o resto do fluxo do MVP-1: token e `firstName` persistidos antes da navegação).
24. Given `returnUrl` ausente ou inseguro — testar cada um: ausente, `""`, `"//evil.com"`, `"/\\evil.com"`, `"https://evil.com"`, `"javascript:alert(1)"`, `"dashboard"`, `"/login"`, `"/login?sessionExpired=true"` — When o login responde 200, Then o app navega para `/dashboard` (comportamento atual do MVP-7).
25. Given login com 401 ou erro de rede vindo de `/login?sessionExpired=true&returnUrl=%2Ftransactions`, Then as mensagens continuam sendo "Usuário ou senha inválidos" / "Erro de conexão. Tente novamente." e não há navegação.

### D. Proteção de rotas (guards)
Guards funcionais (`CanActivateFn`) em `src/app/core/guards/`. Testes de rota via `RouterTestingHarness` em `app.routes.spec.ts`, com `localStorage` limpo em `beforeEach`/`afterEach` para não vazar estado entre testes.

26. Given **não** há token, When o usuário acessa diretamente cada uma das rotas `/dashboard`, `/transactions`, `/categories`, `/credit-cards`, `/credit-cards/7`, Then o componente da rota **não** é instanciado e o app termina em `/login?returnUrl=<rota codificada>` **sem** `sessionExpired` (não houve sessão que expirou), renderizando `LoginComponent` sem o aviso do critério 19.
27. Given há token **expirado ou malformado** (critérios 3–5), When o usuário acessa qualquer rota do critério 26, Then a sessão é limpa (`getToken()` e `getFirstName()` retornam `null`) e o app termina em `/login?sessionExpired=true&returnUrl=<rota codificada>`, com o aviso do critério 19 visível.
28. Given há token válido, When o usuário acessa cada rota do critério 26, Then o componente correspondente é renderizado (testes existentes de `app.routes.spec.ts` para `/dashboard` e `/transactions` passam a gravar um token válido antes de navegar, sem mudar o que verificam).
29. Given o array `routes`, Then **toda** rota exceto `''` e `'login'` tem o guard de autenticação em `canActivate` (teste que percorre `routes` e falha se uma rota nova não tiver o guard; rotas futuras ficam protegidas por padrão). A rota curinga `**`, se for criada no futuro, está fora desta regra.
30. **Decisão D5** — Given há token **válido**, When o usuário acessa `/` ou `/login` (com ou sem query params), Then é redirecionado para `/dashboard` (guard de "visitante" nessas duas rotas). Given não há token, ou o token é expirado/malformado, Then `/` e `/login` renderizam `LoginComponent` normalmente (o guard de visitante não limpa o storage; quem limpa é o guard de autenticação ou o interceptor).
31. Given o usuário clica em "Sair" na NavBar (UX-3), Then o comportamento é o atual: sessão limpa e navegação para `/login` **sem** `sessionExpired` (o aviso não aparece). Testes atuais de `nav-bar.component.spec.ts` continuam passando.

### E. Regressão
32. `npx ng test --watch=false --browsers=ChromeHeadless` passa com 0 falhas, e `npm run build` termina sem erros (warnings de budget de estilo já aceitos no board continuam aceitáveis).

## Casos de borda
- **Várias telas carregando ao mesmo tempo** (o Painel faz 3+ chamadas em paralelo): coberto pelos critérios 10 e 11. A estratégia sugerida é reagir só se o token atual do storage for igual ao token enviado; a primeira resposta 401 limpa a sessão e as seguintes veem storage vazio ou diferente e não fazem nada.
- **Mensagem "Não foi possível carregar…" piscando antes do redirecionamento**: aceitável. Os componentes continuam recebendo o erro (critério 9) e são destruídos com a navegação. Não é preciso mudar nenhum componente de feature.
- **Token expira com a tela aberta e o usuário parado**: nada acontece até a próxima requisição ou navegação. Na próxima navegação o guard (critério 27) leva ao login; na próxima requisição o interceptor (critério 8) faz o mesmo. Timer de expiração proativo está fora de escopo.
- **Relógio do cliente adiantado/atrasado**: sem margem de tolerância. Se o relógio local achar que o token ainda vale, o 401 da API resolve pelo interceptor; se achar que expirou antes, o usuário só entra de novo antes da hora.
- **Sessão anterior sem `auth_first_name`**: limpar a sessão remove as duas chaves de qualquer forma (`removeItem` em chave inexistente não falha).
- **returnUrl com query string** (`/credit-cards/7?x=1`): preservado com encoding (`encodeURIComponent` ou `UrlTree` com `queryParams`), e o login navega para ele com `navigateByUrl`.
- **Open redirect**: só caminhos internos (definição de "returnUrl seguro"). O login nunca usa `window.location` para seguir o `returnUrl`; usa `Router.navigateByUrl`.

## Decisões tomadas pelo PO
- **D1 — Nomes de query param**: `sessionExpired=true` e `returnUrl`. Fixos para os testes do dev e do QA.
- **D2 — O erro 401 continua sendo propagado** aos chamadores (não engolir com `EMPTY`). Mantém os testes atuais dos componentes e evita estado de carregamento preso.
- **D3 — Validade pelo `exp` do JWT**, não por `LoginResponse.expiresAt`. Funciona com tokens já gravados e não exige nova chave de storage. Sem lib externa (não adicionar `jwt-decode`).
- **D4 — Guard sem token → `returnUrl` sem `sessionExpired`; guard com token expirado → `sessionExpired=true`.** O aviso só aparece quando realmente havia uma sessão.
- **D5 — Usuário logado (token válido) que acessa `/` ou `/login` vai para `/dashboard`.** Evita mostrar o formulário a quem já está autenticado. É reversível se o usuário preferir.
- **D6 — Deduplicação por comparação de token** (o token enviado tem que ser igual ao token atual), em vez de flag global com timeout. É determinística e testável sem `fakeAsync`.
- **D7 — Só 401 dispara o fluxo.** 403 e demais status ficam como estão.

## Fora de escopo
- Refresh token ou renovação silenciosa: não existe endpoint no `docs/api-contract.md`.
- Timer que desloga sozinho quando o `exp` chega, ou aviso "sua sessão vai expirar em X minutos".
- Mudar as mensagens de erro dos componentes de feature ou o tratamento de 401 dentro deles.
- Persistir `expiresAt`, `userId`, `lastName` ou `userType`.
- Rota curinga/404.
- Qualquer mudança em `docs/api-contract.md` ou no backend.
- Integração Pluggy/Open Finance.

## Arquivos permitidos
O dev só pode criar ou alterar estes arquivos:
- `src/app/core/**` (ex.: `services/auth.service.ts` e `.spec.ts`, `interceptors/auth.interceptor.ts` e `.spec.ts` ou um novo interceptor + spec, novo `guards/auth.guard.ts` e `guards/guest.guard.ts` + specs, utilitário de JWT/returnUrl + spec, se fizer sentido)
- `src/app/app.routes.ts`, `src/app/app.routes.spec.ts`
- `src/app/app.config.ts` (registro de um eventual novo interceptor) e um eventual `app.config.spec.ts`
- `src/app/app.component.ts`, `src/app/app.component.spec.ts` (só para o critério 22)
- `src/app/features/login/**` (`.ts`, `.html`, `.scss`, `.spec.ts`)

Não podem ser tocados: `docs/api-contract.md`, `docs/board.md` (é do orquestrador), `package.json`/lockfile, componentes de `src/app/features/` que não sejam `login`, e `src/app/shared/**`. A exceção é se um teste existente de outra feature quebrar porque passou a precisar de token válido. Nesse caso o dev ajusta só o setup do teste e registra isso no relatório.

## Dependências externas / bloqueios conhecidos
- Nenhum bloqueio. Para validação manual: entrar, apagar ou editar o `auth_token` no DevTools (ou esperar 60 min) e navegar ou recarregar o Painel. O app deve ir para `/login?sessionExpired=true&returnUrl=%2Fdashboard` com o aviso, e depois do login voltar para `/dashboard`.

> **Revisão de decisão (2026-12-29, pelo usuário):** D5 revertida — usuário já autenticado que acessa `/` ou `/login`
> **continua vendo a tela de login** (sem redirecionamento ao `/dashboard`), pois o app é de uso pessoal. Os critérios
> que dependiam do guard de "visitante" ficam sem efeito; o guard de autenticação nas rotas protegidas permanece.
