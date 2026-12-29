// FE-3 (D3): stub do widget da Pluggy. O pacote `pluggy-connect-sdk` NAO esta instalado de proposito
// (integracao pre-preparada). Para ligar: MoneyMonkeyDocs/03-como-conectar-pluggy.md, secao 4.

import { Injectable } from '@angular/core';

import { OpenFinanceConnectAdapter, OpenFinanceConnectResult } from './open-finance-connect.adapter';

export const PLUGGY_SDK_MISSING_MESSAGE = 'pluggy-connect-sdk não instalado';

@Injectable({ providedIn: 'root' })
export class PluggyOpenFinanceConnectAdapter extends OpenFinanceConnectAdapter {
  open(_accessToken: string): Promise<OpenFinanceConnectResult | null> {
    return Promise.reject(new Error(PLUGGY_SDK_MISSING_MESSAGE));
  }

  // TODO(validar-pluggy): codigo-alvo, a descomentar depois de `npm i pluggy-connect-sdk`
  // (ver MoneyMonkeyDocs/03-como-conectar-pluggy.md). Conferir nomes de opcoes/callbacks na doc da Pluggy.
  // Sempre pedir um connect-token novo antes de abrir (ConnectTokenResponse.expiresAt vem null na Pluggy).
  //
  // import { PluggyConnect } from 'pluggy-connect-sdk';
  //
  // open(accessToken: string): Promise<OpenFinanceConnectResult | null> {
  //   return new Promise((resolve, reject) => {
  //     let settled = false;
  //     const widget = new PluggyConnect({
  //       connectToken: accessToken,
  //       includeSandbox: false,
  //       onSuccess: ({ item }: { item: { id: string } }) => {
  //         settled = true;
  //         resolve({ itemId: item.id });
  //       },
  //       onError: (error: unknown) => {
  //         settled = true;
  //         reject(error instanceof Error ? error : new Error('Falha no Pluggy Connect'));
  //       },
  //       onClose: () => {
  //         if (!settled) resolve(null);
  //       }
  //     });
  //     widget.init();
  //   });
  // }
}
