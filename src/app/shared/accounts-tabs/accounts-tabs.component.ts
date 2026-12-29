// FE-6 (D1): navegacao "Contas | Investimentos" no topo de /accounts e /accounts/investments.
// Sao links de rota (nav + aria-current), nao o padrao ARIA tablist. "Contas" casa exato para
// nao ficar ativo em /accounts/investments.
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-accounts-tabs',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './accounts-tabs.component.html',
  styleUrl: './accounts-tabs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccountsTabsComponent {}
