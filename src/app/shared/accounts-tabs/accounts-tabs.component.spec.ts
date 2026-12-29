// FE-6 criterio 8: navegacao "Contas | Investimentos" (links de rota, nao tablist).
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideRouter } from '@angular/router';

import { AccountsTabsComponent } from './accounts-tabs.component';

@Component({ standalone: true, imports: [AccountsTabsComponent], template: '<app-accounts-tabs />' })
class HostPageComponent {}

const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

describe('AccountsTabsComponent (FE-6)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'accounts', component: HostPageComponent },
          { path: 'accounts/investments', component: HostPageComponent }
        ])
      ]
    });
  });

  async function at(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.detectChanges();
    return harness.routeNativeElement as HTMLElement;
  }

  function links(root: HTMLElement): HTMLAnchorElement[] {
    return Array.from(root.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Contas e investimentos"] a'));
  }

  it('renderiza a nav com os links Contas (/accounts) e Investimentos (/accounts/investments)', async () => {
    const root = await at('/accounts');

    const [contas, investimentos] = links(root);
    expect(links(root).length).toBe(2);
    expect(norm(contas.textContent)).toBe('Contas');
    expect(contas.getAttribute('href')).toBe('/accounts');
    expect(norm(investimentos.textContent)).toBe('Investimentos');
    expect(investimentos.getAttribute('href')).toBe('/accounts/investments');
  });

  it('em /accounts so "Contas" esta ativo', async () => {
    const [contas, investimentos] = links(await at('/accounts'));

    expect(contas.getAttribute('aria-current')).toBe('page');
    expect(contas.classList).toContain('accounts-tabs__link--active');
    expect(investimentos.getAttribute('aria-current')).toBeNull();
    expect(investimentos.classList).not.toContain('accounts-tabs__link--active');
  });

  it('em /accounts/investments so "Investimentos" esta ativo (Contas usa exact)', async () => {
    const [contas, investimentos] = links(await at('/accounts/investments'));

    expect(investimentos.getAttribute('aria-current')).toBe('page');
    expect(investimentos.classList).toContain('accounts-tabs__link--active');
    expect(contas.getAttribute('aria-current')).toBeNull();
    expect(contas.classList).not.toContain('accounts-tabs__link--active');
  });
});
