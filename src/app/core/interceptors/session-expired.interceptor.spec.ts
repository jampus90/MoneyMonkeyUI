import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
  withXhr
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';
import { sessionExpiredInterceptor } from './session-expired.interceptor';

describe('sessionExpiredInterceptor (FE-1)', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let router: Router;
  let navigateSpy: jasmine.Spy;
  let currentUrl: string;

  const api = (path: string) => `${environment.apiBaseUrl}${path}`;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr(), withInterceptors([authInterceptor, sessionExpiredInterceptor])),
        provideHttpClientTesting()
      ]
    });
    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    currentUrl = '/transactions';
    spyOnProperty(router, 'url', 'get').and.callFake(() => currentUrl);
    navigateSpy = spyOn(router, 'navigateByUrl').and.resolveTo(true);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  function login(token = 'T1'): void {
    localStorage.setItem('auth_token', token);
    localStorage.setItem('auth_first_name', 'Ana');
  }

  function respond(method: string, path: string, status: number): void {
    const req = httpMock.expectOne((r) => r.method === method && r.url === api(path));
    if (status === 0) {
      req.error(new ProgressEvent('error'), { status: 0 });
    } else {
      req.flush('erro', { status, statusText: 'Erro' });
    }
  }

  function navigatedUrl(): string {
    const arg = navigateSpy.calls.mostRecent().args[0] as UrlTree | string;
    return typeof arg === 'string' ? arg : router.serializeUrl(arg);
  }

  it('criterio 8: 401 em requisicao autenticada limpa a sessao e navega para a URL de sessao expirada com returnUrl', () => {
    login();
    httpClient.get(api('/api/transaction')).subscribe({ error: () => undefined });

    respond('GET', '/api/transaction', 401);

    expect(authService.getToken()).toBeNull();
    expect(authService.getFirstName()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigatedUrl()).toBe('/login?sessionExpired=true&returnUrl=%2Ftransactions');
  });

  it('criterio 9: o 401 continua sendo propagado ao assinante original', () => {
    login();
    let received: HttpErrorResponse | undefined;
    httpClient.get(api('/api/transaction')).subscribe({ error: (err) => (received = err) });

    respond('GET', '/api/transaction', 401);

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(received?.status).toBe(401);
  });

  it('criterio 10: tres 401 enviados com o mesmo token limpam a sessao e navegam uma unica vez', () => {
    login();
    const logoutSpy = spyOn(authService, 'logout').and.callThrough();
    for (const path of ['/api/transaction', '/api/creditcard', '/api/category']) {
      httpClient.get(api(path)).subscribe({ error: () => undefined });
    }

    respond('GET', '/api/transaction', 401);
    respond('GET', '/api/creditcard', 401);
    respond('GET', '/api/category', 401);

    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
  });

  it('criterio 11: 401 de requisicao enviada com T1 nao afeta nova sessao T2', () => {
    login('T1');
    httpClient.get(api('/api/transaction')).subscribe({ error: () => undefined });
    login('T2');

    respond('GET', '/api/transaction', 401);

    expect(authService.getToken()).toBe('T2');
    expect(authService.getFirstName()).toBe('Ana');
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('criterio 12: 401 em POST /api/auth/login nao altera storage nem navega e o erro e propagado', () => {
    login();
    let status: number | undefined;
    httpClient.post(api('/api/auth/login'), {}).subscribe({ error: (err) => (status = err.status) });

    respond('POST', '/api/auth/login', 401);

    expect(authService.getToken()).toBe('T1');
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(status).toBe(401);
  });

  it('criterio 13: 401 em POST /api/user nao altera storage nem navega', () => {
    login();
    httpClient.post(api('/api/user'), {}).subscribe({ error: () => undefined });

    respond('POST', '/api/user', 401);

    expect(authService.getToken()).toBe('T1');
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('criterio 14: sem token, 401 nao navega nem altera o storage', () => {
    localStorage.setItem('auth_first_name', 'Ana');
    httpClient.get(api('/api/transaction')).subscribe({ error: () => undefined });

    respond('GET', '/api/transaction', 401);

    expect(authService.getFirstName()).toBe('Ana');
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  for (const status of [400, 403, 404, 500, 0]) {
    it(`criterio 15: status ${status} nao altera storage, nao navega e propaga o erro sem mudanca`, () => {
      login();
      let received: HttpErrorResponse | undefined;
      httpClient.get(api('/api/transaction')).subscribe({ error: (err) => (received = err) });

      respond('GET', '/api/transaction', status);

      expect(authService.getToken()).toBe('T1');
      expect(navigateSpy).not.toHaveBeenCalled();
      expect(received?.status).toBe(status);
    });
  }

  it('criterio 16: returnUrl preserva a URL atual completa, com query string, codificada', () => {
    currentUrl = '/credit-cards/7?x=1';
    login();
    httpClient.get(api('/api/creditcard/7')).subscribe({ error: () => undefined });

    respond('GET', '/api/creditcard/7', 401);

    const tree = router.parseUrl(navigatedUrl());
    expect(tree.root.children['primary'].segments.map((s) => s.path)).toEqual(['login']);
    expect(tree.queryParams).toEqual({ sessionExpired: 'true', returnUrl: '/credit-cards/7?x=1' });
  });

  for (const url of ['/', '/login', '/login?sessionExpired=true']) {
    it(`criterio 17: na rota ${url} limpa a sessao e navega sem returnUrl`, () => {
      currentUrl = url;
      login();
      httpClient.get(api('/api/transaction')).subscribe({ error: () => undefined });

      respond('GET', '/api/transaction', 401);

      expect(authService.getToken()).toBeNull();
      expect(navigatedUrl()).toBe('/login?sessionExpired=true');
    });
  }
});
