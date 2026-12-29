import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { buildLoginUrlTree, isSafeReturnUrl } from './login-url';

describe('login-url (FE-1)', () => {
  describe('isSafeReturnUrl', () => {
    for (const url of ['/dashboard', '/transactions', '/credit-cards/7', '/credit-cards/7?x=1', '/loginx']) {
      it(`aceita caminho interno ${url}`, () => {
        expect(isSafeReturnUrl(url)).toBeTrue();
      });
    }

    const unsafe: Array<string | null | undefined> = [
      undefined,
      null,
      '',
      '//evil.com',
      '/\\evil.com',
      'https://evil.com',
      'javascript:alert(1)',
      'dashboard',
      '/login',
      '/login?sessionExpired=true',
      '/login/x',
      '/login#frag'
    ];
    for (const url of unsafe) {
      it(`rejeita ${JSON.stringify(url)}`, () => {
        expect(isSafeReturnUrl(url)).toBeFalse();
      });
    }
  });

  describe('buildLoginUrlTree', () => {
    let router: Router;

    beforeEach(() => {
      TestBed.configureTestingModule({ providers: [provideRouter([])] });
      router = TestBed.inject(Router);
    });

    const build = (sessionExpired: boolean, returnUrl?: string) =>
      router.serializeUrl(buildLoginUrlTree(router, { sessionExpired, returnUrl }));

    it('com sessao expirada e returnUrl seguro', () => {
      expect(build(true, '/transactions')).toBe('/login?sessionExpired=true&returnUrl=%2Ftransactions');
    });

    it('sem sessao expirada inclui so o returnUrl', () => {
      expect(build(false, '/dashboard')).toBe('/login?returnUrl=%2Fdashboard');
    });

    for (const url of ['/', '/login', '//evil.com', undefined]) {
      it(`omite returnUrl inseguro ou raiz (${url})`, () => {
        expect(build(true, url)).toBe('/login?sessionExpired=true');
      });
    }
  });
});
