import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { AppComponent } from './app.component';
import { routes } from './app.routes';
import { storeValidSession } from './core/testing/fake-jwt';

describe('AppComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter(routes), provideHttpClient(withXhr()), provideHttpClientTesting()]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('criterio 6 (mvp-1-login-auth): navegar para "/" no AppComponent real renderiza a tela de login', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('input#username')).toBeTruthy();
    expect(compiled.querySelector('input#password')).toBeTruthy();

    // A rota raiz deve exibir A tela de login, não a tela de login em algum
    // lugar do DOM abaixo do template de marketing padrão gerado pelo `ng new`.
    expect(compiled.textContent).not.toContain('Congratulations! Your app is running');
    expect(compiled.querySelector('.pill-group')).toBeFalsy();
  });

  it('não deve exibir a barra de navegação na tela de login ("/")', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-nav-bar')).toBeFalsy();
  });

  it('não deve exibir a barra de navegação em "/login"', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/login');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-nav-bar')).toBeFalsy();
  });

  it('deve exibir a barra de navegação em "/transactions"', async () => {
    storeValidSession();
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/transactions');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-nav-bar')).toBeTruthy();
  });

  it('deve exibir a barra de navegação em "/categories"', async () => {
    storeValidSession();
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/categories');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-nav-bar')).toBeTruthy();
  });
  // --- FE-1 criterio 22: showNav compara so o caminho ---

  async function renderAt(url: string): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(AppComponent);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  for (const url of ['/login?sessionExpired=true&returnUrl=%2Ftransactions', '/?returnUrl=%2Fdashboard', '/login#x']) {
    it(`FE-1 criterio 22: nao exibe a NavBar em ${url}`, async () => {
      const compiled = await renderAt(url);

      expect(TestBed.inject(Router).url).toBe(url);
      expect(compiled.querySelector('app-nav-bar')).toBeFalsy();
    });
  }

  it('FE-1 criterio 22: exibe a NavBar em /dashboard?x=1', async () => {
    storeValidSession();

    const compiled = await renderAt('/dashboard?x=1');

    expect(compiled.querySelector('app-nav-bar')).toBeTruthy();
  });
});
