// FE-3 (D1): a API decide o adapter (OpenFinanceStatusResponse.provider), nunca uma flag de ambiente.

import { Injectable, inject } from '@angular/core';

import { OpenFinanceProviderType } from '../models/enums.model';
import { OpenFinanceConnectAdapter } from './open-finance-connect.adapter';
import { FakeOpenFinanceConnectAdapter } from './fake-open-finance-connect.adapter';
import { PluggyOpenFinanceConnectAdapter } from './pluggy-open-finance-connect.adapter';

@Injectable({ providedIn: 'root' })
export class OpenFinanceConnectAdapterResolver {
  private readonly fake = inject(FakeOpenFinanceConnectAdapter);
  private readonly pluggy = inject(PluggyOpenFinanceConnectAdapter);

  for(provider: OpenFinanceProviderType): OpenFinanceConnectAdapter | null {
    switch (provider) {
      case OpenFinanceProviderType.Fake:
        return this.fake;
      case OpenFinanceProviderType.Pluggy:
        return this.pluggy;
      default:
        return null;
    }
  }
}
