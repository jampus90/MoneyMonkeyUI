import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { NavBarComponent } from './nav-bar.component';
import { routes } from '../../app.routes';
import { AuthService } from '../../core/services/auth.service';
import { storeValidSession } from '../../core/testing/fake-jwt';

describe('NavBarComponent', () => {
  // FE-1: as rotas autenticadas agora tem authGuard; os testes que navegam precisam de sessao valida.
  beforeEach(async () => {
    localStorage.clear();
    storeValidSession();
    await TestBed.configureTestingModule({
      imports: [NavBarComponent],
      providers: [provideRouter(routes), provideHttpClient(withXhr()), provideHttpClientTesting()]
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('deve renderizar a marca MoneyMonkey', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.nav-bar__wordmark')?.textContent).toContain('MoneyMonkey');
  });

  it('MVP-7 criterio 2: deve renderizar link para Painel apontando para /dashboard', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const link = compiled.querySelector('a[href="/dashboard"]');
    expect(link?.textContent?.trim()).toBe('Painel');
  });

  it('MVP-7 criterio 2: link Painel deve vir antes do link Transações na nav', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('.nav-bar__link')).map((el) =>
      el.textContent?.trim()
    );

    expect(links.indexOf('Painel')).toBeGreaterThanOrEqual(0);
    expect(links.indexOf('Transações')).toBeGreaterThan(links.indexOf('Painel'));
  });

  it('MVP-7 criterio 2: deve marcar o link Painel como ativo quando a rota atual e /dashboard', async () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/dashboard');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const dashboardLink = compiled.querySelector('a[href="/dashboard"]');

    expect(dashboardLink?.classList.contains('nav-bar__link--active')).toBeTrue();
  });

  it('deve renderizar link para Transações apontando para /transactions', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const link = compiled.querySelector('a[href="/transactions"]');
    expect(link?.textContent?.trim()).toBe('Transações');
  });

  it('deve renderizar link para Categorias apontando para /categories', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const link = compiled.querySelector('a[href="/categories"]');
    expect(link?.textContent?.trim()).toBe('Categorias');
  });

  it('deve renderizar link para Cartões apontando para /credit-cards', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const link = compiled.querySelector('a[href="/credit-cards"]');
    expect(link?.textContent?.trim()).toBe('Cartões');
  });

  it('deve marcar como ativo o link da rota atual', async () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/categories');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const categoriesLink = compiled.querySelector('a[href="/categories"]');
    const transactionsLink = compiled.querySelector('a[href="/transactions"]');

    expect(categoriesLink?.classList.contains('nav-bar__link--active')).toBeTrue();
    expect(transactionsLink?.classList.contains('nav-bar__link--active')).toBeFalse();
  });

  it('deve renderizar um botão "Sair" visível', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const logoutButton = compiled.querySelector<HTMLButtonElement>('.nav-bar__logout');

    expect(logoutButton).toBeTruthy();
    expect(logoutButton?.tagName).toBe('BUTTON');
    expect(logoutButton?.textContent?.trim()).toBe('Sair');
  });

  it('ao clicar em "Sair" chama AuthService.logout()', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    const authService = TestBed.inject(AuthService);
    const logoutSpy = spyOn(authService, 'logout');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const logoutButton = compiled.querySelector<HTMLButtonElement>('.nav-bar__logout');
    logoutButton?.click();

    expect(logoutSpy).toHaveBeenCalled();
  });

  it('ao clicar em "Sair" navega para /login', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    const authService = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    spyOn(authService, 'logout');
    const navigateSpy = spyOn(router, 'navigateByUrl');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const logoutButton = compiled.querySelector<HTMLButtonElement>('.nav-bar__logout');
    logoutButton?.click();

    expect(navigateSpy).toHaveBeenCalledWith('/login');
  });

  // --- UX-9: CTA "+ Nova transação" e bloco de usuário ---

  function createWithFirstName(firstName: string | null) {
    const authService = TestBed.inject(AuthService);
    const firstNameSpy = spyOn(authService, 'getFirstName').and.returnValue(firstName);
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();
    return { fixture, firstNameSpy, compiled: fixture.nativeElement as HTMLElement };
  }

  it('UX-9 criterio 23: CTA "+ Nova transação" aponta para /transactions?nova=1, entre os links e o bloco de usuário/Sair', () => {
    const { compiled } = createWithFirstName('ana');

    const cta = compiled.querySelector<HTMLAnchorElement>('a.nav-bar__cta');
    expect(cta).toBeTruthy();
    expect(cta?.textContent?.trim()).toBe('+ Nova transação');
    expect(cta?.getAttribute('href')).toBe('/transactions?nova=1');

    const links = Array.from(compiled.querySelectorAll('.nav-bar__link'));
    const lastLink = links[links.length - 1];
    const user = compiled.querySelector('.nav-bar__user')!;
    const logout = compiled.querySelector('.nav-bar__logout')!;

    expect(lastLink.compareDocumentPosition(cta!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cta!.compareDocumentPosition(user) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cta!.compareDocumentPosition(logout) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('UX-9 criterio 24: CTA em estilo pill vinho', () => {
    const { compiled } = createWithFirstName('ana');

    const cta = compiled.querySelector<HTMLAnchorElement>('a.nav-bar__cta')!;
    const style = getComputedStyle(cta);
    expect(style.backgroundColor).toBe('rgb(124, 34, 66)');
    expect(style.color).toBe('rgb(255, 255, 255)');
    expect(parseFloat(style.borderTopLeftRadius)).toBeGreaterThanOrEqual(999);
  });

  it('UX-9 criterio 25: exibe avatar com a inicial maiúscula (aria-hidden) e o primeiro nome', () => {
    const { compiled } = createWithFirstName('ana');

    const avatar = compiled.querySelector('.nav-bar__avatar');
    expect(avatar?.textContent?.trim()).toBe('A');
    expect(avatar?.getAttribute('aria-hidden')).toBe('true');
    expect(compiled.querySelector('.nav-bar__user-name')?.textContent?.trim()).toBe('ana');
  });

  it('UX-9 criterio 26: sem nome persistido (null) não renderiza o bloco de usuário, mas mantém CTA e Sair', () => {
    const { compiled } = createWithFirstName(null);

    expect(compiled.querySelector('.nav-bar__user')).toBeNull();
    expect(compiled.querySelector('a.nav-bar__cta')).toBeTruthy();
    expect(compiled.querySelector('.nav-bar__logout')).toBeTruthy();
  });

  it('UX-9 criterio 26: nome só com espaços não renderiza o bloco de usuário', () => {
    const { compiled } = createWithFirstName('   ');

    expect(compiled.querySelector('.nav-bar__user')).toBeNull();
    expect(compiled.querySelector('a.nav-bar__cta')).toBeTruthy();
    expect(compiled.querySelector('.nav-bar__logout')).toBeTruthy();
  });

  it('UX-9 criterio 27: nome é lido a cada renderização (getter, sem cache)', () => {
    const { fixture, firstNameSpy, compiled } = createWithFirstName(null);
    expect(compiled.querySelector('.nav-bar__avatar')).toBeNull();

    firstNameSpy.and.returnValue('Bruno');
    fixture.detectChanges();

    expect(compiled.querySelector('.nav-bar__avatar')?.textContent?.trim()).toBe('B');
  });

  it('UX-9 caso de borda: nome com espaços nas pontas é exibido aparado', () => {
    const { compiled } = createWithFirstName('  carla  ');

    expect(compiled.querySelector('.nav-bar__avatar')?.textContent?.trim()).toBe('C');
    expect(compiled.querySelector('.nav-bar__user-name')?.textContent).toBe('carla');
  });

  it('UX-9 caso de borda: inicial acentuada minúscula vira maiúscula (pt-BR)', () => {
    const { compiled } = createWithFirstName('élio');

    expect(compiled.querySelector('.nav-bar__avatar')?.textContent?.trim()).toBe('É');
  });

  it('UX-9 criterio 30: logo da marca e um SVG inline decorativo, sem imagem externa', () => {
    const { compiled } = createWithFirstName('ana');

    const logo = compiled.querySelector<HTMLElement>('.nav-bar__logo')!;
    const svg = logo.querySelector('svg');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(logo.querySelector('img')).toBeNull();
    expect(logo.innerHTML).not.toContain('url(');
  });
  // --- UX-10: contraste do avatar e CTA escondido em /transactions ---

  it('UX-10 criterio 16: avatar com texto var(--mm-color-text) sobre var(--mm-color-accent) (4.52:1)', () => {
    const { compiled } = createWithFirstName('ana');

    const avatar = compiled.querySelector<HTMLElement>('.nav-bar__avatar')!;
    const style = getComputedStyle(avatar);
    expect(style.color).toBe('rgb(43, 36, 29)');
    expect(style.backgroundColor).toBe('rgb(166, 136, 58)');
    expect(avatar.textContent?.trim()).toBe('A');
    expect(avatar.getAttribute('aria-hidden')).toBe('true');
  });

  it('UX-10 caso de borda: avatar com inicial acentuada usa as mesmas cores', () => {
    const { compiled } = createWithFirstName('élio');

    const style = getComputedStyle(compiled.querySelector<HTMLElement>('.nav-bar__avatar')!);
    expect(style.color).toBe('rgb(43, 36, 29)');
    expect(style.backgroundColor).toBe('rgb(166, 136, 58)');
  });

  async function navigateNavBar(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }, url: string) {
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function cta(compiled: HTMLElement): HTMLAnchorElement {
    return compiled.querySelector<HTMLAnchorElement>('a.nav-bar__cta')!;
  }

  for (const url of ['/transactions', '/transactions?nova=1']) {
    it(`UX-10 criterio 17: CTA escondido (visibility hidden) em ${url}`, async () => {
      const { fixture, compiled } = createWithFirstName('ana');

      await navigateNavBar(fixture, url);

      expect(cta(compiled)).toBeTruthy();
      expect(cta(compiled).classList.contains('nav-bar__cta--hidden')).toBeTrue();
      expect(getComputedStyle(cta(compiled)).visibility).toBe('hidden');
    });
  }

  for (const url of ['/dashboard', '/categories', '/credit-cards', '/credit-cards/5']) {
    it(`UX-10 criterio 18: CTA visivel em ${url}`, async () => {
      const { fixture, compiled } = createWithFirstName('ana');

      await navigateNavBar(fixture, url);

      expect(cta(compiled).classList.contains('nav-bar__cta--hidden')).toBeFalse();
      expect(getComputedStyle(cta(compiled)).visibility).toBe('visible');
      expect(cta(compiled).getAttribute('href')).toBe('/transactions?nova=1');
    });
  }

  it('UX-10 criterio 19: CTA acompanha a navegacao sem recriar a NavBar', async () => {
    const { fixture, compiled } = createWithFirstName('ana');
    const instance = fixture.componentInstance;

    await navigateNavBar(fixture, '/transactions');
    expect(getComputedStyle(cta(compiled)).visibility).toBe('hidden');

    await navigateNavBar(fixture, '/dashboard');
    expect(getComputedStyle(cta(compiled)).visibility).toBe('visible');

    await navigateNavBar(fixture, '/transactions');
    expect(getComputedStyle(cta(compiled)).visibility).toBe('hidden');
    expect(fixture.componentInstance).toBe(instance);
  });
  // --- FE-2: links Contas e Relatórios ---

  it('FE-2 criterio 11: links na ordem Painel, Transações, Categorias, Cartões, Contas, Relatórios', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('.nav-bar__links a')).map((el) => el.textContent?.trim());

    expect(links).toEqual(['Painel', 'Transações', 'Categorias', 'Cartões', 'Contas', 'Relatórios']);
  });

  it('FE-2 criterio 11: "Contas" aponta para /accounts e "Relatórios" para /reports, com a classe nav-bar__link', () => {
    const fixture = TestBed.createComponent(NavBarComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const accounts = compiled.querySelector('a[href="/accounts"]');
    const reports = compiled.querySelector('a[href="/reports"]');

    expect(accounts?.textContent?.trim()).toBe('Contas');
    expect(accounts?.classList).toContain('nav-bar__link');
    expect(reports?.textContent?.trim()).toBe('Relatórios');
    expect(reports?.classList).toContain('nav-bar__link');
  });

  for (const [url, label] of [
    ['/reports', 'Relatórios'],
    ['/accounts', 'Contas']
  ]) {
    it(`FE-2 criterio 11: em ${url} o link "${label}" fica ativo (nav-bar__link--active)`, async () => {
      const fixture = TestBed.createComponent(NavBarComponent);
      const router = TestBed.inject(Router);

      await router.navigateByUrl(url);
      fixture.detectChanges();
      await fixture.whenStable();

      const compiled = fixture.nativeElement as HTMLElement;
      const active = Array.from(compiled.querySelectorAll('.nav-bar__link--active')).map((el) => el.textContent?.trim());
      expect(active).toEqual([label]);
    });
  }
});
