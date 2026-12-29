import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { NavBarComponent } from './shared/nav-bar/nav-bar.component';

const HIDDEN_NAV_ROUTES = ['/', '/login'];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavBarComponent],
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.component.scss'
})
export class AppComponent {
  private readonly router = inject(Router);

  get showNav(): boolean {
    // FE-1 criterio 22: compara so o caminho (sem query string nem fragmento).
    const path = this.router.url.split(/[?#]/)[0];
    return !HIDDEN_NAV_ROUTES.includes(path);
  }
}
