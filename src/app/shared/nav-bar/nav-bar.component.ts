// Barra de navegação compartilhada entre as telas autenticadas, seguindo o
// layout do topo em docs/design/mockup.pdf (marca MoneyMonkey + links de navegação).
import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { PRIMARY_OUTLET, Router, RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-nav-bar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './nav-bar.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './nav-bar.component.scss'
})
export class NavBarComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  // Lido por getter a cada renderizacao (sem cache), para refletir a sessao atual (UX-9).
  // Nulo/vazio (sessao anterior ao MVP-7) oculta o bloco de usuario.
  get firstName(): string | null {
    const name = this.authService.getFirstName()?.trim();
    return name ? name : null;
  }

  get userInitial(): string {
    return (this.firstName ?? '').charAt(0).toLocaleUpperCase('pt-BR');
  }

  // UX-10: em /transactions o CTA duplicaria o botao da pagina; fica escondido (sem sair do
  // layout). Getter sobre Router.url, porque a NavBar nao e recriada entre navegacoes.
  // Compara so o caminho (sem query string/fragmento).
  get isOnTransactions(): boolean {
    const segments = this.router.parseUrl(this.router.url).root.children[PRIMARY_OUTLET]?.segments ?? [];
    return segments.length === 1 && segments[0].path === 'transactions';
  }

  onLogout(): void {
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }
}
