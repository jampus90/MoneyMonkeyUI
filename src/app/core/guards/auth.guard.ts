// FE-1: protege rotas autenticadas. Sem token -> login com returnUrl (sem aviso);
// token expirado/malformado -> limpa a sessao e vai ao login com sessionExpired=true.

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { buildLoginUrlTree } from '../utils/login-url';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  if (authService.isAuthenticated()) {
    return true;
  }

  const hadSession = authService.getToken() !== null;
  if (hadSession) {
    authService.logout();
  }
  return buildLoginUrlTree(inject(Router), { sessionExpired: hadSession, returnUrl: state.url });
};
