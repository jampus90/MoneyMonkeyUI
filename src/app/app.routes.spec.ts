import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';

import { ImportedCardInvoiceComponent } from './features/credit-cards/imported-card-invoice.component';
import { routes } from './app.routes';
import { LoginComponent } from './features/login/login.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { TransactionsComponent } from './features/transactions/transactions.component';
import { CategoriesComponent } from './features/categories/categories.component';
import { CreditCardsComponent } from './features/credit-cards/credit-cards.component';
import { CreditCardDetailComponent } from './features/credit-cards/credit-card-detail.component';
import { ReportsComponent } from './features/reports/reports.component';
import { AccountsComponent } from './features/accounts/accounts.component';
import { InvestmentsComponent } from './features/investments/investments.component';
import { authGuard } from './core/guards/auth.guard';
import { storeExpiredSession, storeValidSession } from './core/testing/fake-jwt';

describe('app.routes', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
  });

  afterEach(() => localStorage.clear());

  it('criterio 6: rota raiz (/) renderiza LoginComponent', async () => {
    const harness = await RouterTestingHarness.create();

    const component = await harness.navigateByUrl('/', LoginComponent);

    expect(component).toBeInstanceOf(LoginComponent);
  });

  it('rota /login continua renderizando LoginComponent (mesmo componente da rota raiz)', async () => {
    const harness = await RouterTestingHarness.create();

    const component = await harness.navigateByUrl('/login', LoginComponent);

    expect(component).toBeInstanceOf(LoginComponent);
  });

  it('MVP-7 criterio 1: rota /dashboard renderiza DashboardComponent', async () => {
    storeValidSession();
    const harness = await RouterTestingHarness.create();

    const component = await harness.navigateByUrl('/dashboard', DashboardComponent);

    expect(component).toBeInstanceOf(DashboardComponent);
  });

  it('MVP-7 criterio 4: rota /transactions continua renderizando TransactionsComponent apos a mudanca de destino do login', async () => {
    storeValidSession();
    const harness = await RouterTestingHarness.create();

    const component = await harness.navigateByUrl('/transactions', TransactionsComponent);

    expect(component).toBeInstanceOf(TransactionsComponent);
  });

  // --- FE-1: protecao de rotas ---

  const protectedRoutes: Array<[string, Type<unknown>]> = [
    ['/dashboard', DashboardComponent],
    ['/transactions', TransactionsComponent],
    ['/categories', CategoriesComponent],
    ['/credit-cards', CreditCardsComponent],
    ['/credit-cards/7', CreditCardDetailComponent],
    // FE-2 criterio 10: novas rotas tambem protegidas pelo authGuard do FE-1.
    ['/reports', ReportsComponent],
    ['/accounts', AccountsComponent],
    // FE-6 criterio 7: Investimentos tambem protegido.
    ['/accounts/investments', InvestmentsComponent]
  ];

  function notice(harness: RouterTestingHarness): HTMLElement | null {
    return harness.routeNativeElement?.querySelector('.login-form__notice') ?? null;
  }

  for (const [url, component] of protectedRoutes) {
    it(`FE-1 criterio 26: sem token, ${url} vai para /login?returnUrl sem sessionExpired e sem o aviso`, async () => {
      const harness = await RouterTestingHarness.create();

      const rendered = await harness.navigateByUrl(url);

      expect(rendered).not.toBeInstanceOf(component);
      expect(rendered).toBeInstanceOf(LoginComponent);
      expect(TestBed.inject(Router).url).toBe(`/login?returnUrl=${encodeURIComponent(url)}`);
      expect(notice(harness)).toBeNull();
    });

    it(`FE-1 criterio 27: token expirado em ${url} limpa a sessao e vai para /login?sessionExpired=true&returnUrl com aviso`, async () => {
      storeExpiredSession();
      const harness = await RouterTestingHarness.create();

      const rendered = await harness.navigateByUrl(url);

      expect(rendered).toBeInstanceOf(LoginComponent);
      expect(localStorage.getItem('auth_token')).toBeNull();
      expect(localStorage.getItem('auth_first_name')).toBeNull();
      expect(TestBed.inject(Router).url).toBe(
        `/login?sessionExpired=true&returnUrl=${encodeURIComponent(url)}`
      );
      expect(notice(harness)?.textContent?.trim()).toBe('Sua sessão expirou. Entre novamente.');
    });

    it(`FE-1 criterio 28: token valido em ${url} renderiza o componente da rota`, async () => {
      storeValidSession();
      const harness = await RouterTestingHarness.create();

      const rendered = await harness.navigateByUrl(url, component);

      expect(rendered).toBeInstanceOf(component);
    });
  }

  it('FE-1 criterio 27: token malformado tambem limpa a sessao e mostra o aviso', async () => {
    localStorage.setItem('auth_token', 'abc');
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/dashboard');

    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/login?sessionExpired=true&returnUrl=%2Fdashboard');
  });

  it('FE-1 criterio 29: toda rota exceto "" e "login" tem authGuard em canActivate', () => {
    const unprotected = routes
      .filter((route) => route.path !== '' && route.path !== 'login' && route.path !== '**')
      .filter((route) => !(route.canActivate ?? []).includes(authGuard))
      .map((route) => route.path);

    expect(unprotected).toEqual([]);
  });

  // --- FE-5 (D9): lazy loading de /reports e /accounts ---

  for (const [path, expected] of [
    ['reports', ReportsComponent],
    ['accounts', AccountsComponent]
  ] as Array<[string, Type<unknown>]>) {
    it(`FE-5 criterio 29: rota "${path}" usa loadComponent com authGuard e resolve o componente`, async () => {
      const route = routes.find((r) => r.path === path)!;

      expect(typeof route.loadComponent).toBe('function');
      expect(route.component).toBeUndefined();
      expect(route.canActivate ?? []).toContain(authGuard);
      expect(await route.loadComponent!()).toBe(expected);
    });
  }

  // --- FE-6 criterio 6: /accounts/investments lazy ---

  it('FE-6 criterio 6: rota "accounts/investments" usa loadComponent com authGuard e resolve InvestmentsComponent', async () => {
    const route = routes.find((r) => r.path === 'accounts/investments')!;

    expect(route).toBeTruthy();
    expect(typeof route.loadComponent).toBe('function');
    expect(route.component).toBeUndefined();
    expect(route.canActivate ?? []).toContain(authGuard);
    expect(await route.loadComponent!()).toBe(InvestmentsComponent);
  });

  it('rota da fatura importada usa loadComponent com authGuard', async () => {
    const route = routes.find((r) => r.path === 'credit-cards/imported/:bankAccountId')!;

    expect(route.canActivate ?? []).toContain(authGuard);
    expect(await route.loadComponent!()).toBe(ImportedCardInvoiceComponent);
  });

  it('FE-5 criterio 29: as demais rotas continuam com component (fora do escopo do lazy loading)', () => {
    const eager = routes
      .filter((r) => !['reports', 'accounts', 'accounts/investments', 'credit-cards/imported/:bankAccountId'].includes(r.path!))
      .filter((r) => r.loadComponent != null || r.component == null)
      .map((r) => r.path);

    expect(eager).toEqual([]);
  });

  // D5 revisada pelo usuario (uso pessoal): "/" e "/login" nao tem guard e sempre mostram o login.
  it('FE-1 criterio 30 (D5 revisada): "" e "login" nao tem guard', () => {
    for (const path of ['', 'login']) {
      const route = routes.find((r) => r.path === path);
      expect(route?.canActivate ?? []).toEqual([]);
    }
  });

  for (const url of ['/', '/login', '/login?sessionExpired=true&returnUrl=%2Ftransactions']) {
    it(`FE-1 criterio 30 (D5 revisada): com token valido ${url} continua renderizando o login`, async () => {
      const token = storeValidSession();
      const harness = await RouterTestingHarness.create();

      const rendered = await harness.navigateByUrl(url);

      expect(rendered).toBeInstanceOf(LoginComponent);
      expect(TestBed.inject(Router).url).toBe(url);
      expect(localStorage.getItem('auth_token')).toBe(token);
    });

    it(`FE-1 criterio 30: com token expirado ${url} renderiza o login sem limpar o storage`, async () => {
      const token = storeExpiredSession();
      const harness = await RouterTestingHarness.create();

      const rendered = await harness.navigateByUrl(url);

      expect(rendered).toBeInstanceOf(LoginComponent);
      expect(localStorage.getItem('auth_token')).toBe(token);
    });
  }
});
