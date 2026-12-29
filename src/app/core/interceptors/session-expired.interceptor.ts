// FE-1: tratamento central de 401. Registrado DEPOIS do authInterceptor, enxerga o
// header Authorization ja anexado. So reage se a requisicao era autenticada e o token
// enviado ainda e o token atual do storage (deduplica 401s paralelos e ignora 401s de
// uma sessao anterior - decisao D6). O erro sempre continua propagado (decisao D2).

import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { buildLoginUrlTree } from '../utils/login-url';

const BEARER_PREFIX = 'Bearer ';

export const sessionExpiredInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const authorization = req.headers.get('Authorization');
  const sentToken = authorization?.startsWith(BEARER_PREFIX) ? authorization.slice(BEARER_PREFIX.length) : null;

  return next(req).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        sentToken !== null &&
        authService.getToken() === sentToken
      ) {
        authService.logout();
        router.navigateByUrl(buildLoginUrlTree(router, { sessionExpired: true, returnUrl: router.url }));
      }
      return throwError(() => error);
    })
  );
};
