import { TestBed } from '@angular/core/testing';
import type { PluggyConnectProps } from 'pluggy-connect-sdk';

import { environment } from '../../../environments/environment';
import { OpenFinanceProviderType } from '../models/enums.model';
import { FAKE_BANKS, FakeOpenFinanceConnectAdapter } from './fake-open-finance-connect.adapter';
import { PLUGGY_CONNECT_LOADER, PluggyOpenFinanceConnectAdapter } from './pluggy-open-finance-connect.adapter';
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

  describe('criterio 5: adapter Pluggy', () => {
    let props: PluggyConnectProps;
    let init: jasmine.Spy;
    let adapter: PluggyOpenFinanceConnectAdapter;

    beforeEach(() => {
      init = jasmine.createSpy('init').and.resolveTo();
      class FakePluggyConnect {
        init = init;
        constructor(widgetProps: PluggyConnectProps) {
          props = widgetProps;
        }
      }
      TestBed.overrideProvider(PLUGGY_CONNECT_LOADER, { useValue: () => Promise.resolve(FakePluggyConnect) });
      adapter = TestBed.inject(PluggyOpenFinanceConnectAdapter);
    });

    /** Abre e espera o SDK carregar; devolve em objeto para o await nao esperar o resultado do widget. */
    async function open(updateItemId?: string | null) {
      const result = adapter.open('tok', updateItemId);
      await Promise.resolve();
      await Promise.resolve();
      return { result };
    }

    const success = () => props.onSuccess!({ item: { id: 'item-1' } } as Parameters<NonNullable<PluggyConnectProps['onSuccess']>>[0]);

    it('abre o widget com o connect token e a flag de sandbox do ambiente', async () => {
      const { result } = await open();
      expect(props.connectToken).toBe('tok');
      expect(props.includeSandbox).toBe(environment.pluggyIncludeSandbox);
      expect(init).toHaveBeenCalledTimes(1);
      props.onClose!();
      await result;
    });

    it('so passa updateItem ao widget quando ha item a atualizar', async () => {
      const connecting = await open(null);
      expect('updateItem' in props).toBeFalse();
      props.onClose!();
      await connecting.result;

      const reconnecting = await open('item-1');
      expect(props.updateItem).toBe('item-1');
      props.onClose!();
      await reconnecting.result;
    });

    it('sucesso resolve com o itemId, sem esperar o widget fechar', async () => {
      const { result } = await open();
      success();
      expect(await result).toEqual({ itemId: 'item-1' });
    });

    it('fechar sem conectar resolve null', async () => {
      const { result } = await open();
      props.onClose!();
      expect(await result).toBeNull();
    });

    it('erro seguido de nova tentativa com sucesso resolve com o itemId', async () => {
      const { result } = await open();
      props.onError!({ message: 'senha errada' });
      success();
      props.onClose!();
      expect(await result).toEqual({ itemId: 'item-1' });
    });

    it('erro seguido de fechamento rejeita', async () => {
      const { result } = await open();
      props.onError!({ message: 'senha errada' });
      props.onClose!();
      await expectAsync(result).toBeRejectedWithError(Error, 'senha errada');
    });

    it('falha ao renderizar o widget rejeita', async () => {
      init.and.rejectWith(new Error('sem rede'));
      const { result } = await open();
      await expectAsync(result).toBeRejectedWithError(Error, 'sem rede');
    });
  });
});
