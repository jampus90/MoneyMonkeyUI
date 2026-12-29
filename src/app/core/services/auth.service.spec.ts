import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';

import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { LoginResponse } from '../models/auth.model';
import { UserType } from '../models/enums.model';
import { base64UrlEncode, createFakeJwt } from '../testing/fake-jwt';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  const loginResponse: LoginResponse = {
    token: 'fake-jwt-token',
    expiresAt: '2026-08-10T00:00:00Z',
    userId: 1,
    firstName: 'Ana',
    lastName: 'Silva',
    userType: UserType.Pf
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    localStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('deve enviar POST para /api/auth/login com o LoginRequest informado', () => {
    service.login({ username: 'ana', password: 'senha123' }).subscribe();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'ana', password: 'senha123' });
    req.flush(loginResponse);
  });

  it('deve persistir o token ao receber 200 com LoginResponse', () => {
    service.login({ username: 'ana', password: 'senha123' }).subscribe((res) => {
      expect(res).toEqual(loginResponse);
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    req.flush(loginResponse);

    expect(service.getToken()).toBe('fake-jwt-token');
  });

  it('nao deve persistir token quando a API responde 401', () => {
    service.login({ username: 'ana', password: 'errada' }).subscribe({
      next: () => fail('nao deveria emitir sucesso'),
      error: (err) => expect(err.status).toBe(401)
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(service.getToken()).toBeNull();
  });

  it('nao deve persistir token em falha de rede (sem status HTTP)', () => {
    service.login({ username: 'ana', password: 'senha123' }).subscribe({
      next: () => fail('nao deveria emitir sucesso'),
      error: (err) => expect(err.status).toBe(0)
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    req.error(new ProgressEvent('error'), { status: 0 });

    expect(service.getToken()).toBeNull();
  });

  it('getToken retorna null quando nenhum login foi realizado', () => {
    expect(service.getToken()).toBeNull();
  });

  it('logout remove o token de localStorage e getToken passa a retornar null', () => {
    service.login({ username: 'ana', password: 'senha123' }).subscribe();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    req.flush(loginResponse);

    expect(service.getToken()).toBe('fake-jwt-token');

    service.logout();

    expect(service.getToken()).toBeNull();
    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('logout chamado quando nao ha token nao lanca erro (idempotente)', () => {
    expect(() => service.logout()).not.toThrow();
    expect(service.getToken()).toBeNull();
  });

  // --- MVP-7: persistencia de LoginResponse.firstName ---

  it('MVP-7 criterio 8: getFirstName retorna null quando nenhum login foi realizado', () => {
    expect(service.getFirstName()).toBeNull();
  });

  it('MVP-7 criterio 8: login bem-sucedido persiste firstName e getFirstName passa a retorna-lo', () => {
    service.login({ username: 'ana', password: 'senha123' }).subscribe();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    req.flush(loginResponse);

    expect(service.getFirstName()).toBe('Ana');
  });

  it('MVP-7 criterio 8: logout remove firstName de localStorage e getFirstName volta a retornar null', () => {
    service.login({ username: 'ana', password: 'senha123' }).subscribe();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    req.flush(loginResponse);

    expect(service.getFirstName()).toBe('Ana');

    service.logout();

    expect(service.getFirstName()).toBeNull();
    expect(localStorage.getItem('auth_first_name')).toBeNull();
  });

  // --- FE-1: validade do token (isAuthenticated) ---

  describe('FE-1 isAuthenticated', () => {
    const NOW = new Date('2026-12-29T12:00:00Z');
    const nowSeconds = NOW.getTime() / 1000;

    beforeEach(() => {
      jasmine.clock().install();
      jasmine.clock().mockDate(NOW);
    });

    afterEach(() => jasmine.clock().uninstall());

    function storeToken(token: string): void {
      localStorage.setItem('auth_token', token);
    }

    it('criterio 1: sem auth_token no storage retorna false', () => {
      expect(service.isAuthenticated()).toBeFalse();
    });

    it('criterio 2: token com exp = agora + 3600 s retorna true', () => {
      storeToken(createFakeJwt({ exp: nowSeconds + 3600 }));

      expect(service.isAuthenticated()).toBeTrue();
    });

    it('criterio 3: token com exp = agora - 1 s retorna false', () => {
      storeToken(createFakeJwt({ exp: nowSeconds - 1 }));

      expect(service.isAuthenticated()).toBeFalse();
    });

    it('criterio 4: exp * 1000 exatamente igual a Date.now() retorna false (limite exclusivo)', () => {
      storeToken(createFakeJwt({ exp: nowSeconds }));

      expect(service.isAuthenticated()).toBeFalse();
    });

    const malformed: Array<[string, string]> = [
      ['sem pontos', 'abc'],
      ['duas partes', 'a.b'],
      ['base64 invalido', 'a.%%%.c'],
      ['payload nao-JSON', `a.${base64UrlEncode('não-json')}.c`],
      ['payload sem exp', createFakeJwt({ sub: '1' })],
      ['exp como string', createFakeJwt({ exp: '123' })],
      ['payload JSON null', `a.${base64UrlEncode('null')}.c`]
    ];

    for (const [label, token] of malformed) {
      it(`criterio 5: token malformado (${label}) retorna false sem lancar excecao`, () => {
        storeToken(token);

        expect(() => service.isAuthenticated()).not.toThrow();
        expect(service.isAuthenticated()).toBeFalse();
      });
    }

    it('criterio 6: payload base64url com - ou _ e sem padding, exp futuro, retorna true', () => {
      let filler = '';
      let encoded = '';
      do {
        filler += '?>';
        encoded = base64UrlEncode(JSON.stringify({ exp: nowSeconds + 3600, sub: filler }));
      } while (!/[-_]/.test(encoded) || encoded.length % 4 === 0);
      storeToken(`header.${encoded}.signature`);

      expect(encoded).not.toContain('=');
      expect(service.isAuthenticated()).toBeTrue();
    });

    it('criterio 7: nao faz requisicao HTTP e nao altera o localStorage', () => {
      const expired = createFakeJwt({ exp: nowSeconds - 1 });
      storeToken(expired);
      localStorage.setItem('auth_first_name', 'Ana');

      service.isAuthenticated();

      httpMock.verify();
      expect(localStorage.getItem('auth_token')).toBe(expired);
      expect(localStorage.getItem('auth_first_name')).toBe('Ana');
    });
  });

  it('nao deve persistir firstName quando a API responde 401', () => {
    service.login({ username: 'ana', password: 'errada' }).subscribe({
      next: () => fail('nao deveria emitir sucesso'),
      error: (err) => expect(err.status).toBe(401)
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(service.getFirstName()).toBeNull();
  });
});
