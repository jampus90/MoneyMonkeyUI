import { ApplicationConfig, LOCALE_ID, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { sessionExpiredInterceptor } from './core/interceptors/session-expired.interceptor';

// Locale pt-BR registrado para que CurrencyPipe ('BRL') e DatePipe usem separador
// decimal/milhar e formato de data compativeis com o mercado brasileiro (ver UX-2).
registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    // FE-5 (D8): toda navegacao (inclusive o "voltar") abre a tela no topo.
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withXhr(), withInterceptors([authInterceptor, sessionExpiredInterceptor])),
    { provide: LOCALE_ID, useValue: 'pt-BR' }
  ]
};
