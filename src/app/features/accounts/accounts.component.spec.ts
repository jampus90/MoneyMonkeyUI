import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { DatePipe, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideRouter } from '@angular/router';

import { AccountsComponent } from './accounts.component';
import { PluggyOpenFinanceConnectAdapter } from '../../core/open-finance/pluggy-open-finance-connect.adapter';
import { environment } from '../../../environments/environment';
import {
  BankAccountType,
  BankConnectionStatus,
  OpenFinanceProviderType,
  TransactionType
} from '../../core/models/enums.model';
import { BankAccountResponse, BankAccountResponseList } from '../../core/models/bank-account.model';
import {
  BankConnectionResponse,
  BankConnectionResponseList,
  CategoryRuleResponseList,
  OpenFinanceStatusResponse,
  SyncResultResponse
} from '../../core/models/open-finance.model';
import { CategoryResponseList } from '../../core/models/category.model';

registerLocaleData(localePt);

const OF = `${environment.apiBaseUrl}/api/open-finance`;
const ACCOUNTS = `${environment.apiBaseUrl}/api/accounts`;
const CATEGORY = `${environment.apiBaseUrl}/api/category`;
const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();
const datePipe = new DatePipe('pt-BR');

const WIDGET_FAILED_MESSAGE = 'A conexão com o banco não foi concluída. Tente novamente.';

const STATUS_FAKE: OpenFinanceStatusResponse = { provider: OpenFinanceProviderType.Fake, enabled: true, connectionCount: 2 };
const STATUS_NONE: OpenFinanceStatusResponse = { provider: OpenFinanceProviderType.None, enabled: false, connectionCount: 0 };
const STATUS_PLUGGY: OpenFinanceStatusResponse = { provider: OpenFinanceProviderType.Pluggy, enabled: true, connectionCount: 0 };

function account(overrides: Partial<BankAccountResponse>): BankAccountResponse {
  return {
    bankAccountId: 1,
    bankConnectionId: 1,
    institutionName: 'Banco Aurora (fictício)',
    name: 'Conta Corrente',
    type: BankAccountType.Corrente,
    number: null as unknown as undefined,
    balance: 0,
    currencyCode: 'BRL',
    updatedAt: '2026-12-28T13:45:00Z',
    ...overrides
  };
}

const ACC_CORRENTE = account({ bankAccountId: 1, name: 'Conta Corrente', number: '•••• 1234', balance: 4832.17 });
const ACC_CARTAO = account({
  bankAccountId: 2,
  name: 'Cartão Aurora Platinum',
  type: BankAccountType.CartaoCredito,
  balance: 1274.9
});
const ACC_POUPANCA = account({
  bankAccountId: 3,
  bankConnectionId: 2,
  institutionName: 'Banco Horizonte (fictício)',
  name: 'Poupança',
  type: BankAccountType.Poupanca,
  balance: 10250
});

const ACCOUNTS_LIST: BankAccountResponseList = {
  bankAccountResponses: [ACC_CORRENTE, ACC_CARTAO, ACC_POUPANCA],
  totalBalance: 15082.17,
  creditCardBalance: 1274.9
};
const ACCOUNTS_EMPTY: BankAccountResponseList = { bankAccountResponses: [], totalBalance: 0, creditCardBalance: 0 };

function connection(overrides: Partial<BankConnectionResponse>): BankConnectionResponse {
  return {
    bankConnectionId: 1,
    provider: OpenFinanceProviderType.Fake,
    institutionName: 'Banco Aurora (fictício)',
    status: BankConnectionStatus.Ativa,
    statusMessage: null,
    lastSyncAt: '2026-12-28T13:45:00Z',
    consentExpiresAt: '2027-12-28T13:45:00Z',
    createdAt: '2026-12-01T10:00:00Z',
    accounts: [ACC_CORRENTE, ACC_CARTAO],
    investmentCount: 0,
    investmentsBalance: 0,
    ...overrides
  };
}

const CONN_AURORA = connection({});
const CONN_HORIZONTE = connection({
  bankConnectionId: 2,
  institutionName: 'Banco Horizonte (fictício)',
  status: BankConnectionStatus.AcaoNecessaria,
  statusMessage: 'Reautorize o acesso no banco.',
  lastSyncAt: null,
  consentExpiresAt: null,
  accounts: []
});
const CONNECTIONS: BankConnectionResponseList = { bankConnectionResponses: [CONN_AURORA, CONN_HORIZONTE] };

const RULES_EMPTY: CategoryRuleResponseList = { categoryRuleResponses: [] };
const CATEGORIES: CategoryResponseList = {
  categoryResponses: [{ categoryId: 3, name: 'Alimentação', type: TransactionType.Saida }]
};

describe('AccountsComponent (FE-3)', () => {
  let fixture: ComponentFixture<AccountsComponent>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AccountsComponent],
      // FE-6: provideRouter([]) porque a tela passou a ter links (abas Contas | Investimentos e "ver investimentos").
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'pt-BR' }
      ]
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  const el = (): HTMLElement => fixture.nativeElement;
  const q = (selector: string): HTMLElement | null => el().querySelector(selector);
  const qa = (selector: string): HTMLElement[] => Array.from(el().querySelectorAll(selector));
  const section = (name: 'open-finance' | 'balances' | 'connections' | 'rules'): HTMLElement =>
    q(`section[aria-labelledby="${name}-title"]`) as HTMLElement;
  const button = (root: HTMLElement, text: string): HTMLButtonElement | undefined =>
    Array.from(root.querySelectorAll('button')).find((b) => norm(b.textContent) === text) as HTMLButtonElement | undefined;
  const connectButton = () => q('#connect-bank-button') as HTMLButtonElement | null;
  const card = (name: string): HTMLElement =>
    qa('.connection').find((c) => norm(c.querySelector('.connection__title')?.textContent) === name) as HTMLElement;

  const expectGet = (url: string): TestRequest => httpMock.expectOne({ method: 'GET', url });

  function create(): void {
    fixture = TestBed.createComponent(AccountsComponent);
    fixture.detectChanges();
  }

  function flushInitial(
    opts: {
      status?: OpenFinanceStatusResponse;
      connections?: BankConnectionResponseList;
      accounts?: BankAccountResponseList;
      rules?: CategoryRuleResponseList;
      categories?: CategoryResponseList;
    } = {}
  ): void {
    expectGet(`${OF}/status`).flush(opts.status ?? STATUS_FAKE);
    expectGet(`${OF}/connections`).flush(opts.connections ?? CONNECTIONS);
    expectGet(ACCOUNTS).flush(opts.accounts ?? ACCOUNTS_LIST);
    expectGet(`${OF}/category-rules`).flush(opts.rules ?? RULES_EMPTY);
    expectGet(CATEGORY).flush(opts.categories ?? CATEGORIES);
    fixture.detectChanges();
  }

  function expectReloadAfterChange(): void {
    expectGet(`${OF}/status`).flush(STATUS_FAKE);
    expectGet(`${OF}/connections`).flush(CONNECTIONS);
    expectGet(ACCOUNTS).flush(ACCOUNTS_LIST);
    fixture.detectChanges();
  }

  const httpError = (req: TestRequest, status: number, body: object = { message: 'x' }) =>
    status === 0
      ? req.error(new ProgressEvent('error'))
      : req.flush(body, { status, statusText: 'Error' });

  describe('B. carregamento inicial e status', () => {
    it('criterio 6: faz exatamente as 5 requisicoes GET iniciais, sem POST/DELETE', () => {
      create();
      const all = httpMock.match(() => true);
      expect(all.map((r) => `${r.request.method} ${r.request.url}`).sort()).toEqual(
        [`GET ${OF}/status`, `GET ${OF}/connections`, `GET ${ACCOUNTS}`, `GET ${OF}/category-rules`, `GET ${CATEGORY}`].sort()
      );
      all.forEach((r) => r.flush(r.request.url.endsWith('status') ? STATUS_FAKE : {}));
    });

    it('criterio 41: um h1 e os h2 das quatro secoes', () => {
      create();
      flushInitial();
      expect(qa('h1').map((h) => norm(h.textContent))).toEqual(['Contas e conexões']);
      expect(qa('section > h2, section > header h2, section h2').map((h) => norm(h.textContent))).toEqual(
        jasmine.arrayContaining(['Open Finance', 'Saldos', 'Conexões', 'Regras de categoria'])
      );
      expect(norm(section('open-finance').querySelector('h2')?.textContent)).toBe('Open Finance');
      expect(norm(section('balances').querySelector('h2')?.textContent)).toBe('Saldos');
      expect(norm(section('connections').querySelector('h2')?.textContent)).toBe('Conexões');
      expect(norm(section('rules').querySelector('h2')?.textContent)).toBe('Regras de categoria');
    });

    it('criterio 41: todos os botoes fora de formularios sao type="button"', () => {
      create();
      flushInitial();
      qa('button')
        .filter((b) => !b.closest('form'))
        .forEach((b) => expect(b.getAttribute('type')).withContext(norm(b.textContent)).toBe('button'));
    });

    it('criterio 7: status pendente mostra "Carregando..." e nao renderiza "Conectar banco"', () => {
      create();
      const of = section('open-finance');
      expect(norm(of.querySelector('.loading-state')?.textContent)).toBe('Carregando...');
      expect(connectButton()).toBeNull();
      httpMock.match(() => true).forEach((r) => r.flush({}));
    });

    it('criterio 8: provider None mostra o aviso "nao configurado" com role=status e sem botao', () => {
      create();
      flushInitial({ status: STATUS_NONE });
      const notice = section('open-finance').querySelector('[role="status"]') as HTMLElement;
      expect(norm(notice.textContent)).toContain('Open Finance ainda não configurado');
      expect(norm(notice.textContent)).toContain(
        'A conexão com bancos está pré-preparada, mas nenhum provedor está ativo nesta API. Quando ela for configurada, você poderá conectar seus bancos aqui e ver saldos e transações importadas.'
      );
      expect(connectButton()).toBeNull();
      expect(qa('.account').length).toBe(3);
      expect(qa('.connection').length).toBe(2);
      expect(section('rules')).not.toBeNull();
    });

    it('criterio 9: provider Fake mostra botao e aviso de demonstracao', () => {
      create();
      flushInitial();
      expect(norm(connectButton()?.textContent)).toBe('Conectar banco');
      expect(norm(section('open-finance').textContent)).toContain(
        'Modo de demonstração: os bancos e transações são fictícios.'
      );
    });

    it('criterio 10: provider Pluggy mostra botao e nao mostra aviso de demonstracao', () => {
      create();
      flushInitial({ status: STATUS_PLUGGY });
      expect(connectButton()).not.toBeNull();
      expect(norm(section('open-finance').textContent)).not.toContain('Modo de demonstração');
    });

    it('criterio 11: erro no status mostra alerta e "Tentar novamente" refaz so GET status', () => {
      create();
      httpError(expectGet(`${OF}/status`), 500);
      expectGet(`${OF}/connections`).flush(CONNECTIONS);
      expectGet(ACCOUNTS).flush(ACCOUNTS_LIST);
      expectGet(`${OF}/category-rules`).flush(RULES_EMPTY);
      expectGet(CATEGORY).flush(CATEGORIES);
      fixture.detectChanges();

      const of = section('open-finance');
      expect(norm(of.querySelector('[role="alert"]')?.textContent)).toBe('Não foi possível verificar o Open Finance.');
      expect(connectButton()).toBeNull();

      button(of, 'Tentar novamente')!.click();
      fixture.detectChanges();
      expectGet(`${OF}/status`).flush(STATUS_FAKE);
      fixture.detectChanges();
      expect(connectButton()).not.toBeNull();
    });
  });

  describe('C. conectar banco', () => {
    function openFakePanel(): void {
      connectButton()!.click();
      fixture.detectChanges();
      const req = httpMock.expectOne({ method: 'POST', url: `${OF}/connect-token` });
      expect(req.request.body).toEqual({});
      req.flush({ provider: OpenFinanceProviderType.Fake, accessToken: 'fake-connect-token-1', expiresAt: null });
      fixture.detectChanges();
    }

    it('criterio 12: abre o painel inline do Fake com os 2 bancos e foca o primeiro', fakeAsync(() => {
      create();
      flushInitial();
      expect(connectButton()!.getAttribute('aria-controls')).toBe('fake-connect-panel');
      expect(connectButton()!.getAttribute('aria-expanded')).toBe('false');

      openFakePanel();

      const panel = q('#fake-connect-panel') as HTMLElement;
      expect(panel).not.toBeNull();
      expect(norm(panel.textContent)).toContain('Escolha um banco fictício');
      expect(button(panel, 'Banco Aurora (fictício)')).toBeDefined();
      expect(button(panel, 'Banco Horizonte (fictício)')).toBeDefined();
      expect(button(panel, 'Cancelar')).toBeDefined();
      expect(connectButton()!.getAttribute('aria-expanded')).toBe('true');
      expect(document.activeElement).toBe(button(panel, 'Banco Aurora (fictício)')!);

      button(panel, 'Cancelar')!.click();
      flushMicrotasks();
      fixture.detectChanges();
    }));

    it('criterio 13: escolher banco faz POST connections, mostra sucesso, recarrega e devolve o foco', fakeAsync(() => {
      create();
      flushInitial();
      openFakePanel();

      button(q('#fake-connect-panel')!, 'Banco Aurora (fictício)')!.click();
      flushMicrotasks();
      fixture.detectChanges();

      const req = httpMock.expectOne({ method: 'POST', url: `${OF}/connections` });
      expect(req.request.body).toEqual({ itemId: 'fake-item-aurora' });
      expect(q('#fake-connect-panel')).toBeNull();
      expect(connectButton()!.disabled).toBeTrue();
      expect(norm(connectButton()!.textContent)).toBe('Conectando…');

      req.flush(connection({ institutionName: 'Banco Aurora (fictício)' }));
      fixture.detectChanges();
      expectReloadAfterChange();

      const msg = section('open-finance').querySelector('[role="status"].connect-message') as HTMLElement;
      expect(norm(msg.textContent)).toBe('Banco Aurora (fictício) conectado.');
      expect(connectButton()!.disabled).toBeFalse();
      expect(norm(connectButton()!.textContent)).toBe('Conectar banco');
      expect(document.activeElement).toBe(connectButton()!);
    }));

    it('contrato O4: POST connections 200 com status Erro mostra que a conexao precisa de atencao', fakeAsync(() => {
      create();
      flushInitial();
      openFakePanel();
      button(q('#fake-connect-panel')!, 'Banco Aurora (fictício)')!.click();
      flushMicrotasks();
      httpMock
        .expectOne({ method: 'POST', url: `${OF}/connections` })
        .flush(connection({ status: BankConnectionStatus.Erro, statusMessage: 'Falhou.' }));
      fixture.detectChanges();
      expectReloadAfterChange();

      expect(norm(q('.connect-message')?.textContent)).toBe(
        'Banco Aurora (fictício) foi conectado, mas precisa de atenção. Veja os detalhes em Conexões.'
      );
    }));

    it('criterio 14: Cancelar fecha o painel sem POST connections e devolve o foco', fakeAsync(() => {
      create();
      flushInitial();
      openFakePanel();

      button(q('#fake-connect-panel')!, 'Cancelar')!.click();
      flushMicrotasks();
      fixture.detectChanges();

      expect(q('#fake-connect-panel')).toBeNull();
      expect(q('.connect-message')).toBeNull();
      httpMock.expectNone({ method: 'POST', url: `${OF}/connections` });
      expect(document.activeElement).toBe(connectButton()!);
    }));

    it('caso de borda: clique duplo em "Conectar banco" gera um so connect-token', () => {
      create();
      flushInitial();
      connectButton()!.click();
      fixture.detectChanges();
      connectButton()!.click();
      fixture.detectChanges();
      const reqs = httpMock.match({ method: 'POST', url: `${OF}/connect-token` });
      expect(reqs.length).toBe(1);
      httpError(reqs[0], 500);
    });

    describe('criterio 15: provider Pluggy', () => {
      function openPluggyWidget(result: Promise<{ itemId: string } | null>): jasmine.Spy {
        const open = spyOn(TestBed.inject(PluggyOpenFinanceConnectAdapter), 'open').and.returnValue(result);
        create();
        flushInitial({ status: STATUS_PLUGGY });
        connectButton()!.click();
        httpMock
          .expectOne({ method: 'POST', url: `${OF}/connect-token` })
          .flush({ provider: OpenFinanceProviderType.Pluggy, accessToken: 'pluggy-token', expiresAt: null, itemId: null });
        flushMicrotasks();
        fixture.detectChanges();
        return open;
      }

      it('sucesso no widget envia o itemId para POST connections', fakeAsync(() => {
        const open = openPluggyWidget(Promise.resolve({ itemId: 'pluggy-item-1' }));

        expect(open).toHaveBeenCalledOnceWith('pluggy-token', null);
        const req = httpMock.expectOne({ method: 'POST', url: `${OF}/connections` });
        expect(req.request.body).toEqual({ itemId: 'pluggy-item-1' });
        httpError(req, 500);
      }));

      it('falha no widget mostra alerta e nao faz POST connections', fakeAsync(() => {
        openPluggyWidget(Promise.reject(new Error('detalhe interno')));

        const alert = section('open-finance').querySelector('[role="alert"].connect-message') as HTMLElement;
        expect(norm(alert.textContent)).toBe(WIDGET_FAILED_MESSAGE);
        httpMock.expectNone({ method: 'POST', url: `${OF}/connections` });
        expect(connectButton()!.disabled).toBeFalse();
      }));

      it('fechar o widget sem conectar nao mostra mensagem nem faz POST connections', fakeAsync(() => {
        openPluggyWidget(Promise.resolve(null));

        expect(q('.connect-message')).toBeNull();
        httpMock.expectNone({ method: 'POST', url: `${OF}/connections` });
        expect(connectButton()!.disabled).toBeFalse();
      }));
    });

    describe('criterio 16: erros do connect-token', () => {
      const cases: [number, string][] = [
        [409, 'O Open Finance não está configurado nesta API.'],
        [502, 'O provedor de Open Finance não respondeu. Tente novamente em instantes.'],
        [500, 'Erro de conexão. Tente novamente.'],
        [0, 'Erro de conexão. Tente novamente.']
      ];
      cases.forEach(([status, text]) =>
        it(`${status} -> "${text}"`, () => {
          create();
          flushInitial();
          connectButton()!.click();
          httpError(httpMock.expectOne({ method: 'POST', url: `${OF}/connect-token` }), status);
          fixture.detectChanges();
          if (status === 409) {
            expectGet(`${OF}/status`).flush(STATUS_NONE);
            fixture.detectChanges();
          }
          expect(norm(q('[role="alert"].connect-message')?.textContent)).toBe(text);
          if (status !== 409) {
            expect(connectButton()!.disabled).toBeFalse();
            expect(norm(connectButton()!.textContent)).toBe('Conectar banco');
          } else {
            expect(connectButton()).toBeNull();
          }
        })
      );
    });

    describe('criterio 16: erros do POST connections', () => {
      function failCreate(status: number, body: object = { message: 'x' }): void {
        create();
        flushInitial();
        openFakePanel();
        button(q('#fake-connect-panel')!, 'Banco Horizonte (fictício)')!.click();
        flushMicrotasks();
        httpError(httpMock.expectOne({ method: 'POST', url: `${OF}/connections` }), status, body);
        fixture.detectChanges();
      }

      it('400 { message } -> "Não foi possível conectar este banco."', fakeAsync(() => {
        failCreate(400);
        expect(norm(q('[role="alert"].connect-message')?.textContent)).toBe('Não foi possível conectar este banco.');
        expect(connectButton()!.disabled).toBeFalse();
      }));

      it('400 ProblemDetails -> mesma mensagem fixa', fakeAsync(() => {
        failCreate(400, { title: 'One or more validation errors occurred.', status: 400, errors: { ItemId: ['x'] } });
        expect(norm(q('[role="alert"].connect-message')?.textContent)).toBe('Não foi possível conectar este banco.');
      }));

      it('409 -> nao configurado e refaz GET status', fakeAsync(() => {
        failCreate(409);
        expectGet(`${OF}/status`).flush(STATUS_FAKE);
        fixture.detectChanges();
        expect(norm(q('[role="alert"].connect-message')?.textContent)).toBe('O Open Finance não está configurado nesta API.');
      }));

      it('contrato O7: 502 -> mensagem do provedor e recarrega conexoes (a conexao ja foi gravada com Erro)', fakeAsync(() => {
        failCreate(502);
        expectReloadAfterChange();
        expect(norm(q('[role="alert"].connect-message')?.textContent)).toBe(
          'O provedor de Open Finance não respondeu. Tente novamente em instantes.'
        );
        expect(connectButton()!.disabled).toBeFalse();
      }));

      it('rede -> "Erro de conexão. Tente novamente."', fakeAsync(() => {
        failCreate(0);
        expect(norm(q('[role="alert"].connect-message')?.textContent)).toBe('Erro de conexão. Tente novamente.');
      }));
    });
  });

  describe('D. saldos', () => {
    it('criterio 17: total em contas e faturas de cartoes', () => {
      create();
      flushInitial();
      const s = norm(section('balances').textContent);
      expect(s).toContain('Saldo total em contas');
      expect(norm(q('.balances__total-value')?.textContent)).toBe('R$ 15.082,17');
      expect(s).toContain('Faturas de cartões conectados');
      expect(norm(q('.balances__cards-value')?.textContent)).toBe('R$ 1.274,90');
    });

    it('criterio 18: cada conta com nome, instituicao, tipo, numero, saldo e atualizacao, na ordem recebida', () => {
      create();
      flushInitial();
      const items = qa('.account');
      expect(items.map((i) => norm(i.querySelector('.account__name')?.textContent))).toEqual([
        'Conta Corrente',
        'Cartão Aurora Platinum',
        'Poupança'
      ]);
      const first = norm(items[0].textContent);
      expect(first).toContain('Banco Aurora (fictício)');
      expect(first).toContain('Conta corrente');
      expect(first).toContain('•••• 1234');
      expect(norm(items[0].querySelector('.account__balance')?.textContent)).toBe('R$ 4.832,17');
      expect(first).toContain(`Atualizado em ${datePipe.transform(ACC_CORRENTE.updatedAt, 'dd/MM/yyyy HH:mm')}`);
      expect(norm(items[1].textContent)).toContain('Cartão de crédito');
      expect(norm(items[2].textContent)).toContain('Poupança');
      expect(items[1].querySelector('.account__number')).toBeNull();
    });

    it('criterio 18: tipo Outro -> "Outra conta"', () => {
      create();
      flushInitial({
        accounts: { bankAccountResponses: [account({ type: BankAccountType.Outro })], totalBalance: 0, creditCardBalance: 0 }
      });
      expect(norm(q('.account__type')?.textContent)).toBe('Outra conta');
    });

    it('criterio 19: saldo negativo com U+2212 e --negative; cartao com "em aberto"', () => {
      create();
      flushInitial({
        accounts: {
          bankAccountResponses: [account({ balance: -120.5 }), ACC_CARTAO],
          totalBalance: -120.5,
          creditCardBalance: 1274.9
        }
      });
      const [neg, card] = qa('.account__balance');
      expect(norm(neg.textContent)).toBe('\u2212 R$ 120,50');
      expect(neg.classList).toContain('account__balance--negative');
      expect(norm(card.textContent)).toBe('R$ 1.274,90 em aberto');
      expect(card.classList).not.toContain('account__balance--negative');
    });

    it('criterio 20: aviso de cartao so quando ha conta CartaoCredito', () => {
      const warning =
        'Se você conectou um cartão pelo Open Finance, pare de lançar as compras dele manualmente ou em Cartões, para não contar o mesmo gasto duas vezes.';
      create();
      flushInitial();
      expect(norm(section('balances').textContent)).toContain(warning);

      fixture.destroy();
      create();
      flushInitial({
        accounts: { bankAccountResponses: [ACC_CORRENTE], totalBalance: 4832.17, creditCardBalance: 0 }
      });
      expect(norm(section('balances').textContent)).not.toContain(warning);
    });

    it('criterio 21: vazio com provider habilitado', () => {
      create();
      flushInitial({ accounts: ACCOUNTS_EMPTY });
      const empty = section('balances').querySelector('.empty-state') as HTMLElement;
      expect(norm(empty.textContent)).toContain('Nenhuma conta conectada ainda.');
      expect(norm(section('balances').textContent)).toContain('Use “Conectar banco” para trazer seus saldos.');
      expect(q('.balances__total-value')).toBeNull();
    });

    it('criterio 21: vazio com provider desligado nao sugere "Conectar banco"', () => {
      create();
      flushInitial({ status: STATUS_NONE, accounts: ACCOUNTS_EMPTY });
      expect(norm(section('balances').textContent)).toContain('Nenhuma conta conectada ainda.');
      expect(norm(section('balances').textContent)).not.toContain('Use “Conectar banco”');
    });

    it('criterio 22: carregando e erro com "Tentar novamente" que refaz so GET /api/accounts', () => {
      create();
      expect(norm(section('balances').querySelector('.loading-state')?.textContent)).toBe('Carregando...');
      expectGet(`${OF}/status`).flush(STATUS_FAKE);
      expectGet(`${OF}/connections`).flush(CONNECTIONS);
      httpError(expectGet(ACCOUNTS), 500);
      expectGet(`${OF}/category-rules`).flush(RULES_EMPTY);
      expectGet(CATEGORY).flush(CATEGORIES);
      fixture.detectChanges();

      const s = section('balances');
      expect(norm(s.querySelector('[role="alert"]')?.textContent)).toBe('Não foi possível carregar suas contas.');
      button(s, 'Tentar novamente')!.click();
      fixture.detectChanges();
      expectGet(ACCOUNTS).flush(ACCOUNTS_LIST);
      fixture.detectChanges();
      expect(qa('.account').length).toBe(3);
    });
  });

  describe('E. conexoes', () => {
    it('criterio 23: card com titulo, pill de status, sincronizacao, consentimento e contas', () => {
      create();
      flushInitial();
      const aurora = card('Banco Aurora (fictício)');
      const pill = aurora.querySelector('.connection__status') as HTMLElement;
      expect(norm(pill.textContent)).toBe('Ativa');
      expect(pill.classList).toContain('connection__status--ativa');
      expect(norm(aurora.textContent)).toContain(
        `Última sincronização: ${datePipe.transform(CONN_AURORA.lastSyncAt, 'dd/MM/yyyy HH:mm')}`
      );
      expect(norm(aurora.textContent)).toContain(
        `Consentimento válido até ${datePipe.transform(CONN_AURORA.consentExpiresAt, 'dd/MM/yyyy')}`
      );
      expect(norm(aurora.querySelector('.connection__accounts')?.textContent)).toBe('Conta Corrente · Cartão Aurora Platinum');

      const horizonte = card('Banco Horizonte (fictício)');
      expect(norm(horizonte.querySelector('.connection__status')?.textContent)).toBe('Ação necessária');
      expect(horizonte.querySelector('.connection__status')!.classList).toContain('connection__status--acao-necessaria');
      expect(norm(horizonte.textContent)).toContain('Ainda não sincronizada');
      expect(norm(horizonte.textContent)).not.toContain('Consentimento válido até');
      expect(norm(horizonte.querySelector('.connection__accounts')?.textContent)).toBe('Nenhuma conta');
    });

    it('criterio 23: rotulos e classes de todos os status', () => {
      const all: [BankConnectionStatus, string, string][] = [
        [BankConnectionStatus.Pendente, 'Pendente', 'pendente'],
        [BankConnectionStatus.Atualizando, 'Atualizando', 'atualizando'],
        [BankConnectionStatus.Ativa, 'Ativa', 'ativa'],
        [BankConnectionStatus.AcaoNecessaria, 'Ação necessária', 'acao-necessaria'],
        [BankConnectionStatus.Erro, 'Erro', 'erro']
      ];
      create();
      flushInitial({
        connections: {
          bankConnectionResponses: all.map(([status], i) =>
            connection({ bankConnectionId: i + 1, institutionName: `B${i}`, status })
          )
        }
      });
      const pills = qa('.connection__status');
      all.forEach(([, label, cls], i) => {
        expect(norm(pills[i].textContent)).toBe(label);
        expect(pills[i].classList).toContain(`connection__status--${cls}`);
      });
    });

    it('criterio 24: statusMessage como vem; role=alert em Erro/AcaoNecessaria, sem alert em Ativa', () => {
      create();
      flushInitial({
        connections: {
          bankConnectionResponses: [
            CONN_HORIZONTE,
            connection({ bankConnectionId: 3, institutionName: 'Banco Z', statusMessage: 'Tudo certo.' })
          ]
        }
      });
      const msg = card('Banco Horizonte (fictício)').querySelector('.connection__message') as HTMLElement;
      expect(norm(msg.textContent)).toBe('Reautorize o acesso no banco.');
      expect(msg.getAttribute('role')).toBe('alert');
      const ok = card('Banco Z').querySelector('.connection__message') as HTMLElement;
      expect(norm(ok.textContent)).toBe('Tudo certo.');
      expect(ok.getAttribute('role')).toBeNull();
    });

    it('criterio 25: Sincronizar desabilita so o botao do card e mostra o resultado no plural', () => {
      create();
      flushInitial();
      const aurora = card('Banco Aurora (fictício)');
      button(aurora, 'Sincronizar')!.click();
      fixture.detectChanges();
      const req = httpMock.expectOne({ method: 'POST', url: `${OF}/connections/1/sync` });
      const syncing = button(card('Banco Aurora (fictício)'), 'Sincronizando…')!;
      expect(syncing.disabled).toBeTrue();
      expect(button(card('Banco Horizonte (fictício)'), 'Sincronizar')!.disabled).toBeFalse();

      // clique duplo nao gera segunda requisicao
      syncing.click();
      httpMock.expectNone({ method: 'POST', url: `${OF}/connections/1/sync` });

      const result: SyncResultResponse = {
        bankConnectionId: 1,
        status: BankConnectionStatus.Ativa,
        lastSyncAt: '2026-12-29T10:00:00Z',
        accountsCreated: 0,
        accountsUpdated: 2,
        transactionsCreated: 12,
        transactionsUpdated: 1,
        transactionsSkipped: 3,
        investmentsCreated: 0,
        investmentsUpdated: 0,
        investmentsClosed: 0,
        investmentTransactionsCreated: 0,
        investmentTransactionsUpdated: 0
      };
      req.flush(result);
      fixture.detectChanges();
      expectReloadAfterChange();

      const msg = card('Banco Aurora (fictício)').querySelector('.connection__sync-message') as HTMLElement;
      expect(msg.getAttribute('role')).toBe('status');
      expect(norm(msg.textContent)).toBe('Sincronizado: 12 novas, 1 atualizada, 3 ignoradas.');
    });

    it('criterio 25: singular/plural', () => {
      create();
      flushInitial();
      button(card('Banco Aurora (fictício)'), 'Sincronizar')!.click();
      httpMock.expectOne({ method: 'POST', url: `${OF}/connections/1/sync` }).flush({
        bankConnectionId: 1,
        status: BankConnectionStatus.Ativa,
        lastSyncAt: null,
        accountsCreated: 0,
        accountsUpdated: 0,
        transactionsCreated: 1,
        transactionsUpdated: 0,
        transactionsSkipped: 1,
        investmentsCreated: 0,
        investmentsUpdated: 0,
        investmentsClosed: 0,
        investmentTransactionsCreated: 0,
        investmentTransactionsUpdated: 0
      });
      expectReloadAfterChange();
      expect(norm(card('Banco Aurora (fictício)').querySelector('.connection__sync-message')?.textContent)).toBe(
        'Sincronizado: 1 nova, 0 atualizadas, 1 ignorada.'
      );
    });

    it('contrato O3/O4: sync 200 com status Erro nao mostra "Sincronizado" e recarrega as conexoes', () => {
      create();
      flushInitial();
      button(card('Banco Aurora (fictício)'), 'Sincronizar')!.click();
      httpMock.expectOne({ method: 'POST', url: `${OF}/connections/1/sync` }).flush({
        bankConnectionId: 1,
        status: BankConnectionStatus.Erro,
        lastSyncAt: null,
        accountsCreated: 0,
        accountsUpdated: 0,
        transactionsCreated: 0,
        transactionsUpdated: 0,
        transactionsSkipped: 0,
        investmentsCreated: 0,
        investmentsUpdated: 0,
        investmentsClosed: 0,
        investmentTransactionsCreated: 0,
        investmentTransactionsUpdated: 0
      });
      expectReloadAfterChange();
      expect(norm(card('Banco Aurora (fictício)').querySelector('.connection__sync-message')?.textContent)).toBe(
        'A sincronização não foi concluída. Veja o aviso desta conexão.'
      );
    });

    it('contrato BE-3: sync 200 com status Atualizando mostra "Atualizando…" e recarrega as conexoes uma vez', () => {
      create();
      flushInitial();
      button(card('Banco Aurora (fictício)'), 'Sincronizar')!.click();
      httpMock.expectOne({ method: 'POST', url: `${OF}/connections/1/sync` }).flush({
        bankConnectionId: 1,
        status: BankConnectionStatus.Atualizando,
        lastSyncAt: '2026-12-29T10:00:00Z',
        accountsCreated: 0,
        accountsUpdated: 0,
        transactionsCreated: 0,
        transactionsUpdated: 0,
        transactionsSkipped: 0,
        investmentsCreated: 0,
        investmentsUpdated: 0,
        investmentsClosed: 0,
        investmentTransactionsCreated: 0,
        investmentTransactionsUpdated: 0
      });
      fixture.detectChanges();
      expectReloadAfterChange();
      const msg = card('Banco Aurora (fictício)').querySelector('.connection__sync-message') as HTMLElement;
      expect(msg.getAttribute('role')).toBe('status');
      expect(norm(msg.textContent)).toBe(
        'Atualizando… Já existe uma sincronização em andamento para esta conexão. Use “Sincronizar” de novo em instantes para ver o resultado.'
      );
      httpMock.expectNone(`${OF}/connections`);
    });

    it('contrato BE-3: 502 generico do sync (erro interno) mostra a mesma mensagem e recarrega a lista', () => {
      create();
      flushInitial();
      button(card('Banco Aurora (fictício)'), 'Sincronizar')!.click();
      httpMock
        .expectOne({ method: 'POST', url: `${OF}/connections/1/sync` })
        .flush({ message: 'Não foi possível sincronizar com o banco. Tente novamente.' }, { status: 502, statusText: 'Bad Gateway' });
      fixture.detectChanges();
      expectGet(`${OF}/connections`).flush({
        bankConnectionResponses: [connection({ status: BankConnectionStatus.Erro, statusMessage: 'Não foi possível sincronizar com o banco. Tente novamente.' })]
      });
      fixture.detectChanges();
      expect(norm(card('Banco Aurora (fictício)').querySelector('.connection__status')?.textContent)).toBe('Erro');
    });

    describe('criterio 26: erros do sync', () => {
      function failSync(status: number, body: object = { message: 'x' }): void {
        create();
        flushInitial();
        button(card('Banco Aurora (fictício)'), 'Sincronizar')!.click();
        httpError(httpMock.expectOne({ method: 'POST', url: `${OF}/connections/1/sync` }), status, body);
        fixture.detectChanges();
      }
      const alertText = () =>
        norm(card('Banco Aurora (fictício)').querySelector('.connection__sync-message[role="alert"]')?.textContent);

      it('502 -> mensagem e refaz GET connections', () => {
        failSync(502);
        expectGet(`${OF}/connections`).flush(CONNECTIONS);
        fixture.detectChanges();
        expect(alertText()).toBe('Não foi possível sincronizar com o banco. Tente novamente.');
      });

      it('404 -> "Esta conexão não existe mais." e refaz GET connections', () => {
        failSync(404);
        expect(norm(section('connections').textContent)).toContain('Esta conexão não existe mais.');
        expectGet(`${OF}/connections`).flush(CONNECTIONS);
        fixture.detectChanges();
      });

      it('409 nao configurado -> mensagem e refaz GET status', () => {
        failSync(409, { message: 'Open Finance não está configurado.' });
        expect(alertText()).toBe('O Open Finance não está configurado nesta API.');
        expectGet(`${OF}/status`).flush(STATUS_NONE);
        fixture.detectChanges();
        expect(button(card('Banco Aurora (fictício)'), 'Sincronizar')).toBeUndefined();
      });

      it('contrato O2: 409 de outro provedor -> sugere remover e refaz GET status', () => {
        failSync(409, {
          message:
            'Esta conexão foi criada com outro provedor Open Finance e não pode ser usada com o provedor atual. Remova-a e conecte o banco novamente.'
        });
        expect(alertText()).toBe('Esta conexão foi criada com outro provedor de Open Finance. Desconecte e conecte o banco novamente.');
        expectGet(`${OF}/status`).flush(STATUS_FAKE);
        fixture.detectChanges();
      });

      it('rede -> "Erro de conexão. Tente novamente."', () => {
        failSync(0);
        expect(alertText()).toBe('Erro de conexão. Tente novamente.');
      });
    });

    it('criterio 27: provider None esconde Sincronizar/Reconectar e mantem Desconectar', () => {
      create();
      flushInitial({ status: STATUS_NONE });
      qa('.connection').forEach((c) => {
        expect(button(c, 'Sincronizar')).toBeUndefined();
        expect(button(c, 'Reconectar')).toBeUndefined();
        expect(button(c, 'Desconectar')).toBeDefined();
      });
    });

    it('contrato O2: conexao criada com outro provedor esconde Sincronizar/Reconectar e sugere desconectar', () => {
      create();
      flushInitial({ status: STATUS_PLUGGY });
      const c = card('Banco Horizonte (fictício)');
      expect(button(c, 'Sincronizar')).toBeUndefined();
      expect(button(c, 'Reconectar')).toBeUndefined();
      expect(button(c, 'Desconectar')).toBeDefined();
      expect(norm(c.querySelector('.connection__provider-note')?.textContent)).toBe(
        'Esta conexão foi criada com outro provedor de Open Finance. Desconecte e conecte o banco novamente.'
      );
    });

    it('criterio 28: Reconectar repassa o itemId do connect-token ao adapter', fakeAsync(() => {
      const open = spyOn(TestBed.inject(PluggyOpenFinanceConnectAdapter), 'open').and.resolveTo(null);
      create();
      flushInitial();
      button(card('Banco Horizonte (fictício)'), 'Reconectar')!.click();
      httpMock
        .expectOne({ method: 'POST', url: `${OF}/connect-token` })
        .flush({ provider: OpenFinanceProviderType.Pluggy, accessToken: 'tok', itemId: 'item-1' });
      flushMicrotasks();
      expect(open).toHaveBeenCalledOnceWith('tok', 'item-1');
    }));

    it('criterio 28: Reconectar so em AcaoNecessaria e usa connect-token com bankConnectionId', fakeAsync(() => {
      create();
      flushInitial();
      expect(button(card('Banco Aurora (fictício)'), 'Reconectar')).toBeUndefined();
      button(card('Banco Horizonte (fictício)'), 'Reconectar')!.click();
      fixture.detectChanges();
      const tokenReq = httpMock.expectOne({ method: 'POST', url: `${OF}/connect-token` });
      expect(tokenReq.request.body).toEqual({ bankConnectionId: 2 });
      tokenReq.flush({ provider: OpenFinanceProviderType.Fake, accessToken: 'tok' });
      fixture.detectChanges();

      button(q('#fake-connect-panel')!, 'Banco Horizonte (fictício)')!.click();
      flushMicrotasks();
      const req = httpMock.expectOne({ method: 'POST', url: `${OF}/connections` });
      expect(req.request.body).toEqual({ itemId: 'fake-item-horizonte' });
      req.flush(connection({ bankConnectionId: 2, institutionName: 'Banco Horizonte (fictício)' }));
      fixture.detectChanges();
      expectReloadAfterChange();
      expect(norm(q('.connect-message')?.textContent)).toBe('Banco Horizonte (fictício) conectado.');
    }));

    describe('criterios 29-31: desconectar', () => {
      const region = (c: HTMLElement) => c.querySelector('[role="group"].connection__confirm') as HTMLElement | null;

      function openConfirm(name = 'Banco Aurora (fictício)'): HTMLElement {
        button(card(name), 'Desconectar')!.click();
        fixture.detectChanges();
        return region(card(name)) as HTMLElement;
      }

      it('criterio 29: confirmacao inline, checkbox desmarcado, foco em Cancelar, sem window.confirm', () => {
        const confirmSpy = spyOn(window, 'confirm');
        create();
        flushInitial();
        const r = openConfirm();
        const labelId = r.getAttribute('aria-labelledby')!;
        expect(norm(document.getElementById(labelId)?.textContent)).toBe(
          'Desconectar Banco Aurora (fictício)? As contas desta conexão deixam de aparecer no app.'
        );
        const checkbox = r.querySelector('input[type="checkbox"]') as HTMLInputElement;
        expect(checkbox.checked).toBeFalse();
        expect(norm(r.textContent)).toContain('Apagar também as transações importadas desta conexão');
        expect(norm(r.textContent)).toContain('Se não marcar, elas continuam no seu histórico.');
        expect(button(r, 'Confirmar desconexão')).toBeDefined();
        expect(document.activeElement).toBe(button(r, 'Cancelar')!);
        expect(confirmSpy).not.toHaveBeenCalled();
      });

      it('criterio 30: Cancelar fecha sem DELETE e devolve o foco', () => {
        create();
        flushInitial();
        const r = openConfirm();
        button(r, 'Cancelar')!.click();
        fixture.detectChanges();
        expect(region(card('Banco Aurora (fictício)'))).toBeNull();
        httpMock.expectNone((req) => req.method === 'DELETE');
        expect(document.activeElement).toBe(button(card('Banco Aurora (fictício)'), 'Desconectar')!);
      });

      it('criterio 30: confirmar sem marcar envia deleteTransactions=false e mostra sucesso na secao', () => {
        create();
        flushInitial();
        const r = openConfirm();
        button(r, 'Confirmar desconexão')!.click();
        fixture.detectChanges();
        const req = httpMock.expectOne((x) => x.method === 'DELETE' && x.url === `${OF}/connections/1`);
        expect(req.request.params.get('deleteTransactions')).toBe('false');
        const pending = button(region(card('Banco Aurora (fictício)'))!, 'Desconectando…')!;
        expect(pending.disabled).toBeTrue();

        req.flush(null, { status: 204, statusText: 'No Content' });
        fixture.detectChanges();
        expectGet(`${OF}/status`).flush(STATUS_FAKE);
        expectGet(`${OF}/connections`).flush({ bankConnectionResponses: [CONN_HORIZONTE] });
        expectGet(ACCOUNTS).flush(ACCOUNTS_LIST);
        fixture.detectChanges();

        const msg = section('connections').querySelector('[role="status"].connections__message') as HTMLElement;
        expect(norm(msg.textContent)).toBe('Banco Aurora (fictício) foi desconectado.');
        expect(msg.closest('.connection')).toBeNull();
        expect(card('Banco Aurora (fictício)')).toBeUndefined();
      });

      it('criterio 30: checkbox marcado envia deleteTransactions=true; 404 tratado como sucesso', () => {
        create();
        flushInitial();
        const r = openConfirm();
        const checkbox = r.querySelector('input[type="checkbox"]') as HTMLInputElement;
        checkbox.click();
        fixture.detectChanges();
        button(r, 'Confirmar desconexão')!.click();
        const req = httpMock.expectOne((x) => x.method === 'DELETE' && x.url === `${OF}/connections/1`);
        expect(req.request.params.get('deleteTransactions')).toBe('true');
        httpError(req, 404);
        fixture.detectChanges();
        expectReloadAfterChange();
        expect(norm(q('.connections__message')?.textContent)).toBe('Banco Aurora (fictício) foi desconectado.');
      });

      it('criterio 30: outro erro mostra alerta no card e mantem a confirmacao aberta', () => {
        create();
        flushInitial();
        const r = openConfirm();
        button(r, 'Confirmar desconexão')!.click();
        httpError(httpMock.expectOne((x) => x.method === 'DELETE'), 500);
        fixture.detectChanges();
        const open = region(card('Banco Aurora (fictício)'))!;
        expect(open).not.toBeNull();
        expect(norm(card('Banco Aurora (fictício)').querySelector('[role="alert"]')?.textContent)).toBe(
          'Não foi possível desconectar. Tente novamente.'
        );
        expect(button(open, 'Confirmar desconexão')!.disabled).toBeFalse();
      });

      it('criterio 31: so uma confirmacao aberta por vez', () => {
        create();
        flushInitial();
        openConfirm('Banco Aurora (fictício)');
        openConfirm('Banco Horizonte (fictício)');
        expect(qa('.connection__confirm').length).toBe(1);
        expect(region(card('Banco Horizonte (fictício)'))).not.toBeNull();
      });
    });

    it('criterio 32: vazio', () => {
      create();
      flushInitial({ connections: { bankConnectionResponses: [] } });
      expect(norm(section('connections').querySelector('.empty-state')?.textContent)).toBe('Nenhum banco conectado.');
    });

    it('criterio 33: carregando e erro com "Tentar novamente" que refaz so GET connections', () => {
      create();
      expect(norm(section('connections').querySelector('.loading-state')?.textContent)).toBe('Carregando...');
      expectGet(`${OF}/status`).flush(STATUS_FAKE);
      httpError(expectGet(`${OF}/connections`), 500);
      expectGet(ACCOUNTS).flush(ACCOUNTS_LIST);
      expectGet(`${OF}/category-rules`).flush(RULES_EMPTY);
      expectGet(CATEGORY).flush(CATEGORIES);
      fixture.detectChanges();

      const s = section('connections');
      expect(norm(s.querySelector('[role="alert"]')?.textContent)).toBe('Não foi possível carregar suas conexões.');
      button(s, 'Tentar novamente')!.click();
      fixture.detectChanges();
      expectGet(`${OF}/connections`).flush(CONNECTIONS);
      fixture.detectChanges();
      expect(qa('.connection').length).toBe(2);
    });
  });

  // ------------------------------------------------------------------ FE-5 (QA-04 e QA-05)
  describe('FE-5', () => {
    const SYNC_OK = (id: number): SyncResultResponse => ({
      bankConnectionId: id,
      status: BankConnectionStatus.Ativa,
      lastSyncAt: '2026-12-29T10:00:00Z',
      accountsCreated: 0,
      accountsUpdated: 1,
      transactionsCreated: 2,
      transactionsUpdated: 0,
      transactionsSkipped: 0,
      investmentsCreated: 0,
      investmentsUpdated: 0,
      investmentsClosed: 0,
      investmentTransactionsCreated: 0,
      investmentTransactionsUpdated: 0
    });
    const connectionsTitle = () => q('h2#connections-title') as HTMLElement;
    const confirmRegion = (name: string) => card(name).querySelector('.connection__confirm') as HTMLElement | null;
    const syncMessage = (name: string) => card(name).querySelector('.connection__sync-message');

    /** Mostra connectMessage "Banco Aurora (fictício) conectado." (usar dentro de fakeAsync). */
    function connectAurora(): void {
      connectButton()!.click();
      fixture.detectChanges();
      httpMock
        .expectOne({ method: 'POST', url: `${OF}/connect-token` })
        .flush({ provider: OpenFinanceProviderType.Fake, accessToken: 'fake-connect-token-1', expiresAt: null });
      fixture.detectChanges();
      button(q('#fake-connect-panel')!, 'Banco Aurora (fictício)')!.click();
      flushMicrotasks();
      httpMock.expectOne({ method: 'POST', url: `${OF}/connections` }).flush(CONN_AURORA);
      fixture.detectChanges();
      expectReloadAfterChange();
      expect(norm(q('.connect-message')?.textContent)).toBe('Banco Aurora (fictício) conectado.');
    }

    function syncCard(name: string, id: number): void {
      startSync(name);
      finishSync(id);
    }

    function startSync(name: string): void {
      button(card(name), 'Sincronizar')!.click();
      fixture.detectChanges();
    }

    function finishSync(id: number): void {
      httpMock.expectOne({ method: 'POST', url: `${OF}/connections/${id}/sync` }).flush(SYNC_OK(id));
      fixture.detectChanges();
      expectReloadAfterChange();
    }

    /** connectMessage e uma cardMessage ao mesmo tempo: o sync comeca antes e termina depois do Conectar. */
    function connectAuroraWhileSyncing(name: string, id: number): void {
      startSync(name);
      connectAurora();
      finishSync(id);
      expect(q('.connect-message')).not.toBeNull();
      expect(syncMessage(name)).not.toBeNull();
    }

    function disconnect(name: string, id: number, status: 204 | 404, remaining: BankConnectionResponse[]): void {
      button(card(name), 'Desconectar')!.click();
      fixture.detectChanges();
      button(confirmRegion(name)!, 'Confirmar desconexão')!.click();
      fixture.detectChanges();
      const req = httpMock.expectOne((x) => x.method === 'DELETE' && x.url === `${OF}/connections/${id}`);
      if (status === 204) {
        req.flush(null, { status: 204, statusText: 'No Content' });
      } else {
        httpError(req, 404);
      }
      fixture.detectChanges();
      expectGet(`${OF}/status`).flush(STATUS_FAKE);
      expectGet(`${OF}/connections`).flush({ bankConnectionResponses: remaining });
      expectGet(ACCOUNTS).flush(ACCOUNTS_LIST);
      fixture.detectChanges();
    }

    it('criterio 2 (QA-03): aviso de demonstracao usa --mm-color-accent-text', () => {
      create();
      flushInitial();

      const demo = q('.of-on__demo') as HTMLElement;
      expect(norm(demo.textContent)).toBe('Modo de demonstração: os bancos e transações são fictícios.');
      expect(getComputedStyle(demo).color).toBe('rgb(118, 95, 34)');
    });

    describe('D. foco apos desconectar (criterio 18)', () => {
      for (const status of [204, 404] as const) {
        it(`${status}: foco vai para h2#connections-title (tabindex="-1")`, () => {
          create();
          flushInitial();

          disconnect('Banco Aurora (fictício)', 1, status, [CONN_HORIZONTE]);

          expect(connectionsTitle().getAttribute('tabindex')).toBe('-1');
          expect(document.activeElement).toBe(connectionsTitle());
        });
      }

      it('caso de borda: desconectar a ultima conexao mostra o vazio e mantem o foco no titulo', () => {
        create();
        flushInitial({ connections: { bankConnectionResponses: [CONN_AURORA] } });

        disconnect('Banco Aurora (fictício)', 1, 204, []);

        expect(norm(section('connections').querySelector('.empty-state')?.textContent)).toBe('Nenhum banco conectado.');
        expect(document.activeElement).toBe(connectionsTitle());
      });

      it('erro 500: o foco fica no painel de confirmacao, que continua aberto (FE-3)', () => {
        create();
        flushInitial();
        button(card('Banco Aurora (fictício)'), 'Desconectar')!.click();
        fixture.detectChanges();
        const confirmSubmit = button(confirmRegion('Banco Aurora (fictício)')!, 'Confirmar desconexão')!;
        confirmSubmit.click();
        fixture.detectChanges();
        httpError(httpMock.expectOne((x) => x.method === 'DELETE'), 500);
        fixture.detectChanges();

        expect(confirmRegion('Banco Aurora (fictício)')).not.toBeNull();
        expect(confirmRegion('Banco Aurora (fictício)')!.contains(document.activeElement)).toBeTrue();
        expect(document.activeElement).not.toBe(connectionsTitle());
      });
    });

    describe('E. mensagens de retorno (criterios 20-23, D6)', () => {
      it('criterio 20: iniciar "Conectar banco" remove a mensagem de Conexoes antes da resposta do connect-token', () => {
        create();
        flushInitial();
        disconnect('Banco Aurora (fictício)', 1, 204, [CONN_HORIZONTE]);
        expect(norm(q('.connections__message')?.textContent)).toBe('Banco Aurora (fictício) foi desconectado.');

        connectButton()!.click();
        fixture.detectChanges();

        expect(q('.connections__message')).toBeNull();
        httpError(httpMock.expectOne({ method: 'POST', url: `${OF}/connect-token` }), 500);
      });

      it('criterio 20: "Reconectar" tambem limpa as mensagens anteriores', () => {
        create();
        flushInitial();
        syncCard('Banco Aurora (fictício)', 1);
        expect(syncMessage('Banco Aurora (fictício)')).not.toBeNull();

        button(card('Banco Horizonte (fictício)'), 'Reconectar')!.click();
        fixture.detectChanges();

        expect(syncMessage('Banco Aurora (fictício)')).toBeNull();
        httpError(httpMock.expectOne({ method: 'POST', url: `${OF}/connect-token` }), 500);
      });

      it('criterio 21 (QA-05): conectar e depois desconectar outra conexao mostra so "<instituicao> foi desconectado."', fakeAsync(() => {
        create();
        flushInitial();
        connectAurora();

        disconnect('Banco Horizonte (fictício)', 2, 204, [CONN_AURORA]);

        expect(q('.connect-message')).toBeNull();
        expect(qa('.connections__message').map((m) => norm(m.textContent))).toEqual([
          'Banco Horizonte (fictício) foi desconectado.'
        ]);
      }));

      it('criterio 22: "Sincronizar" em Y limpa connectMessage e a mensagem do card X; ao fim so Y mostra mensagem', fakeAsync(() => {
        create();
        flushInitial();
        connectAuroraWhileSyncing('Banco Aurora (fictício)', 1);

        button(card('Banco Horizonte (fictício)'), 'Sincronizar')!.click();
        fixture.detectChanges();

        expect(q('.connect-message')).toBeNull();
        expect(syncMessage('Banco Aurora (fictício)')).toBeNull();

        httpMock.expectOne({ method: 'POST', url: `${OF}/connections/2/sync` }).flush(SYNC_OK(2));
        fixture.detectChanges();
        expectReloadAfterChange();

        expect(syncMessage('Banco Aurora (fictício)')).toBeNull();
        expect(syncMessage('Banco Horizonte (fictício)')).not.toBeNull();
        expect(qa('.connection__sync-message').length).toBe(1);
        expect(q('.connect-message')).toBeNull();
      }));

      it('caso de borda: duas sincronizacoes simultaneas; a resposta da primeira aparece no card dela', () => {
        create();
        flushInitial();
        button(card('Banco Aurora (fictício)'), 'Sincronizar')!.click();
        button(card('Banco Horizonte (fictício)'), 'Sincronizar')!.click();
        fixture.detectChanges();

        httpMock.expectOne({ method: 'POST', url: `${OF}/connections/1/sync` }).flush(SYNC_OK(1));
        fixture.detectChanges();
        expectReloadAfterChange();
        httpMock.expectOne({ method: 'POST', url: `${OF}/connections/2/sync` }).flush(SYNC_OK(2));
        fixture.detectChanges();
        expectReloadAfterChange();

        expect(syncMessage('Banco Aurora (fictício)')).not.toBeNull();
        expect(syncMessage('Banco Horizonte (fictício)')).not.toBeNull();
      });

      it('criterio 23: abrir e cancelar a confirmacao de desconexao nao limpa mensagens', fakeAsync(() => {
        create();
        flushInitial();
        connectAuroraWhileSyncing('Banco Horizonte (fictício)', 2);

        button(card('Banco Aurora (fictício)'), 'Desconectar')!.click();
        fixture.detectChanges();
        button(confirmRegion('Banco Aurora (fictício)')!, 'Cancelar')!.click();
        fixture.detectChanges();

        expect(norm(q('.connect-message')?.textContent)).toBe('Banco Aurora (fictício) conectado.');
        expect(syncMessage('Banco Horizonte (fictício)')).not.toBeNull();
      }));

      it('criterio 23: cancelar o painel do Fake nao limpa nem cria mensagens', fakeAsync(() => {
        create();
        flushInitial();
        connectButton()!.click();
        fixture.detectChanges();
        httpMock
          .expectOne({ method: 'POST', url: `${OF}/connect-token` })
          .flush({ provider: OpenFinanceProviderType.Fake, accessToken: 'fake-connect-token-1', expiresAt: null });
        fixture.detectChanges();
        // Mensagem que chega com o painel aberto (resultado de um sync iniciado antes).
        const component = fixture.componentInstance;
        component.cardMessages.set(2, { text: 'Sincronizado: 1 nova.', kind: 'status' });
        fixture.detectChanges();

        button(q('#fake-connect-panel')!, 'Cancelar')!.click();
        flushMicrotasks();
        fixture.detectChanges();

        expect(norm(syncMessage('Banco Horizonte (fictício)')?.textContent)).toBe('Sincronizado: 1 nova.');
        expect(q('.connect-message')).toBeNull();
      }));
    });
  });
  // ===================== FE-6 (docs/specs/fe-6-investimentos-patrimonio.md) =====================

  describe('FE-6', () => {
    const withInvestments = (count: number, balance: number): BankConnectionResponseList => ({
      bankConnectionResponses: [
        connection({ investmentCount: count, investmentsBalance: balance }),
        { ...CONN_HORIZONTE, investmentCount: 1, investmentsBalance: 500 }
      ]
    });

    it('criterio 9: app-accounts-tabs logo apos o <h1>', () => {
      create();
      flushInitial();

      const h1 = q('h1')!;
      expect(norm(h1.textContent)).toBe('Contas e conexões');
      expect(h1.nextElementSibling?.tagName.toLowerCase()).toBe('app-accounts-tabs');
      expect(q('nav[aria-label="Contas e investimentos"]')).toBeTruthy();
    });

    it('criterio 62: card mostra "Investimentos: N · R$ X" e o link com bankConnectionId', () => {
      create();
      flushInitial({ connections: withInvestments(4, 46023.13) });

      const aurora = card('Banco Aurora (fictício)');
      expect(norm(aurora.querySelector('.connection__investments-text')?.textContent)).toBe(
        'Investimentos: 4 · R$ 46.023,13'
      );
      const link = Array.from(aurora.querySelectorAll('a')).find((a) => norm(a.textContent) === 'ver investimentos');
      expect(link?.getAttribute('href')).toBe('/accounts/investments?bankConnectionId=1');
      expect(norm(card('Banco Horizonte (fictício)').querySelector('.connection__investments-text')?.textContent)).toBe(
        'Investimentos: 1 · R$ 500,00'
      );
    });

    it('criterio 62: investmentCount 0 mostra "Nenhum investimento" sem link', () => {
      create();
      flushInitial();

      const aurora = card('Banco Aurora (fictício)');
      expect(norm(aurora.querySelector('.connection__investments-text')?.textContent)).toBe('Nenhum investimento');
      expect(Array.from(aurora.querySelectorAll('a')).some((a) => norm(a.textContent) === 'ver investimentos')).toBeFalse();
    });

    it('criterio 63: confirmacao de desconexao avisa da remocao dos investimentos (mesmo com 0) e o group a referencia', () => {
      create();
      flushInitial();
      button(card('Banco Aurora (fictício)'), 'Desconectar')!.click();
      fixture.detectChanges();

      const group = card('Banco Aurora (fictício)').querySelector('[role="group"].connection__confirm') as HTMLElement;
      expect(norm(document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent)).toBe(
        'Desconectar Banco Aurora (fictício)? As contas desta conexão deixam de aparecer no app.'
      );
      const note = group.querySelector('.connection__confirm-investments') as HTMLElement;
      expect(norm(note.textContent)).toBe(
        'Os investimentos importados desta conexão e as movimentações deles serão apagados, mesmo que você não marque a opção abaixo.'
      );
      expect(note.id).toBeTruthy();
      expect(group.getAttribute('aria-describedby')).toBe(note.id);

      button(group, 'Confirmar desconexão')!.click();
      const del = httpMock.expectOne({ method: 'DELETE', url: `${OF}/connections/1?deleteTransactions=false` });
      del.flush(null, { status: 204, statusText: 'No Content' });
      expectReloadAfterChange();
    });

    it('criterio 64: mensagem do sync com os contadores de investimentos', () => {
      create();
      flushInitial();
      button(card('Banco Aurora (fictício)'), 'Sincronizar')!.click();
      httpMock.expectOne({ method: 'POST', url: `${OF}/connections/1/sync` }).flush({
        bankConnectionId: 1,
        status: BankConnectionStatus.Ativa,
        lastSyncAt: '2026-12-29T10:00:00Z',
        accountsCreated: 0,
        accountsUpdated: 2,
        transactionsCreated: 12,
        transactionsUpdated: 1,
        transactionsSkipped: 3,
        investmentsCreated: 2,
        investmentsUpdated: 5,
        investmentsClosed: 1,
        investmentTransactionsCreated: 7,
        investmentTransactionsUpdated: 0
      } satisfies SyncResultResponse);
      expectReloadAfterChange();

      expect(norm(card('Banco Aurora (fictício)').querySelector('.connection__sync-message')?.textContent)).toBe(
        'Sincronizado: 12 novas, 1 atualizada, 3 ignoradas. Investimentos: 2 novos, 5 atualizados, 1 encerrado.'
      );
    });
  });
});
