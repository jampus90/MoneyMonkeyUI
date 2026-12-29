import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, Params, Router, convertToParamMap } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth.service';
import { LoginResponse } from '../../core/models/auth.model';
import { UserType } from '../../core/models/enums.model';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let router: Router;
  let queryParams: Params;

  const loginResponse: LoginResponse = {
    token: 'fake-jwt-token',
    expiresAt: '2026-08-10T00:00:00Z',
    userId: 1,
    firstName: 'Ana',
    lastName: 'Silva',
    userType: UserType.Pf
  };

  beforeEach(async () => {
    authServiceSpy = jasmine.createSpyObj('AuthService', ['login']);
    queryParams = {};

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        { provide: AuthService, useValue: authServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              get queryParamMap() {
                return convertToParamMap(queryParams);
              }
            }
          }
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    createComponent();
  });

  function createComponent(params: Params = {}): void {
    queryParams = params;
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function setFieldValues(username: string, password: string): void {
    component.form.controls.username.setValue(username);
    component.form.controls.password.setValue(password);
  }

  function submit(): void {
    component.onSubmit();
    fixture.detectChanges();
  }

  it('deve criar o componente', () => {
    expect(component).toBeTruthy();
  });

  it('criterio 1: login com sucesso envia LoginRequest, persiste via AuthService e redireciona (MVP-7: destino /dashboard)', () => {
    authServiceSpy.login.and.returnValue(of(loginResponse));
    setFieldValues('ana', 'senha123');

    submit();

    expect(authServiceSpy.login).toHaveBeenCalledWith({ username: 'ana', password: 'senha123' });
    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
    expect(component.errorMessage).toBeNull();
  });

  it('criterio 2: credenciais invalidas (401) exibe mensagem generica e nao redireciona', () => {
    authServiceSpy.login.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))
    );
    setFieldValues('ana', 'errada');

    submit();

    expect(component.errorMessage).toBe('Usuário ou senha inválidos');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('criterio 3: username vazio bloqueia envio e marca campo obrigatorio', () => {
    setFieldValues('', 'senha123');

    submit();

    expect(authServiceSpy.login).not.toHaveBeenCalled();
    expect(component.form.controls.username.hasError('required')).toBeTrue();
  });

  it('criterio 4: password vazio bloqueia envio e marca campo obrigatorio', () => {
    setFieldValues('ana', '');

    submit();

    expect(authServiceSpy.login).not.toHaveBeenCalled();
    expect(component.form.controls.password.hasError('required')).toBeTrue();
  });

  it('criterio 5: ambos vazios bloqueia envio e marca os dois campos obrigatorios', () => {
    setFieldValues('', '');

    submit();

    expect(authServiceSpy.login).not.toHaveBeenCalled();
    expect(component.form.controls.username.hasError('required')).toBeTrue();
    expect(component.form.controls.password.hasError('required')).toBeTrue();
  });

  it('caso de borda: nao impoe limite de tamanho para username/password (apenas contrato define obrigatoriedade)', () => {
    authServiceSpy.login.and.returnValue(of(loginResponse));
    const longValue = 'a'.repeat(300);
    setFieldValues(longValue, longValue);

    submit();

    expect(component.form.valid).toBeTrue();
    expect(authServiceSpy.login).toHaveBeenCalledWith({ username: longValue, password: longValue });
  });

  it('caso de borda: falha de rede (sem status 401) exibe mensagem de conexao distinta', () => {
    authServiceSpy.login.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    setFieldValues('ana', 'senha123');

    submit();

    expect(component.errorMessage).toBe('Erro de conexão. Tente novamente.');
    expect(component.errorMessage).not.toBe('Usuário ou senha inválidos');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('UX-9 criterio 30: mascote da marca e um SVG inline decorativo, sem imagem externa', () => {
    const mascot: HTMLElement = fixture.nativeElement.querySelector('.login-brand__mascot');
    const svg = mascot.querySelector('svg');

    expect(svg).toBeTruthy();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(mascot.querySelector('img')).toBeNull();
    expect(mascot.innerHTML).not.toContain('url(');
  });
  // --- FE-1: aviso de sessao expirada e returnUrl ---

  function notice(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.login-form__notice');
  }

  it('FE-1 criterio 19: com sessionExpired=true exibe o aviso com role="status" antes dos campos', () => {
    createComponent({ sessionExpired: 'true' });

    const el = notice();
    expect(el?.textContent?.trim()).toBe('Sua sessão expirou. Entre novamente.');
    expect(el?.getAttribute('role')).toBe('status');
    const username: HTMLElement = fixture.nativeElement.querySelector('#username');
    expect(el!.compareDocumentPosition(username) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  for (const params of [{}, { sessionExpired: 'false' }, { sessionExpired: '' }, { sessionExpired: 'TRUE' }]) {
    it(`FE-1 criterio 20: sem o aviso com query params ${JSON.stringify(params)}`, () => {
      createComponent(params);

      expect(notice()).toBeNull();
    });
  }

  it('FE-1 criterio 21: submit invalido remove o aviso', () => {
    createComponent({ sessionExpired: 'true' });
    setFieldValues('', '');

    submit();

    expect(notice()).toBeNull();
  });

  it('FE-1 criterio 21: submit valido remove o aviso e erros seguem com role="alert"', () => {
    createComponent({ sessionExpired: 'true' });
    authServiceSpy.login.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))
    );
    setFieldValues('ana', 'errada');

    submit();

    expect(notice()).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      'Usuário ou senha inválidos'
    );
  });

  it('FE-1 criterio 23: login 200 com returnUrl seguro navega para ele', () => {
    createComponent({ returnUrl: '/credit-cards/7' });
    authServiceSpy.login.and.returnValue(of(loginResponse));
    setFieldValues('ana', 'senha123');

    submit();

    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/credit-cards/7');
  });

  it('FE-1 criterio 23: returnUrl com query string e preservado', () => {
    createComponent({ returnUrl: '/credit-cards/7?x=1' });
    authServiceSpy.login.and.returnValue(of(loginResponse));
    setFieldValues('ana', 'senha123');

    submit();

    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/credit-cards/7?x=1');
  });

  const unsafeReturnUrls: Array<string | undefined> = [
    undefined,
    '',
    '//evil.com',
    '/\\evil.com',
    'https://evil.com',
    'javascript:alert(1)',
    'dashboard',
    '/login',
    '/login?sessionExpired=true'
  ];
  for (const returnUrl of unsafeReturnUrls) {
    it(`FE-1 criterio 24: returnUrl ${JSON.stringify(returnUrl)} navega para /dashboard`, () => {
      createComponent(returnUrl === undefined ? {} : { returnUrl });
      authServiceSpy.login.and.returnValue(of(loginResponse));
      setFieldValues('ana', 'senha123');

      submit();

      expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/dashboard');
    });
  }

  for (const [status, message] of [
    [401, 'Usuário ou senha inválidos'],
    [0, 'Erro de conexão. Tente novamente.']
  ] as const) {
    it(`FE-1 criterio 25: erro ${status} vindo de sessao expirada mostra "${message}" e nao navega`, () => {
      createComponent({ sessionExpired: 'true', returnUrl: '/transactions' });
      authServiceSpy.login.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      setFieldValues('ana', 'senha123');

      submit();

      expect(component.errorMessage).toBe(message);
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });
  }
});
