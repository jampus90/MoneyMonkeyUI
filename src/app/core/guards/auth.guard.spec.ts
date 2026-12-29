import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { storeExpiredSession, storeValidSession } from '../testing/fake-jwt';

describe('authGuard (FE-1)', () => {
  let router: Router;
  let authService: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    router = TestBed.inject(Router);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => localStorage.clear());

  function run(url: string): boolean | UrlTree {
    return TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot)
    ) as boolean | UrlTree;
  }

  function serialized(result: boolean | UrlTree): string {
    expect(result).toBeInstanceOf(UrlTree);
    return router.serializeUrl(result as UrlTree);
  }

  it('criterio 28: com token valido permite a ativacao', () => {
    storeValidSession();

    expect(run('/dashboard')).toBeTrue();
  });

  it('criterio 26: sem token redireciona para /login?returnUrl=<rota> sem sessionExpired', () => {
    expect(serialized(run('/credit-cards/7'))).toBe('/login?returnUrl=%2Fcredit-cards%2F7');
  });

  it('criterio 27: com token expirado limpa a sessao e redireciona com sessionExpired=true', () => {
    storeExpiredSession();

    expect(serialized(run('/dashboard'))).toBe('/login?sessionExpired=true&returnUrl=%2Fdashboard');
    expect(authService.getToken()).toBeNull();
    expect(authService.getFirstName()).toBeNull();
  });

  it('criterio 27: com token malformado limpa a sessao e redireciona com sessionExpired=true', () => {
    localStorage.setItem('auth_token', 'abc');

    expect(serialized(run('/transactions'))).toBe('/login?sessionExpired=true&returnUrl=%2Ftransactions');
    expect(authService.getToken()).toBeNull();
  });
});
