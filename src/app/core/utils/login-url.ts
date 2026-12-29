// FE-1: montagem da URL de login (sessao expirada / returnUrl) e validacao de
// returnUrl contra open redirect. Usado pelo interceptor, pelo authGuard e pelo login.

import { Router, UrlTree } from '@angular/router';

const LOGIN_PATH = '/login';

function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}

/** returnUrl seguro: caminho interno ("/x", nunca "//" ou "/\"), que nao seja o proprio login. */
export function isSafeReturnUrl(value: string | null | undefined): value is string {
  if (!value || value[0] !== '/' || value[1] === '/' || value[1] === '\\') {
    return false;
  }
  const path = pathOf(value);
  return path !== LOGIN_PATH && !path.startsWith(`${LOGIN_PATH}/`);
}

export function buildLoginUrlTree(
  router: Router,
  options: { sessionExpired: boolean; returnUrl?: string }
): UrlTree {
  const queryParams: Record<string, string> = {};
  if (options.sessionExpired) {
    queryParams['sessionExpired'] = 'true';
  }
  if (isSafeReturnUrl(options.returnUrl) && pathOf(options.returnUrl) !== '/') {
    queryParams['returnUrl'] = options.returnUrl;
  }
  return router.createUrlTree([LOGIN_PATH], { queryParams });
}
