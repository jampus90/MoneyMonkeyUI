// FE-3: adapter do provider Fake. Nao abre modal: expoe o pedido pendente (isOpen) para o painel
// inline da tela de Contas (D2), que chama choose()/cancel().

import { Injectable, signal } from '@angular/core';

import { OpenFinanceConnectAdapter, OpenFinanceConnectResult } from './open-finance-connect.adapter';

export interface FakeBank {
  itemId: string;
  label: string;
}

/** Itens do provider Fake definidos em docs/api-contract.md (POST /api/open-finance/connections). */
export const FAKE_BANKS: readonly FakeBank[] = [
  { itemId: 'fake-item-aurora', label: 'Banco Aurora (fictício)' },
  { itemId: 'fake-item-horizonte', label: 'Banco Horizonte (fictício)' }
];

@Injectable({ providedIn: 'root' })
export class FakeOpenFinanceConnectAdapter extends OpenFinanceConnectAdapter {
  readonly isOpen = signal(false);
  readonly banks = FAKE_BANKS;

  private resolvePending: ((result: OpenFinanceConnectResult | null) => void) | null = null;

  /** O token do Fake nao e usado para nada alem de satisfazer o contrato do adapter. */
  open(_accessToken: string): Promise<OpenFinanceConnectResult | null> {
    this.settle(null);
    this.isOpen.set(true);
    return new Promise((resolve) => (this.resolvePending = resolve));
  }

  choose(itemId: string): void {
    this.settle({ itemId });
  }

  cancel(): void {
    this.settle(null);
  }

  private settle(result: OpenFinanceConnectResult | null): void {
    const resolve = this.resolvePending;
    this.resolvePending = null;
    this.isOpen.set(false);
    resolve?.(result);
  }
}
