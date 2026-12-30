// Adapter do widget Pluggy Connect (pacote `pluggy-connect-sdk`). O token vem de
// `POST /api/open-finance/connect-token` e vale 30 min: pedir um novo a cada abertura.
// TODO(validar-pluggy): conferir a ordem dos callbacks com credenciais reais (a doc nao a descreve).

import { Injectable, InjectionToken, inject } from '@angular/core';
import type { PluggyConnectProps } from 'pluggy-connect-sdk';

import { environment } from '../../../environments/environment';
import { OpenFinanceConnectAdapter, OpenFinanceConnectResult } from './open-finance-connect.adapter';

export type PluggyConnectConstructor = new (props: PluggyConnectProps) => { init(): Promise<void> };

/** Carrega o SDK so quando o usuario abre o widget; os testes substituem por um widget falso. */
export const PLUGGY_CONNECT_LOADER = new InjectionToken<() => Promise<PluggyConnectConstructor>>('PLUGGY_CONNECT_LOADER', {
  providedIn: 'root',
  factory: () => () => import('pluggy-connect-sdk').then((sdk) => sdk.PluggyConnect)
});

@Injectable({ providedIn: 'root' })
export class PluggyOpenFinanceConnectAdapter extends OpenFinanceConnectAdapter {
  private readonly loadSdk = inject(PLUGGY_CONNECT_LOADER);

  open(accessToken: string, updateItemId?: string | null): Promise<OpenFinanceConnectResult | null> {
    return this.loadSdk().then(
      (PluggyConnect) =>
        new Promise<OpenFinanceConnectResult | null>((resolve, reject) => {
          // Depois de um erro (ex.: senha errada) o usuario pode tentar de novo no proprio widget,
          // entao o erro so vale se ele fechar sem sucesso.
          let lastError: Error | null = null;

          new PluggyConnect({
            connectToken: accessToken,
            includeSandbox: environment.pluggyIncludeSandbox,
            language: 'pt',
            ...(updateItemId ? { updateItem: updateItemId } : {}),
            onSuccess: ({ item }) => resolve({ itemId: item.id }),
            onError: ({ message }) => {
              lastError = new Error(message || 'Falha no Pluggy Connect');
            },
            onClose: () => (lastError ? reject(lastError) : resolve(null))
          })
            .init()
            .catch(reject);
        })
    );
  }
}
