import { TestBed } from '@angular/core/testing';

import { OpenFinanceProviderType } from '../models/enums.model';
import { FAKE_BANKS, FakeOpenFinanceConnectAdapter } from './fake-open-finance-connect.adapter';
import { PluggyOpenFinanceConnectAdapter } from './pluggy-open-finance-connect.adapter';
import { OpenFinanceConnectAdapterResolver } from './open-finance-connect-adapter.resolver';

describe('Open Finance connect adapters (FE-3)', () => {
  beforeEach(() => TestBed.configureTestingModule({}));

  describe('criterio 3: resolver', () => {
    it('Fake -> FakeOpenFinanceConnectAdapter, Pluggy -> PluggyOpenFinanceConnectAdapter, None -> null', () => {
      const resolver = TestBed.inject(OpenFinanceConnectAdapterResolver);
      expect(resolver.for(OpenFinanceProviderType.Fake)).toBe(TestBed.inject(FakeOpenFinanceConnectAdapter));
      expect(resolver.for(OpenFinanceProviderType.Pluggy)).toBe(TestBed.inject(PluggyOpenFinanceConnectAdapter));
      expect(resolver.for(OpenFinanceProviderType.None)).toBeNull();
    });
  });

  describe('criterio 4: adapter Fake', () => {
    let adapter: FakeOpenFinanceConnectAdapter;
    beforeEach(() => (adapter = TestBed.inject(FakeOpenFinanceConnectAdapter)));

    it('FAKE_BANKS tem exatamente os 2 bancos do contrato, nesta ordem', () => {
      expect(FAKE_BANKS).toEqual([
        { itemId: 'fake-item-aurora', label: 'Banco Aurora (fictício)' },
        { itemId: 'fake-item-horizonte', label: 'Banco Horizonte (fictício)' }
      ]);
    });

    it('open() abre; choose() resolve com o itemId e fecha', async () => {
      expect(adapter.isOpen()).toBeFalse();
      const result = adapter.open('tok');
      expect(adapter.isOpen()).toBeTrue();
      adapter.choose('fake-item-horizonte');
      expect(await result).toEqual({ itemId: 'fake-item-horizonte' });
      expect(adapter.isOpen()).toBeFalse();
    });

    it('cancel() resolve null e fecha', async () => {
      const result = adapter.open('tok');
      adapter.cancel();
      expect(await result).toBeNull();
      expect(adapter.isOpen()).toBeFalse();
    });

    it('open() com pedido ja aberto resolve o anterior com null', async () => {
      const first = adapter.open('tok-1');
      const second = adapter.open('tok-2');
      expect(await first).toBeNull();
      expect(adapter.isOpen()).toBeTrue();
      adapter.choose('fake-item-aurora');
      expect(await second).toEqual({ itemId: 'fake-item-aurora' });
    });

    it('choose()/cancel() sem pedido aberto nao fazem nada', () => {
      expect(() => adapter.choose('fake-item-aurora')).not.toThrow();
      expect(() => adapter.cancel()).not.toThrow();
      expect(adapter.isOpen()).toBeFalse();
    });
  });

  describe('criterio 5: stub da Pluggy', () => {
    it("open() rejeita com Error('pluggy-connect-sdk não instalado')", async () => {
      const adapter = TestBed.inject(PluggyOpenFinanceConnectAdapter);
      await expectAsync(adapter.open('tok')).toBeRejectedWithError(Error, 'pluggy-connect-sdk não instalado');
    });
  });
});
