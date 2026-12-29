// FE-6 (docs/specs/fe-6-investimentos-patrimonio.md), secoes B (criterio 9), C a H e K: tela /accounts/investments.
// Testes no nivel HTTP (HttpTestingController). Hoje mockado em 29/12/2026 10:00 (horario local).
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { InvestmentsComponent } from './investments.component';
import { environment } from '../../../environments/environment';
import {
  BankConnectionStatus,
  InvestmentIndexer,
  InvestmentStatus,
  InvestmentTransactionType,
  InvestmentType,
  OpenFinanceProviderType
} from '../../core/models/enums.model';
import { InvestmentResponse, InvestmentResponseList } from '../../core/models/investment.model';
import { NetWorthResponse } from '../../core/models/report.model';
import {
  BankConnectionResponse,
  BankConnectionResponseList,
  OpenFinanceStatusResponse
} from '../../core/models/open-finance.model';

registerLocaleData(localePt);

const API = environment.apiBaseUrl;
const INV = `${API}/api/investments`;
const NET_WORTH = `${API}/api/report/net-worth`;
const STATUS = `${API}/api/open-finance/status`;
const CONNECTIONS = `${API}/api/open-finance/connections`;
const MINUS = '\u2212';
const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

function inv(overrides: Partial<InvestmentResponse>): InvestmentResponse {
  return {
    investmentId: 1,
    bankConnectionId: 1,
    institutionName: 'Banco Aurora (fictício)',
    name: 'Investimento',
    type: InvestmentType.RendaFixa,
    subtype: null,
    code: null,
    issuer: null,
    status: InvestmentStatus.Ativo,
    balance: 0,
    amountInvested: null,
    profitAmount: null,
    profitPercentage: null,
    quantity: null,
    unitValue: null,
    monthlyReturn: null,
    yearToDateReturn: null,
    last12MonthsReturn: null,
    indexer: null,
    indexerPercentage: null,
    fixedRate: null,
    purchaseDate: null,
    maturityDate: null,
    currencyCode: 'BRL',
    updatedAt: '2026-12-28T13:45:00Z',
    ...overrides
  };
}

// Provedor Fake (MoneyMonkeyDocs/05-investimentos.md), sem o FII: 7 ativos, 77.282,90.
const CDB = inv({
  investmentId: 15,
  name: 'CDB Aurora 110% CDI',
  subtype: 'CDB',
  issuer: 'Banco Aurora',
  balance: 15432.18,
  amountInvested: 14000,
  profitAmount: 1432.18,
  profitPercentage: 10.23,
  monthlyReturn: 0.95,
  yearToDateReturn: 11.2,
  last12MonthsReturn: 12.05,
  indexer: InvestmentIndexer.Cdi,
  indexerPercentage: 110,
  purchaseDate: '2025-03-10',
  maturityDate: '2028-03-10'
});
const TESOURO = inv({
  investmentId: 16,
  name: 'Tesouro IPCA+ 2035',
  subtype: 'Tesouro Direto',
  issuer: 'Tesouro Nacional',
  balance: 8210.55,
  amountInvested: 7500,
  profitAmount: 710.55,
  profitPercentage: 9.47,
  indexer: InvestmentIndexer.Ipca,
  fixedRate: 6.12,
  purchaseDate: '2024-08-15',
  maturityDate: '2035-05-15'
});
const FUNDO = inv({
  investmentId: 20,
  bankConnectionId: 2,
  institutionName: 'Banco Horizonte (fictício)',
  name: 'Horizonte Multimercado FIC FIM',
  type: InvestmentType.Fundo,
  subtype: 'Multimercado',
  balance: 12004.77,
  amountInvested: 11000,
  profitAmount: 1004.77,
  profitPercentage: 9.13,
  quantity: 8432.1234,
  unitValue: 1.423695
});
const PETR4 = inv({
  investmentId: 21,
  bankConnectionId: 2,
  institutionName: 'Banco Horizonte (fictício)',
  name: 'PETR4',
  type: InvestmentType.Acao,
  subtype: 'Ação',
  code: 'PETR4',
  balance: 7690,
  amountInvested: 6900,
  profitAmount: 790,
  profitPercentage: 11.45,
  quantity: 200,
  unitValue: 38.45
});
const BOVA11 = inv({
  investmentId: 22,
  bankConnectionId: 2,
  institutionName: 'Banco Horizonte (fictício)',
  name: 'BOVA11',
  type: InvestmentType.Etf,
  subtype: 'ETF',
  code: 'BOVA11',
  balance: 6415,
  amountInvested: 6000,
  profitAmount: 415,
  profitPercentage: 6.92,
  yearToDateReturn: 6.93,
  quantity: 50,
  unitValue: 128.3
});
const COE = inv({
  investmentId: 23,
  bankConnectionId: 2,
  institutionName: 'Banco Horizonte (fictício)',
  name: 'COE Horizonte S&P 500 Capital Protegido',
  type: InvestmentType.Coe,
  subtype: 'COE',
  balance: 5150,
  amountInvested: 5000,
  profitAmount: 150,
  profitPercentage: 3,
  purchaseDate: '2025-11-28',
  maturityDate: '2027-11-30'
});
const PREV = inv({
  investmentId: 17,
  name: 'Aurora Previdência VGBL Moderado',
  type: InvestmentType.Previdencia,
  subtype: 'VGBL',
  balance: 22380.4,
  amountInvested: 20000,
  profitAmount: 2380.4,
  profitPercentage: 11.9,
  quantity: 15210.334,
  unitValue: 1.4714,
  monthlyReturn: 0.88,
  yearToDateReturn: 10.15,
  last12MonthsReturn: 11.03
});
const LCI = inv({
  investmentId: 18,
  name: 'LCI Aurora 95% CDI',
  subtype: 'LCI',
  status: InvestmentStatus.Encerrado,
  balance: 0,
  amountInvested: 5000,
  profitAmount: -5000,
  profitPercentage: -100,
  indexer: InvestmentIndexer.Cdi,
  indexerPercentage: 95,
  purchaseDate: '2024-01-10',
  maturityDate: '2026-01-10'
});

const FAKE: InvestmentResponseList = {
  investmentResponses: [CDB, TESOURO, FUNDO, PETR4, BOVA11, COE, PREV],
  totalBalance: 77282.9
};
const list = (...items: InvestmentResponse[]): InvestmentResponseList => ({
  investmentResponses: items,
  totalBalance: items.reduce((sum, i) => sum + i.balance, 0)
});
const EMPTY_LIST: InvestmentResponseList = { investmentResponses: [], totalBalance: 0 };

// FE-7 (docs/specs/fe-7-preco-medio.md): ativos de renda variavel com preco medio e variacao (tabela do Fake).
const PETR4_Q = inv({ ...PETR4, averagePrice: 34.5, unitValueChangePercentage: 11.45 });
const BOVA11_Q = inv({ ...BOVA11, averagePrice: 120, unitValueChangePercentage: 6.92 });
const HGLG11 = inv({
  investmentId: 24,
  bankConnectionId: 2,
  institutionName: 'Banco Horizonte (fictício)',
  name: 'HGLG11',
  type: InvestmentType.Fii,
  subtype: 'Fundo imobiliário (FII)',
  code: 'HGLG11',
  balance: 4890,
  amountInvested: 4650,
  profitAmount: 240,
  profitPercentage: 5.16,
  quantity: 30,
  unitValue: 163,
  averagePrice: 155,
  unitValueChangePercentage: 5.16
});
const FAKE_Q = list(CDB, TESOURO, FUNDO, HGLG11, PETR4_Q, BOVA11_Q, COE, PREV);

const NET_WORTH_OK: NetWorthResponse = {
  netWorth: 92365.07,
  accountsBalance: 15082.17,
  investmentsBalance: 77282.9,
  creditCardBalance: 1274.9,
  investmentAllocation: [
    { type: InvestmentType.RendaFixa, balance: 23642.73, percentage: 30.59 },
    { type: InvestmentType.Previdencia, balance: 22380.4, percentage: 28.96 },
    { type: InvestmentType.Fundo, balance: 12004.77, percentage: 15.53 },
    { type: InvestmentType.Acao, balance: 7690, percentage: 9.95 },
    { type: InvestmentType.Etf, balance: 6415, percentage: 8.3 },
    { type: InvestmentType.Coe, balance: 5150, percentage: 6.66 }
  ],
  excludedNonBrlCount: 0,
  staleConnectionCount: 0,
  oldestUpdatedAt: '2026-12-28T13:45:00Z'
};

const STATUS_FAKE: OpenFinanceStatusResponse = { provider: OpenFinanceProviderType.Fake, enabled: true, connectionCount: 2 };
const STATUS_OFF: OpenFinanceStatusResponse = { provider: OpenFinanceProviderType.None, enabled: false, connectionCount: 0 };

function connection(id: number, institutionName: string): BankConnectionResponse {
  return {
    bankConnectionId: id,
    provider: OpenFinanceProviderType.Fake,
    institutionName,
    status: BankConnectionStatus.Ativa,
    statusMessage: null,
    lastSyncAt: '2026-12-28T13:45:00Z',
    consentExpiresAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    accounts: [],
    investmentCount: 0,
    investmentsBalance: 0
  };
}
const CONNS: BankConnectionResponseList = {
  bankConnectionResponses: [connection(1, 'Banco Aurora (fictício)'), connection(2, 'Banco Horizonte (fictício)')]
};
const NO_CONNS: BankConnectionResponseList = { bankConnectionResponses: [] };

type Body<T> = T | 'error' | 'pending';

interface Init {
  list?: Body<InvestmentResponseList>;
  netWorth?: Body<NetWorthResponse>;
  status?: Body<OpenFinanceStatusResponse>;
  connections?: Body<BankConnectionResponseList>;
}

describe('InvestmentsComponent (FE-6)', () => {
  let fixture: ComponentFixture<InvestmentsComponent>;
  let httpMock: HttpTestingController;
  let pending: Record<string, TestRequest>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [InvestmentsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'pt-BR' }
      ]
    });
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 29, 10, 0));
    pending = {};
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    httpMock.verify();
  });

  // --- helpers ---

  const el = (): HTMLElement => fixture.nativeElement;
  const q = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = el()) =>
    root.querySelector<T>(selector);
  const qa = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = el()) =>
    Array.from(root.querySelectorAll<T>(selector));
  const section = (title: string): HTMLElement =>
    qa('section[aria-labelledby]').find((s) => norm(s.querySelector('h2')?.textContent) === title) as HTMLElement;
  const positions = () => section('Posições');
  const button = (root: ParentNode, text: string) =>
    qa<HTMLButtonElement>('button', root).find((b) => norm(b.textContent) === text);
  const chip = (text: string) => button(q('[role="group"][aria-label="Filtrar por tipo"]')!, text)!;
  const row = (name: string) =>
    qa('li.investment').find((li) => norm(q('h4', li)?.textContent) === name) as HTMLElement;
  const pair = (root: HTMLElement, term: string): string | null => {
    const dt = qa('dt', root).find((d) => norm(d.textContent) === term);
    return dt ? norm(dt.nextElementSibling?.textContent) : null;
  };
  const listReqs = () => httpMock.match((r) => r.method === 'GET' && r.url === INV);
  const oneList = () => httpMock.expectOne((r) => r.method === 'GET' && r.url === INV);

  function respond<T>(req: TestRequest, body: Body<T>): void {
    if (body === 'pending') {
      pending[req.request.url] = req;
    } else if (body === 'error') {
      req.flush('erro', { status: 500, statusText: 'Server Error' });
    } else {
      req.flush(body as object);
    }
  }

  function create(query: Record<string, string> = {}): void {
    if (Object.keys(query).length) {
      TestBed.overrideProvider(ActivatedRoute, {
        useValue: { snapshot: { queryParamMap: convertToParamMap(query) } }
      });
    }
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InvestmentsComponent);
    fixture.detectChanges();
  }

  function init(responses: Init = {}, query: Record<string, string> = {}): void {
    create(query);
    respond(oneList(), responses.list ?? FAKE);
    respond(httpMock.expectOne(NET_WORTH), responses.netWorth ?? NET_WORTH_OK);
    respond(httpMock.expectOne(STATUS), responses.status ?? STATUS_FAKE);
    respond(httpMock.expectOne(CONNECTIONS), responses.connections ?? CONNS);
    fixture.detectChanges();
  }

  function click(target: HTMLElement): void {
    target.click();
    fixture.detectChanges();
  }

  // ===================== B. Abas =====================

  it('criterio 9: um <h1> "Investimentos" seguido de app-accounts-tabs', () => {
    init();

    const h1 = qa('h1');
    expect(h1.length).toBe(1);
    expect(norm(h1[0].textContent)).toBe('Investimentos');
    expect(h1[0].nextElementSibling?.tagName.toLowerCase()).toBe('app-accounts-tabs');
  });

  // ===================== C. Carregamento e estados =====================

  it('criterio 12: ao abrir faz exatamente 4 GETs (lista com includeClosed=false, net-worth, status, connections)', () => {
    create();

    expect(oneList().request.urlWithParams).toBe(`${INV}?includeClosed=false`);
    expect(httpMock.expectOne(NET_WORTH).request.method).toBe('GET');
    expect(httpMock.expectOne(STATUS).request.method).toBe('GET');
    expect(httpMock.expectOne(CONNECTIONS).request.method).toBe('GET');
    expect(httpMock.match((r) => r.method !== 'GET').length).toBe(0);
  });

  it('criterio 13: lista pendente mostra "Carregando..." em Posicoes e nenhuma linha', () => {
    init({ list: 'pending' });

    expect(norm(q('.loading-state', positions())?.textContent)).toBe('Carregando...');
    expect(qa('li.investment').length).toBe(0);
    pending[INV].flush(FAKE);
  });

  it('criterio 14: erro na lista mostra alerta e "Tentar novamente" refaz so a lista com os mesmos params', () => {
    init({ list: 'error' });

    const alert = q('[role="alert"]', positions())!;
    expect(norm(alert.textContent)).toBe('Não foi possível carregar seus investimentos.');

    click(button(positions(), 'Tentar novamente')!);
    const retry = oneList();
    expect(retry.request.urlWithParams).toBe(`${INV}?includeClosed=false`);
    httpMock.expectNone(NET_WORTH);
    httpMock.expectNone(STATUS);
    httpMock.expectNone(CONNECTIONS);
    retry.flush(FAKE);
    fixture.detectChanges();
    expect(qa('li.investment').length).toBe(7);
  });

  it('QA-07: com erro na lista o Resumo mostra um texto curto, sem um segundo alerta', () => {
    init({ list: 'error' });

    const summary = section('Resumo');
    expect(norm(q('.investments-summary__unavailable', summary)?.textContent)).toBe('Não foi possível carregar o resumo.');
    expect(q('[role="alert"]', summary)).toBeNull();
    expect(qa('[role="alert"]').length).toBe(1);
  });

  it('criterio 14: erro de rede tambem mostra o alerta', () => {
    create();
    oneList().error(new ProgressEvent('error'));
    httpMock.expectOne(NET_WORTH).flush(NET_WORTH_OK);
    httpMock.expectOne(STATUS).flush(STATUS_FAKE);
    httpMock.expectOne(CONNECTIONS).flush(CONNS);
    fixture.detectChanges();

    expect(norm(q('[role="alert"]', positions())?.textContent)).toBe('Não foi possível carregar seus investimentos.');
  });

  it('criterio 15: Open Finance desligado e lista vazia mostra a explicacao', () => {
    init({ list: EMPTY_LIST, status: STATUS_OFF, connections: NO_CONNS });

    expect(norm(q('.empty-state', positions())?.textContent)).toBe(
      'O Open Finance ainda não está configurado nesta API. Quando estiver, os investimentos dos seus bancos aparecerão aqui.'
    );
  });

  it('criterio 15: Open Finance desligado com itens gravados mostra os itens', () => {
    init({ status: STATUS_OFF });

    expect(qa('li.investment').length).toBe(7);
    expect(q('.empty-state', positions())).toBeNull();
  });

  it('criterio 16: sem conexao mostra "Nenhum banco conectado." e o link para /accounts', () => {
    init({ list: EMPTY_LIST, connections: NO_CONNS });

    expect(norm(q('.empty-state', positions())?.textContent)).toBe('Nenhum banco conectado.');
    const link = qa<HTMLAnchorElement>('a', positions()).find((a) => norm(a.textContent) === 'Conectar um banco em Contas');
    expect(link?.getAttribute('href')).toBe('/accounts');
  });

  it('criterio 17: com conexao e lista vazia mostra que nem todo banco envia investimentos', () => {
    init({ list: EMPTY_LIST });

    expect(norm(q('.empty-state', positions())?.textContent)).toBe(
      'Nenhum investimento encontrado nas suas conexões. Nem todo banco envia investimentos pelo Open Finance.'
    );
  });

  it('criterio 18: vazio com filtro mostra "Limpar filtros", que reseta tudo, refaz a lista e foca "Todos"', () => {
    init();
    click(chip('Fundos imobiliários (FII)'));
    oneList().flush(EMPTY_LIST);
    fixture.detectChanges();

    expect(norm(q('.empty-state', positions())?.textContent)).toBe('Nenhum investimento com esses filtros.');
    click(button(positions(), 'Limpar filtros')!);

    const req = oneList();
    expect(req.request.urlWithParams).toBe(`${INV}?includeClosed=false`);
    req.flush(FAKE);
    fixture.detectChanges();
    expect(chip('Todos').getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(chip('Todos'));
    expect(q<HTMLInputElement>('input[type="checkbox"]', positions())!.checked).toBeFalse();
  });

  it('criterio 18: "Mostrar encerrados" marcado tambem conta como filtro', () => {
    init();
    click(q<HTMLInputElement>('input[type="checkbox"]', positions())!);
    oneList().flush(EMPTY_LIST);
    fixture.detectChanges();

    expect(norm(q('.empty-state', positions())?.textContent)).toBe('Nenhum investimento com esses filtros.');
  });

  it('criterio 19: erro em status e connections e silencioso; sem select e texto do criterio 17', () => {
    init({ list: EMPTY_LIST, status: 'error', connections: 'error' });

    expect(qa('[role="alert"]').length).toBe(0);
    expect(q('select')).toBeNull();
    expect(norm(q('.empty-state', positions())?.textContent)).toBe(
      'Nenhum investimento encontrado nas suas conexões. Nem todo banco envia investimentos pelo Open Finance.'
    );
  });

  it('criterio 20: aviso de conexoes que precisam de atencao (singular e plural) com link "Ver conexoes"', () => {
    init({ netWorth: { ...NET_WORTH_OK, staleConnectionCount: 1 } });

    const notice = q('.investments-notice--stale')!;
    expect(notice.getAttribute('role')).toBe('status');
    expect(norm(q('.investments-notice__text', notice)?.textContent)).toBe(
      '1 conexão precisa de atenção, então alguns valores podem estar desatualizados.'
    );
    expect(qa<HTMLAnchorElement>('a', notice).find((a) => norm(a.textContent) === 'Ver conexões')?.getAttribute('href')).toBe(
      '/accounts'
    );
  });

  it('criterio 20: plural', () => {
    init({ netWorth: { ...NET_WORTH_OK, staleConnectionCount: 2 } });

    expect(norm(q('.investments-notice--stale .investments-notice__text')?.textContent)).toBe(
      '2 conexões precisam de atenção, então alguns valores podem estar desatualizados.'
    );
  });

  it('criterio 20: oldestUpdatedAt com mais de 7 dias mostra a data', () => {
    init({ netWorth: { ...NET_WORTH_OK, oldestUpdatedAt: '2026-12-20T12:00:00Z' } });

    expect(norm(q('.investments-notice--stale .investments-notice__text')?.textContent)).toBe(
      'Alguns valores não são atualizados desde 20/12/2026.'
    );
  });

  it('criterio 20: ate 7 dias, null ou no futuro: nenhum aviso', () => {
    for (const oldestUpdatedAt of ['2026-12-22T12:00:00Z', null, '2027-01-10T00:00:00Z']) {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [InvestmentsComponent],
        providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: LOCALE_ID, useValue: 'pt-BR' }]
      });
      init({ netWorth: { ...NET_WORTH_OK, oldestUpdatedAt } });
      expect(q('.investments-notice--stale')).withContext(String(oldestUpdatedAt)).toBeNull();
    }
  });

  it('criterio 21: itens em outra moeda (singular, plural e zero)', () => {
    init({ netWorth: { ...NET_WORTH_OK, excludedNonBrlCount: 1 } });
    expect(norm(q('.investments-notice--currency')?.textContent)).toBe('1 item em outra moeda não entra nos totais.');

    fixture.componentInstance.reloadNetWorth();
    httpMock.expectOne(NET_WORTH).flush({ ...NET_WORTH_OK, excludedNonBrlCount: 3 });
    fixture.detectChanges();
    expect(norm(q('.investments-notice--currency')?.textContent)).toBe('3 itens em outra moeda não entram nos totais.');

    fixture.componentInstance.reloadNetWorth();
    httpMock.expectOne(NET_WORTH).flush(NET_WORTH_OK);
    fixture.detectChanges();
    expect(q('.investments-notice--currency')).toBeNull();
  });

  // ===================== D. Resumo e alocacao =====================

  it('criterio 22: "Saldo em investimentos" com o totalBalance; legenda so com filtro', () => {
    init();

    const summary = section('Resumo');
    expect(pair(summary, 'Saldo em investimentos')).toBe('R$ 77.282,90');
    expect(summary.textContent).not.toContain('considerando os filtros selecionados');

    click(chip('Renda fixa'));
    oneList().flush(list(CDB, TESOURO));
    fixture.detectChanges();
    expect(norm(section('Resumo').textContent)).toContain('considerando os filtros selecionados');
  });

  it('criterio 23: lucro aproximado somado quando todos os ativos BRL tem lucro e aplicado', () => {
    const usd = inv({ investmentId: 90, name: 'Fundo USD', currencyCode: 'USD', balance: 1000 });
    init({ list: { investmentResponses: [CDB, TESOURO, LCI, usd], totalBalance: 23642.73 } });

    const profit = q('.investments-summary__profit')!;
    expect(pair(section('Resumo'), 'Lucro aproximado')).toBe('+ R$ 2.142,73 (+9,97%)');
    expect(profit.classList).toContain('investments-summary__profit--positive');
  });

  it('criterio 23: algum ativo BRL com profitAmount null esconde a linha', () => {
    init({ list: list(CDB, inv({ investmentId: 99, name: 'Sem lucro', balance: 10 })) });

    expect(pair(section('Resumo'), 'Lucro aproximado')).toBeNull();
  });

  it('criterio 24: alocacao usa app-allocation-bars com todos os itens e a legenda; filtros nao refazem net-worth', () => {
    init();

    const alloc = section('Alocação por tipo');
    expect(qa('app-allocation-bars li', alloc).length).toBe(6);
    expect(q('.allocation-bars__more', alloc)).toBeNull();
    expect(norm(alloc.textContent)).toContain('Investimentos ativos, sem considerar os filtros.');

    click(chip('Ações'));
    oneList().flush(list(PETR4));
    httpMock.expectNone(NET_WORTH);
  });

  it('criterio 27: alocacao vazia, pendente e com erro (retry so do net-worth, sem avisos)', () => {
    init({ netWorth: { ...NET_WORTH_OK, investmentAllocation: [] } });
    expect(norm(q('.empty-state', section('Alocação por tipo'))?.textContent)).toBe('Nenhum investimento ativo para mostrar.');

    fixture.componentInstance.reloadNetWorth();
    fixture.detectChanges();
    expect(norm(q('.loading-state', section('Alocação por tipo'))?.textContent)).toBe('Carregando...');
    httpMock.expectOne(NET_WORTH).flush('erro', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const alloc = section('Alocação por tipo');
    expect(norm(q('[role="alert"]', alloc)?.textContent)).toBe('Não foi possível carregar a alocação.');
    expect(q('.investments-notice--stale')).toBeNull();
    expect(q('.investments-notice--currency')).toBeNull();

    click(button(alloc, 'Tentar novamente')!);
    httpMock.expectOne(NET_WORTH).flush(NET_WORTH_OK);
    expect(listReqs().length).toBe(0);
    fixture.detectChanges();
    expect(qa('app-allocation-bars li', section('Alocação por tipo')).length).toBe(6);
  });

  it('criterio 27: erro no net-worth nao mostra os avisos mesmo com stale', () => {
    init({ netWorth: 'error' });

    expect(q('.investments-notice--stale')).toBeNull();
  });

  // ===================== E. Filtros =====================

  it('criterio 28: grupo de 9 chips na ordem do enum, so "Todos" pressionado ao abrir', () => {
    init();

    const chips = qa<HTMLButtonElement>('[role="group"][aria-label="Filtrar por tipo"] button');
    expect(chips.map((b) => norm(b.textContent))).toEqual([
      'Todos',
      'Renda fixa',
      'Fundos',
      'Fundos imobiliários (FII)',
      'Ações',
      'ETFs',
      'COE',
      'Previdência',
      'Outros'
    ]);
    expect(chips.every((b) => b.type === 'button')).toBeTrue();
    expect(chips.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => norm(b.textContent))).toEqual(['Todos']);
    expect(chips.filter((b) => b.getAttribute('aria-pressed') === 'false').length).toBe(8);
  });

  it('criterio 29: chips enviam type (2 para FII, 0 para Renda fixa) e "Todos" remove o param', () => {
    init();

    click(chip('Fundos imobiliários (FII)'));
    expect(oneList().request.urlWithParams).toBe(`${INV}?type=2&includeClosed=false`);
    expect(chip('Fundos imobiliários (FII)').getAttribute('aria-pressed')).toBe('true');
    expect(chip('Todos').getAttribute('aria-pressed')).toBe('false');

    click(chip('Renda fixa'));
    expect(oneList().request.params.get('type')).toBe('0');

    click(chip('Todos'));
    expect(oneList().request.urlWithParams).toBe(`${INV}?includeClosed=false`);
  });

  it('criterio 30: select "Instituicao" com "Todas as instituicoes" e as conexoes; escolher envia bankConnectionId', () => {
    init();

    const select = q<HTMLSelectElement>('select')!;
    const label = q<HTMLLabelElement>(`label[for="${select.id}"]`);
    expect(norm(label?.textContent)).toBe('Instituição');
    expect(qa('option', select).map((o) => norm(o.textContent))).toEqual([
      'Todas as instituições',
      'Banco Aurora (fictício)',
      'Banco Horizonte (fictício)'
    ]);

    select.selectedIndex = 2;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(oneList().request.urlWithParams).toBe(`${INV}?bankConnectionId=2&includeClosed=false`);

    click(chip('Ações'));
    expect(oneList().request.urlWithParams).toBe(`${INV}?type=3&bankConnectionId=2&includeClosed=false`);
  });

  it('criterio 30: com 0 ou 1 conexao o select nao existe', () => {
    init({ connections: { bankConnectionResponses: [connection(1, 'Banco Aurora (fictício)')] } });

    expect(q('select')).toBeNull();
  });

  it('criterio 31: "Mostrar encerrados" desmarcado ao abrir; marcar/desmarcar alterna includeClosed', () => {
    init();

    const checkbox = q<HTMLInputElement>('input[type="checkbox"]', positions())!;
    expect(norm(checkbox.closest('label')?.textContent)).toBe('Mostrar encerrados');
    expect(checkbox.checked).toBeFalse();

    click(checkbox);
    expect(oneList().request.urlWithParams).toBe(`${INV}?includeClosed=true`);
    click(checkbox);
    expect(oneList().request.urlWithParams).toBe(`${INV}?includeClosed=false`);
  });

  it('criterio 32: ?bankConnectionId=2 vai no primeiro GET e o select mostra a instituicao', () => {
    init({}, { bankConnectionId: '2' });

    // init() ja conferiu o primeiro GET; reconferido aqui pelo historico do select.
    const select = q<HTMLSelectElement>('select')!;
    expect(norm(select.selectedOptions[0]?.textContent)).toBe('Banco Horizonte (fictício)');
    expect(listReqs().length).toBe(0);
  });

  it('criterio 32: primeiro GET ja leva bankConnectionId', () => {
    create({ bankConnectionId: '2' });

    expect(oneList().request.urlWithParams).toBe(`${INV}?bankConnectionId=2&includeClosed=false`);
    httpMock.expectOne(NET_WORTH).flush(NET_WORTH_OK);
    httpMock.expectOne(STATUS).flush(STATUS_FAKE);
    httpMock.expectOne(CONNECTIONS).flush(CONNS);
  });

  it('criterio 32: bankConnectionId nao numerico e ignorado', () => {
    create({ bankConnectionId: 'abc' });

    expect(oneList().request.urlWithParams).toBe(`${INV}?includeClosed=false`);
    httpMock.expectOne(NET_WORTH).flush(NET_WORTH_OK);
    httpMock.expectOne(STATUS).flush(STATUS_FAKE);
    httpMock.expectOne(CONNECTIONS).flush(CONNS);
  });

  it('criterio 32: id inexistente nas conexoes volta para "Todas" e refaz a lista sem bankConnectionId', () => {
    create({ bankConnectionId: '7' });

    expect(oneList().request.urlWithParams).toBe(`${INV}?bankConnectionId=7&includeClosed=false`);
    httpMock.expectOne(NET_WORTH).flush(NET_WORTH_OK);
    httpMock.expectOne(STATUS).flush(STATUS_FAKE);
    httpMock.expectOne(CONNECTIONS).flush(CONNS);
    fixture.detectChanges();

    expect(oneList().request.urlWithParams).toBe(`${INV}?includeClosed=false`);
    expect(norm(q<HTMLSelectElement>('select')!.selectedOptions[0]?.textContent)).toBe('Todas as instituições');
  });

  it('criterio 33: dois filtros em sequencia; a primeira requisicao e cancelada e so a ultima aparece', () => {
    init();
    click(chip('Renda fixa'));
    const first = oneList();
    click(chip('Ações'));
    const second = oneList();

    expect(first.cancelled).toBeTrue();
    second.flush(list(PETR4));
    fixture.detectChanges();
    expect(qa('li.investment').map((li) => norm(q('h4', li)?.textContent))).toEqual(['PETR4']);
  });

  it('criterio 34: regiao role=status com a contagem de itens', () => {
    init();
    expect(norm(q('.investments-count')?.textContent)).toBe('7 investimentos');
    expect(q('.investments-count')?.getAttribute('role')).toBe('status');

    click(chip('Ações'));
    oneList().flush(list(PETR4));
    fixture.detectChanges();
    expect(norm(q('.investments-count')?.textContent)).toBe('1 investimento');
  });

  // ===================== F. Lista agrupada =====================

  it('criterio 35: um <section> por tipo presente, em ordem do enum, <h3> com o rotulo e itens na ordem da API', () => {
    init({ list: list(PREV, COE, CDB, FUNDO, TESOURO, BOVA11, PETR4) });

    const groups = qa('.investments-group');
    expect(groups.every((g) => g.tagName === 'SECTION')).toBeTrue();
    expect(groups.map((g) => norm(q('h3', g)?.textContent))).toEqual([
      'Renda fixa',
      'Fundos',
      'Ações',
      'ETFs',
      'COE',
      'Previdência'
    ]);
    expect(qa('ul > li.investment', groups[0]).map((li) => norm(q('h4', li)?.textContent))).toEqual([
      'CDB Aurora 110% CDI',
      'Tesouro IPCA+ 2035'
    ]);
  });

  it('criterio 36: subtotal so com ativos BRL; grupo so com encerrado/outra moeda nao tem subtotal', () => {
    const usd = inv({ investmentId: 90, name: 'Fundo USD', type: InvestmentType.Fundo, currencyCode: 'USD', balance: 1000 });
    init({ list: list(CDB, TESOURO, LCI, usd) });

    const groups = qa('.investments-group');
    expect(norm(q('.investments-group__subtotal', groups[0])?.textContent)).toBe('R$ 23.642,73');
    expect(q('.investments-group__subtotal', groups[1])).toBeNull();
  });

  it('criterio 37: conteudo da linha do CDB Aurora', () => {
    init();

    const li = row('CDB Aurora 110% CDI');
    expect(norm(q('.investment__meta', li)?.textContent)).toBe('CDB · Banco Aurora (fictício)');
    expect(pair(li, 'Saldo')).toBe('R$ 15.432,18');
    expect(pair(li, 'Aplicado')).toBe('R$ 14.000,00');
    expect(pair(li, 'Lucro aprox.')).toBe('+ R$ 1.432,18 (+10,23%)');
    expect(pair(li, 'Rentabilidade')).toBe('Mês 0,95% · Ano 11,20% · 12 meses 12,05%');
    expect(pair(li, 'Indexador')).toBe('110% CDI');
    // Ajuste pos-QA (QA-04): sem repetir a palavra "Vencimento" no valor.
    expect(pair(li, 'Vencimento')).toBe('10/03/2028');
  });

  it('criterio 37: subtype nulo mostra so a instituicao; sem indexador nem vencimento os pares nao existem', () => {
    init({ list: list(inv({ investmentId: 5, name: 'Sem subtipo', balance: 10 })) });

    const li = row('Sem subtipo');
    expect(norm(q('.investment__meta', li)?.textContent)).toBe('Banco Aurora (fictício)');
    expect(pair(li, 'Indexador')).toBeNull();
    expect(pair(li, 'Vencimento')).toBeNull();
  });

  it('criterio 38: lucro negativo, zero e nulo; aplicado nulo; rentabilidades nulas', () => {
    init({
      list: list(
        inv({ investmentId: 1, name: 'Neg', balance: 90, amountInvested: 100, profitAmount: -10, profitPercentage: -10 }),
        inv({ investmentId: 2, name: 'Zero', balance: 100, amountInvested: 100, profitAmount: 0, profitPercentage: 0 }),
        inv({ investmentId: 3, name: 'Nulo', balance: 100 }),
        BOVA11,
        PETR4
      )
    });

    const neg = q('.investment__profit', row('Neg'))!;
    expect(norm(neg.textContent)).toBe(`${MINUS} R$ 10,00 (${MINUS}10,00%)`);
    expect(neg.classList).toContain('investment__profit--negative');
    const zero = q('.investment__profit', row('Zero'))!;
    expect(norm(zero.textContent)).toBe('R$ 0,00 (0,00%)');
    expect(zero.classList).not.toContain('investment__profit--positive');
    expect(zero.classList).not.toContain('investment__profit--negative');
    expect(pair(row('Nulo'), 'Lucro aprox.')).toBe('—');
    expect(pair(row('Nulo'), 'Aplicado')).toBe('—');
    expect(pair(row('BOVA11'), 'Rentabilidade')).toBe('Mês — · Ano 6,93% · 12 meses —');
    expect(pair(row('PETR4'), 'Rentabilidade')).toBe('Mês — · Ano — · 12 meses —');
    expect(el().textContent).not.toContain('0,00%) ·');
  });

  it('criterio 40/41: vencimento em breve e vencido sao texto numa pill com classe', () => {
    init({
      list: list(
        inv({ investmentId: 1, name: 'Breve', maturityDate: '2027-01-28' }),
        inv({ investmentId: 2, name: 'Vencido', maturityDate: '2026-12-28' })
      )
    });

    const soon = q('.investment__maturity', row('Breve'))!;
    expect(norm(soon.textContent)).toBe('Vence em 30 dias');
    expect(soon.classList).toContain('investment__maturity--soon');
    const overdue = q('.investment__maturity', row('Vencido'))!;
    expect(norm(overdue.textContent)).toBe('Vencido em 28/12/2026');
    expect(overdue.classList).toContain('investment__maturity--overdue');
  });

  it('criterio 42: encerrado com classe, pill "Encerrado", valores normais e sem opacity', () => {
    init();
    click(q<HTMLInputElement>('input[type="checkbox"]', positions())!);
    oneList().flush(list(CDB, TESOURO, LCI));
    fixture.detectChanges();

    const li = row('LCI Aurora 95% CDI');
    expect(li.classList).toContain('investment--closed');
    expect(qa('.investment__pill', li).map((p) => norm(p.textContent))).toContain('Encerrado');
    expect(pair(li, 'Saldo')).toBe('R$ 0,00');
    expect(getComputedStyle(li).opacity).toBe('1');
    expect(getComputedStyle(q('.investment__meta', li)!).color).toBe('rgb(107, 100, 88)');
  });

  it('criterio 43: item em outra moeda com saldo na moeda dele e pill "USD · fora do total"', () => {
    const usd = inv({ investmentId: 90, name: 'Fundo USD', currencyCode: 'USD', balance: 1000 });
    init({ list: list(CDB, usd) });

    const li = row('Fundo USD');
    expect(pair(li, 'Saldo')).toBe('US$ 1.000,00');
    expect(qa('.investment__pill', li).map((p) => norm(p.textContent))).toContain('USD · fora do total');
    expect(norm(q('.investments-group__subtotal')?.textContent)).toBe('R$ 15.432,18');
  });

  it('criterio 44: botao "Detalhes" com aria-label, aria-expanded e aria-controls', () => {
    init();

    const details = button(row('CDB Aurora 110% CDI'), 'Detalhes')!;
    expect(details.type).toBe('button');
    expect(details.getAttribute('aria-label')).toBe('Detalhes de CDB Aurora 110% CDI');
    expect(details.getAttribute('aria-expanded')).toBe('false');
    expect(details.getAttribute('aria-controls')).toBe('investment-detail-15');
  });

  // ===================== G. Detalhe e movimentacoes =====================

  const TX_URL = (id: number) => `${INV}/${id}/transactions`;
  const TXS = {
    investmentTransactionResponses: [
      {
        investmentTransactionId: 3,
        investmentId: 15,
        type: InvestmentTransactionType.Aplicacao,
        description: 'Aplicação CDB',
        amount: 300,
        quantity: 200,
        unitValue: null,
        date: '2026-12-26'
      },
      {
        investmentTransactionId: 2,
        investmentId: 15,
        type: InvestmentTransactionType.Rendimento,
        description: 'Juros',
        amount: 80.5,
        quantity: 1,
        unitValue: null,
        date: '2026-11-30'
      },
      {
        investmentTransactionId: 1,
        investmentId: 15,
        type: InvestmentTransactionType.Imposto,
        description: 'IR',
        amount: 20,
        quantity: null,
        unitValue: null,
        date: '2026-11-01'
      }
    ]
  };

  function openDetails(name: string): HTMLButtonElement {
    const details = button(row(name), 'Detalhes')!;
    details.focus();
    click(details);
    return details;
  }

  it('criterio 46: abrir o detalhe expande, cria a regiao no <li>, faz um GET sem params e mantem o foco', () => {
    init();

    const details = openDetails('CDB Aurora 110% CDI');
    const req = httpMock.expectOne(TX_URL(15));
    expect(req.request.urlWithParams).toBe(TX_URL(15));
    req.flush(TXS);
    fixture.detectChanges();

    expect(details.getAttribute('aria-expanded')).toBe('true');
    const region = q('#investment-detail-15')!;
    expect(region.closest('li.investment')).toBe(row('CDB Aurora 110% CDI'));
    expect(document.activeElement).toBe(details);
  });

  it('criterio 47: pares do detalhe (nulos nao aparecem) e "Atualizado em"', () => {
    init();
    openDetails('Aurora Previdência VGBL Moderado');
    httpMock.expectOne(TX_URL(17)).flush({ investmentTransactionResponses: [] });
    fixture.detectChanges();

    const region = q('#investment-detail-17')!;
    expect(pair(region, 'Quantidade')).toBe('15.210,334');
    expect(pair(region, 'Valor da cota')).toBe('R$ 1,4714');
    expect(pair(region, 'Código')).toBeNull();
    expect(pair(region, 'Emissor')).toBeNull();
    expect(pair(region, 'Data da aplicação')).toBeNull();
    const expectedUpdated = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
      .format(new Date('2026-12-28T13:45:00Z'))
      .replace(',', '');
    expect(norm(q('.investment__updated', region)?.textContent)).toBe(`Atualizado em ${expectedUpdated}`);

    openDetails('CDB Aurora 110% CDI');
    httpMock.expectOne(TX_URL(15)).flush({ investmentTransactionResponses: [] });
    fixture.detectChanges();
    const cdb = q('#investment-detail-15')!;
    expect(pair(cdb, 'Emissor')).toBe('Banco Aurora');
    expect(pair(cdb, 'Data da aplicação')).toBe('10/03/2025');
    expect(pair(cdb, 'Vencimento')).toBe('10/03/2028');
  });

  it('criterio 48: movimentacoes na ordem recebida, rotulo do tipo, valor sem sinal e cotas', () => {
    init();
    openDetails('CDB Aurora 110% CDI');
    httpMock.expectOne(TX_URL(15)).flush(TXS);
    fixture.detectChanges();

    const region = q('#investment-detail-15')!;
    expect(norm(q('h5', region)?.textContent)).toBe('Movimentações');
    const items = qa('.investment__transactions > li', region).map((li) => norm(li.textContent));
    expect(items.length).toBe(3);
    expect(items[0]).toBe('26/12/2026 Aplicação Aplicação CDB R$ 300,00 · 200 cotas');
    expect(items[1]).toBe('30/11/2026 Rendimento Juros R$ 80,50 · 1 cota');
    expect(items[2]).toBe('01/11/2026 Imposto IR R$ 20,00');
    expect(norm(region.textContent)).not.toContain(MINUS);
  });

  it('criterio 49: pendente, vazio, 404 (refaz a lista) e outro erro (retry so do GET de movimentacoes)', () => {
    init();
    openDetails('CDB Aurora 110% CDI');
    expect(norm(q('#investment-detail-15 .loading-state')?.textContent)).toBe('Carregando...');
    httpMock.expectOne(TX_URL(15)).flush({ investmentTransactionResponses: [] });
    fixture.detectChanges();
    expect(norm(q('#investment-detail-15 .empty-state')?.textContent)).toBe(
      'Nenhuma movimentação importada. O app recebe só as movimentações recentes informadas pelo banco.'
    );

    openDetails('Tesouro IPCA+ 2035');
    httpMock.expectOne(TX_URL(16)).flush('erro', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    const region = q('#investment-detail-16')!;
    expect(norm(q('[role="alert"]', region)?.textContent)).toBe('Não foi possível carregar as movimentações.');
    click(button(region, 'Tentar novamente')!);
    httpMock.expectOne(TX_URL(16)).flush(TXS);
    expect(listReqs().length).toBe(0);
    fixture.detectChanges();
    expect(qa('#investment-detail-16 .investment__transactions > li').length).toBe(3);

    openDetails('PETR4');
    httpMock.expectOne(TX_URL(21)).flush({ message: 'Investimento não encontrado.' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    const reload = oneList();
    expect(reload.request.urlWithParams).toBe(`${INV}?includeClosed=false`);
    reload.flush(list(CDB, TESOURO));
    fixture.detectChanges();
    expect(norm(q('[role="alert"]', positions())?.textContent)).toBe('Este investimento não está mais disponível.');
    expect(row('PETR4')).toBeUndefined();
  });

  it('criterio 50: fechar e reabrir nao refaz a requisicao; varios detalhes abertos', () => {
    init();
    const details = openDetails('CDB Aurora 110% CDI');
    httpMock.expectOne(TX_URL(15)).flush(TXS);
    openDetails('Tesouro IPCA+ 2035');
    httpMock.expectOne(TX_URL(16)).flush(TXS);
    fixture.detectChanges();
    expect(q('#investment-detail-15')).toBeTruthy();
    expect(q('#investment-detail-16')).toBeTruthy();

    click(details);
    expect(details.getAttribute('aria-expanded')).toBe('false');
    expect(q('#investment-detail-15')).toBeNull();

    click(details);
    httpMock.expectNone(TX_URL(15));
    expect(qa('#investment-detail-15 .investment__transactions > li').length).toBe(3);
  });

  it('criterio 51: recarregar a lista fecha os detalhes e descarta as movimentacoes', () => {
    init();
    openDetails('CDB Aurora 110% CDI');
    httpMock.expectOne(TX_URL(15)).flush(TXS);

    click(q<HTMLInputElement>('input[type="checkbox"]', positions())!);
    oneList().flush(FAKE);
    fixture.detectChanges();
    expect(q('#investment-detail-15')).toBeNull();
    expect(button(row('CDB Aurora 110% CDI'), 'Detalhes')!.getAttribute('aria-expanded')).toBe('false');

    openDetails('CDB Aurora 110% CDI');
    httpMock.expectOne(TX_URL(15)).flush(TXS);
  });

  // ===================== H. Rodape =====================

  it('criterio 52: rodape com texto secundario', () => {
    init();

    const footer = q('.investments-footer')!;
    // FE-7 criterio 21: texto novo do rodape (unico teste do FE-6 alterado, criterio 27 do FE-7).
    expect(norm(footer.textContent)).toBe(
      'Valores informados pelo seu banco via Open Finance. Rentabilidade calculada pela instituição; lucro aproximado = ' +
        'saldo \u2212 valor aplicado; preço médio = valor aplicado \u00f7 quantidade, e a variação compara a cotação ' +
        'atual com o preço médio.'
    );
    expect(getComputedStyle(footer).color).toBe('rgb(107, 100, 88)');
  });

  // ===================== K. Acessibilidade e layout =====================

  it('criterio 66: hierarquia de titulos e botoes type=button', () => {
    init();

    expect(qa('h2').map((h) => norm(h.textContent))).toEqual(['Resumo', 'Alocação por tipo', 'Posições']);
    expect(qa('h3').length).toBe(6);
    expect(qa('h4').length).toBe(7);
    expect(qa<HTMLButtonElement>('button').every((b) => b.getAttribute('type') === 'button')).toBeTrue();
  });

  it('criterio 67: cores de lucro positivo e pill de vencimento', () => {
    init({ list: list(CDB, inv({ investmentId: 2, name: 'Breve', maturityDate: '2027-01-10' })) });

    expect(getComputedStyle(q('.investment__profit--positive')!).color).toBe('rgb(75, 107, 48)');
    const soon = q('.investment__maturity--soon')!;
    expect(getComputedStyle(soon).color).toBe('rgb(124, 34, 66)');
    expect(getComputedStyle(soon).backgroundColor).toBe('rgb(246, 225, 218)');
  });

  it('criterio 69: chip e "Detalhes" com area de toque >= 44x44', () => {
    init();

    for (const target of [chip('COE'), button(row('PETR4'), 'Detalhes')!]) {
      const rect = target.getBoundingClientRect();
      expect(rect.width).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeGreaterThanOrEqual(44);
    }
  });

  it('QA-02: o select "Instituicao" tem outline visivel no :focus-visible', () => {
    init();
    const select = q<HTMLSelectElement>('select')!;
    select.focus();

    expect(select.matches(':focus-visible')).toBeTrue();
    const style = getComputedStyle(select);
    expect(style.outlineStyle).toBe('solid');
    expect(style.outlineWidth).toBe('2px');
  });

  it('QA-03: em 1180px os pares da linha usam a largura (Saldo, Aplicado, Lucro e Rentabilidade na mesma linha, sem quebrar o lucro)', () => {
    init();
    const host = el();
    host.style.display = 'block';
    host.style.width = '1180px';

    const li = row('CDB Aurora 110% CDI');
    const dd = (term: string) =>
      qa('dt', li).find((d) => norm(d.textContent) === term)!.nextElementSibling as HTMLElement;
    const tops = ['Saldo', 'Aplicado', 'Lucro aprox.', 'Rentabilidade'].map((t) => dd(t).getBoundingClientRect().top);
    expect(new Set(tops.map(Math.round)).size).withContext(String(tops)).toBe(1);
    const lineHeight = parseFloat(getComputedStyle(dd('Saldo')).lineHeight) || dd('Saldo').getBoundingClientRect().height;
    expect(dd('Lucro aprox.').getBoundingClientRect().height).toBeLessThan(lineHeight * 1.5 + 1);
    expect(dd('Vencimento').getBoundingClientRect().height).toBeLessThan(lineHeight * 1.5 + 1);
    const values = q('.investment__values', li)!.getBoundingClientRect();
    expect(dd('Rentabilidade').getBoundingClientRect().right).toBeGreaterThan(values.left + values.width * 0.6);
  });

  it('criterio 70: sem rolagem horizontal em 343px com um detalhe aberto', () => {
    init();
    const host = el();
    host.style.display = 'block';
    host.style.width = '343px';
    openDetails('Aurora Previdência VGBL Moderado');
    httpMock.expectOne(TX_URL(17)).flush(TXS);
    fixture.detectChanges();

    expect(host.scrollWidth).toBeLessThanOrEqual(host.clientWidth + 1);
  });

  // ===================== FE-7: preco medio e cotacao (docs/specs/fe-7-preco-medio.md) =====================

  const ddOf = (li: HTMLElement, term: string) =>
    qa('dt', li).find((d) => norm(d.textContent) === term)?.nextElementSibling as HTMLElement | undefined;

  it('FE-7 criterio 10: linha de PETR4 com Quantidade, Preco medio e Cotacao atual com variacao', () => {
    init({ list: FAKE_Q });

    const li = row('PETR4');
    expect(pair(li, 'Quantidade')).toBe('200');
    expect(pair(li, 'Preço médio')).toBe('R$ 34,50');
    expect(pair(li, 'Cotação atual')).toBe('R$ 38,45 (+11,45%)');
  });

  it('FE-7 criterio 11: BOVA11 (ETF) e HGLG11 (FII com "cotas")', () => {
    init({ list: FAKE_Q });

    expect(pair(row('BOVA11'), 'Quantidade')).toBe('50');
    expect(pair(row('BOVA11'), 'Preço médio')).toBe('R$ 120,00');
    expect(pair(row('BOVA11'), 'Cotação atual')).toBe('R$ 128,30 (+6,92%)');
    expect(pair(row('HGLG11'), 'Quantidade')).toBe('30 cotas');
    expect(pair(row('HGLG11'), 'Preço médio')).toBe('R$ 155,00');
    expect(pair(row('HGLG11'), 'Cotação atual')).toBe('R$ 163,00 (+5,16%)');
  });

  it('FE-7 criterio 12: ordem dos <dt> na linha de PETR4 (e Indexador/Vencimento depois)', () => {
    init({
      list: list(PETR4_Q, inv({ ...PETR4_Q, investmentId: 30, name: 'Com indexador', indexer: InvestmentIndexer.Cdi, indexerPercentage: 100, maturityDate: '2028-01-10' }))
    });

    expect(qa('dt', row('PETR4')).map((d) => norm(d.textContent))).toEqual([
      'Saldo',
      'Aplicado',
      'Lucro aprox.',
      'Rentabilidade',
      'Quantidade',
      'Preço médio',
      'Cotação atual'
    ]);
    expect(qa('dt', row('Com indexador')).map((d) => norm(d.textContent)).slice(4)).toEqual([
      'Quantidade',
      'Preço médio',
      'Cotação atual',
      'Indexador',
      'Vencimento'
    ]);
  });

  it('FE-7 criterio 13: formatos de preco medio e cotacao na moeda do item', () => {
    init({
      list: list(
        inv({ ...BOVA11_Q, unitValue: 128.3 }),
        inv({ ...PETR4_Q, investmentId: 31, name: 'Em dolar', currencyCode: 'USD', averagePrice: 34.5, unitValue: 38.123456 })
      )
    });

    expect(pair(row('BOVA11'), 'Cotação atual')).toBe('R$ 128,30 (+6,92%)');
    expect(pair(row('Em dolar'), 'Preço médio')).toBe('US$ 34,50');
    expect(pair(row('Em dolar'), 'Cotação atual')).toBe('US$ 38,123456 (+11,45%)');
  });

  it('FE-7 criterio 14/26: variacao num span visivel, nowrap, com classe e cor do sinal; sinal no texto', () => {
    init({
      list: list(
        PETR4_Q,
        inv({ ...BOVA11_Q, unitValueChangePercentage: -3.2 }),
        inv({ ...HGLG11, unitValueChangePercentage: 0 })
      )
    });

    const positive = q('.investment__change', row('PETR4'))!;
    expect(positive.parentElement).toBe(ddOf(row('PETR4'), 'Cotação atual')!);
    expect(norm(positive.textContent)).toBe('(+11,45%)');
    expect(positive.hasAttribute('aria-hidden')).toBeFalse();
    expect(getComputedStyle(positive).whiteSpace).toBe('nowrap');
    expect(positive.classList).toContain('investment__change--positive');
    expect(getComputedStyle(positive).color).toBe('rgb(75, 107, 48)');

    const negative = q('.investment__change', row('BOVA11'))!;
    expect(norm(negative.textContent)).toBe(`(${MINUS}3,20%)`);
    expect(negative.classList).toContain('investment__change--negative');
    expect(getComputedStyle(negative).color).toBe('rgb(124, 34, 66)');

    const zero = q('.investment__change', row('HGLG11'))!;
    expect(norm(zero.textContent)).toBe('(0,00%)');
    expect(zero.classList).not.toContain('investment__change--positive');
    expect(zero.classList).not.toContain('investment__change--negative');

    // Criterio 26: o sinal esta no texto do <dd>, nao so na cor nem em title.
    expect(norm(ddOf(row('PETR4'), 'Cotação atual')!.textContent)).toContain('+11,45%');
    expect(positive.hasAttribute('title')).toBeFalse();
  });

  it('FE-7 criterio 15: averagePrice null mostra "—" e cotacao sem variacao', () => {
    init({ list: list(inv({ ...PETR4_Q, averagePrice: null, unitValueChangePercentage: null })) });

    const li = row('PETR4');
    expect(pair(li, 'Preço médio')).toBe('—');
    expect(pair(li, 'Cotação atual')).toBe('R$ 38,45');
    expect(q('.investment__change', li)).toBeNull();
  });

  it('FE-7 criterio 15: unitValue null mostra "—" sem variacao', () => {
    init({ list: list(inv({ ...PETR4_Q, unitValue: null, unitValueChangePercentage: null })) });

    expect(pair(row('PETR4'), 'Cotação atual')).toBe('—');
    expect(q('.investment__change', row('PETR4'))).toBeNull();
  });

  it('FE-7 criterio 15: quantity null mostra "—"', () => {
    init({ list: list(inv({ ...PETR4_Q, quantity: null })) });

    expect(pair(row('PETR4'), 'Quantidade')).toBe('—');
  });

  it('FE-7 criterio 15: os tres nulos mantem os 3 pares com "—"', () => {
    init({
      list: list(inv({ ...PETR4_Q, quantity: null, averagePrice: null, unitValue: null, unitValueChangePercentage: null }))
    });

    const li = row('PETR4');
    expect(pair(li, 'Quantidade')).toBe('—');
    expect(pair(li, 'Preço médio')).toBe('—');
    expect(pair(li, 'Cotação atual')).toBe('—');
  });

  it('FE-7 criterio 15: campos ausentes (API antes do BE-6) se comportam como null, sem erro no console', () => {
    const consoleError = spyOn(console, 'error').and.callThrough();
    const legacy = inv({ ...PETR4 });
    delete legacy.averagePrice;
    delete legacy.unitValueChangePercentage;
    init({ list: list(legacy) });

    const li = row('PETR4');
    expect(pair(li, 'Quantidade')).toBe('200');
    expect(pair(li, 'Preço médio')).toBe('—');
    expect(pair(li, 'Cotação atual')).toBe('R$ 38,45');
    expect(q('.investment__change', li)).toBeNull();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('FE-7 criterio 15: preco medio e cotacao preenchidos com variacao null nao mostram variacao', () => {
    init({ list: list(inv({ ...PETR4_Q, unitValueChangePercentage: null })) });

    expect(pair(row('PETR4'), 'Preço médio')).toBe('R$ 34,50');
    expect(pair(row('PETR4'), 'Cotação atual')).toBe('R$ 38,45');
    expect(q('.investment__change', row('PETR4'))).toBeNull();
  });

  it('FE-7 criterio 16: a UI nao recalcula a variacao', () => {
    init({ list: list(inv({ ...PETR4_Q, unitValueChangePercentage: 99 })) });

    expect(pair(row('PETR4'), 'Cotação atual')).toBe('R$ 38,45 (+99,00%)');
  });

  it('FE-7 criterio 17: os demais tipos nao tem o bloco nem a variacao na linha', () => {
    const filled = { quantity: 10, unitValue: 2, averagePrice: 1.5, unitValueChangePercentage: 33.33 };
    init({
      list: list(
        inv({ ...FUNDO, ...filled }),
        inv({ ...PREV, ...filled }),
        inv({ investmentId: 40, name: 'RF', type: InvestmentType.RendaFixa, ...filled }),
        inv({ investmentId: 41, name: 'Coe', type: InvestmentType.Coe, ...filled }),
        inv({ investmentId: 42, name: 'Outro', type: InvestmentType.Outro, ...filled })
      )
    });

    for (const name of [FUNDO.name, PREV.name, 'RF', 'Coe', 'Outro']) {
      const li = row(name);
      expect(pair(li, 'Quantidade')).withContext(name).toBeNull();
      expect(pair(li, 'Preço médio')).withContext(name).toBeNull();
      expect(pair(li, 'Cotação atual')).withContext(name).toBeNull();
      expect(q('.investment__change', li)).withContext(name).toBeNull();
    }
  });

  it('FE-7 criterio 18: encerrado mostra o bloco e a variacao mantem a cor do sinal', () => {
    init();
    click(q<HTMLInputElement>('input[type="checkbox"]', positions())!);
    oneList().flush(list(inv({ ...PETR4_Q, status: InvestmentStatus.Encerrado })));
    fixture.detectChanges();

    const li = row('PETR4');
    expect(li.classList).toContain('investment--closed');
    expect(pair(li, 'Cotação atual')).toBe('R$ 38,45 (+11,45%)');
    const change = q('.investment__change', li)!;
    expect(change.classList).toContain('investment__change--positive');
    expect(getComputedStyle(change).color).toBe('rgb(75, 107, 48)');
  });

  it('FE-7 criterio 19: detalhe de PETR4 sem Quantidade, Valor da cota, Cotacao atual nem Preco medio', () => {
    init({ list: FAKE_Q });
    openDetails('PETR4');
    httpMock.expectOne(TX_URL(21)).flush({ investmentTransactionResponses: [] });
    fixture.detectChanges();

    const region = q('#investment-detail-21')!;
    expect(pair(region, 'Código')).toBe('PETR4');
    for (const term of ['Quantidade', 'Valor da cota', 'Cotação atual', 'Preço médio']) {
      expect(pair(region, term)).withContext(term).toBeNull();
    }
  });

  it('FE-7 criterio 20: detalhe da PREV ganha "Preco medio" logo apos "Valor da cota", sem variacao', () => {
    init({ list: list(inv({ ...PREV, averagePrice: 1.31, unitValueChangePercentage: 12.32 })) });
    openDetails(PREV.name);
    httpMock.expectOne(TX_URL(17)).flush({ investmentTransactionResponses: [] });
    fixture.detectChanges();

    const region = q('#investment-detail-17')!;
    expect(pair(region, 'Quantidade')).toBe('15.210,334');
    expect(pair(region, 'Valor da cota')).toBe('R$ 1,4714');
    expect(pair(region, 'Preço médio')).toBe('R$ 1,31');
    const terms = qa('dt', region).map((d) => norm(d.textContent));
    expect(terms.indexOf('Preço médio')).toBe(terms.indexOf('Valor da cota') + 1);
    expect(q('.investment__change', region)).toBeNull();
    expect(region.textContent).not.toContain('12,32');
  });

  it('FE-7 criterio 20: detalhe da PREV com averagePrice null nao tem "Preco medio"', () => {
    init({ list: list(inv({ ...PREV, averagePrice: null })) });
    openDetails(PREV.name);
    httpMock.expectOne(TX_URL(17)).flush({ investmentTransactionResponses: [] });
    fixture.detectChanges();

    expect(pair(q('#investment-detail-17')!, 'Preço médio')).toBeNull();
  });

  it('FE-7 criterio 22: em 1180px a primeira fileira nao muda e Quantidade/Preco medio/Cotacao ficam numa fileira abaixo', () => {
    init({ list: FAKE_Q });
    const host = el();
    host.style.display = 'block';
    host.style.width = '1180px';

    const li = row('PETR4');
    const top = (term: string) => Math.round(ddOf(li, term)!.getBoundingClientRect().top);
    const first = ['Saldo', 'Aplicado', 'Lucro aprox.', 'Rentabilidade'].map(top);
    const second = ['Quantidade', 'Preço médio', 'Cotação atual'].map(top);
    expect(new Set(first).size).withContext(String(first)).toBe(1);
    expect(new Set(second).size).withContext(String(second)).toBe(1);
    expect(second[0]).toBeGreaterThan(first[0]);
    const quote = ddOf(li, 'Cotação atual')!;
    const lineHeight = parseFloat(getComputedStyle(quote).lineHeight) || ddOf(li, 'Saldo')!.getBoundingClientRect().height;
    expect(quote.getBoundingClientRect().height).toBeLessThan(lineHeight * 1.5 + 1);
  });

  it('FE-7 criterio 23: sem rolagem horizontal em 343px com PETR4, BOVA11, HGLG11 e o detalhe de PETR4 aberto', () => {
    init({ list: list(PETR4_Q, BOVA11_Q, HGLG11, inv({ ...PETR4_Q, investmentId: 50, name: 'Grande', quantity: 1234567.123456 })) });
    const host = el();
    host.style.display = 'block';
    host.style.width = '343px';
    openDetails('PETR4');
    httpMock.expectOne(TX_URL(21)).flush(TXS);
    fixture.detectChanges();

    expect(host.scrollWidth).toBeLessThanOrEqual(host.clientWidth + 1);
  });
});
