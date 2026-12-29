// FE-6 (docs/specs/fe-6-investimentos-patrimonio.md), secao I: card "Patrimonio total" no Painel.
// O GET /api/report/net-worth sai no ngOnInit, junto com as demais secoes (D13).
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideRouter } from '@angular/router';

import { DashboardComponent } from './dashboard.component';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';
import { NetWorthResponse } from '../../core/models/report.model';
import { InvestmentType } from '../../core/models/enums.model';

registerLocaleData(localePt);

const API = environment.apiBaseUrl;
const SUMMARY_URL = `${API}/api/report/monthly-summary`;
const CATEGORIES_URL = `${API}/api/report/spending-by-category`;
const COMMITMENT_URL = `${API}/api/report/credit-card-commitment`;
const ACCOUNTS_URL = `${API}/api/accounts`;
const TX_URL = `${API}/api/transaction`;
const CATEGORY_URL = `${API}/api/category`;
const NET_WORTH_URL = `${API}/api/report/net-worth`;
const MINUS = '\u2212';

const NET_WORTH: NetWorthResponse = {
  netWorth: 92365.07,
  accountsBalance: 15082.17,
  investmentsBalance: 77282.9,
  creditCardBalance: 1274.9,
  investmentAllocation: [
    { type: InvestmentType.RendaFixa, balance: 23642.73, percentage: 30.59 },
    { type: InvestmentType.Previdencia, balance: 22380.4, percentage: 28.96 },
    { type: InvestmentType.Fundo, balance: 12004.77, percentage: 15.53 },
    { type: InvestmentType.Acao, balance: 7690, percentage: 9.95 },
    { type: InvestmentType.Etf, balance: 6415, percentage: 8.3 }
  ],
  excludedNonBrlCount: 0,
  staleConnectionCount: 0,
  oldestUpdatedAt: '2026-12-28T13:45:00Z'
};

describe('DashboardComponent (FE-6): Patrimonio total', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getFirstName: () => 'Ana' } },
        { provide: LOCALE_ID, useValue: 'pt-BR' }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 29, 10, 0));
    fixture = TestBed.createComponent(DashboardComponent);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    httpMock.verify();
  });

  const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();
  const q = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = fixture.nativeElement) =>
    root.querySelector<T>(selector);
  const qa = (selector: string, root: ParentNode = fixture.nativeElement) =>
    Array.from(root.querySelectorAll<HTMLElement>(selector));
  const one = (url: string): TestRequest => httpMock.expectOne((r) => r.method === 'GET' && r.url === url);
  const card = () => q('.dashboard-networth')!;
  const link = (root: ParentNode, text: string) =>
    qa('a', root).find((a) => norm(a.textContent) === text) as HTMLAnchorElement | undefined;
  const pair = (root: HTMLElement, term: string): string | null => {
    const dt = qa('dt', root).find((d) => norm(d.textContent) === term);
    return dt ? norm(dt.nextElementSibling?.textContent) : null;
  };

  /** Responde as secoes existentes (FE-4) com vazio e o net-worth com `netWorth`. */
  function init(netWorth: NetWorthResponse | 'error' | 'pending' = NET_WORTH): TestRequest {
    fixture.detectChanges();
    one(SUMMARY_URL).flush({
      month: 12,
      year: 2026,
      totalIncome: 0,
      totalExpense: 0,
      creditCardExpense: 0,
      balance: 0,
      accumulatedBalance: 0,
      transactionCount: 0,
      previousMonth: { month: 11, year: 2026, totalIncome: 0, totalExpense: 0, creditCardExpense: 0, balance: 0, transactionCount: 0 }
    });
    one(CATEGORIES_URL).flush({ from: '2026-12-01', to: '2026-12-31', type: 1, totalValue: 0, categories: [] });
    one(ACCOUNTS_URL).flush({ bankAccountResponses: [], totalBalance: 0, creditCardBalance: 0 });
    one(COMMITMENT_URL).flush({ fromMonth: 12, fromYear: 2026, totalValue: 0, cards: [], months: [] });
    one(TX_URL).flush({ transactionResponses: [] });
    one(CATEGORY_URL).flush({ categoryResponses: [] });
    const req = one(NET_WORTH_URL);
    if (netWorth === 'error') req.flush('erro', { status: 500, statusText: 'Server Error' });
    else if (netWorth !== 'pending') req.flush(netWorth);
    fixture.detectChanges();
    return req;
  }

  it('criterio 53: um GET net-worth sem params ao abrir; trocar o mes nao refaz', () => {
    const req = init();
    expect(req.request.urlWithParams).toBe(NET_WORTH_URL);

    q<HTMLButtonElement>('app-month-picker button[aria-label="Mês anterior"]')!.click();
    fixture.detectChanges();
    httpMock.match((r) => r.url === SUMMARY_URL || r.url === CATEGORIES_URL || r.url === TX_URL);
    httpMock.expectNone(NET_WORTH_URL);
  });

  it('criterio 54: <section class="dashboard-networth card"> com h2 e primeiro filho de .dashboard-grid', () => {
    init();

    const section = card();
    expect(section.tagName).toBe('SECTION');
    expect(section.classList).toContain('card');
    expect(section.getAttribute('aria-labelledby')).toBe('dashboard-networth-title');
    const h2 = q('#dashboard-networth-title', section)!;
    expect(h2.tagName).toBe('H2');
    expect(norm(h2.textContent)).toBe('Patrimônio total');
    expect(q('.dashboard-grid')!.firstElementChild).toBe(section);
  });

  it('criterio 55: valor em destaque e <dl> com Contas e Investimentos', () => {
    init();

    expect(norm(q('.dashboard-networth__total', card())?.textContent)).toBe('R$ 92.365,07');
    expect(pair(card(), 'Contas')).toBe('R$ 15.082,17');
    expect(pair(card(), 'Investimentos')).toBe('R$ 77.282,90');
  });

  it('criterio 55: patrimonio negativo com U+2212 e classe --negative; contas negativas tambem', () => {
    init({ ...NET_WORTH, netWorth: -500, accountsBalance: -77782.9 });

    const total = q('.dashboard-networth__total', card())!;
    expect(norm(total.textContent)).toBe(`${MINUS} R$ 500,00`);
    expect(total.classList).toContain('dashboard-networth__total--negative');
    expect(pair(card(), 'Contas')).toBe(`${MINUS} R$ 77.782,90`);
  });

  it('criterio 56: fatura de cartao em aberto so quando > 0', () => {
    init();
    expect(norm(q('.dashboard-networth__cards', card())?.textContent)).toBe(
      'Fatura de cartão em aberto: R$ 1.274,90 (não descontada do patrimônio)'
    );

    fixture.componentInstance.reloadNetWorth();
    one(NET_WORTH_URL).flush({ ...NET_WORTH, creditCardBalance: 0 });
    fixture.detectChanges();
    expect(q('.dashboard-networth__cards', card())).toBeNull();
  });

  it('criterio 57: 5 tipos -> 3 barras + "e mais 2 tipos" e o link "ver investimentos"', () => {
    init();

    expect(qa('app-allocation-bars li', card()).length).toBe(3);
    expect(norm(q('.allocation-bars__more', card())?.textContent)).toBe('e mais 2 tipos');
    expect(link(card(), 'ver investimentos')?.getAttribute('href')).toBe('/accounts/investments');
  });

  it('QA-05: a linha da fatura nao cola na primeira barra da alocacao', () => {
    init();

    const cards = q('.dashboard-networth__cards', card())!.getBoundingClientRect();
    const bars = q('app-allocation-bars', card())!.getBoundingClientRect();
    expect(bars.top - cards.bottom).toBeGreaterThanOrEqual(12);
  });

  it('criterio 57: alocacao vazia nao tem barras nem link', () => {
    init({ ...NET_WORTH, investmentsBalance: 0, netWorth: 15082.17, investmentAllocation: [] });

    expect(q('app-allocation-bars', card())).toBeNull();
    expect(link(card(), 'ver investimentos')).toBeUndefined();
  });

  it('criterio 58: avisos de desatualizacao (com "Ver conexoes") e de outra moeda no card', () => {
    init({ ...NET_WORTH, staleConnectionCount: 2, excludedNonBrlCount: 1 });

    const stale = q('.dashboard-networth__notice--stale', card())!;
    expect(stale.getAttribute('role')).toBe('status');
    expect(norm(q('.dashboard-networth__notice-text', stale)?.textContent)).toBe(
      '2 conexões precisam de atenção, então alguns valores podem estar desatualizados.'
    );
    expect(link(stale, 'Ver conexões')?.getAttribute('href')).toBe('/accounts');
    expect(norm(q('.dashboard-networth__notice--currency', card())?.textContent)).toBe(
      '1 item em outra moeda não entra nos totais.'
    );
  });

  it('criterio 58: data antiga sem link; dados recentes sem aviso', () => {
    init({ ...NET_WORTH, oldestUpdatedAt: '2026-12-20T12:00:00Z' });
    expect(norm(q('.dashboard-networth__notice--stale', card())?.textContent)).toBe(
      'Alguns valores não são atualizados desde 20/12/2026.'
    );

    fixture.componentInstance.reloadNetWorth();
    one(NET_WORTH_URL).flush(NET_WORTH);
    fixture.detectChanges();
    expect(q('.dashboard-networth__notice--stale', card())).toBeNull();
    expect(q('.dashboard-networth__notice--currency', card())).toBeNull();
  });

  it('criterio 59: oldestUpdatedAt null mostra o vazio com "Ir para Contas", sem valor nem barras', () => {
    init({ ...NET_WORTH, netWorth: 0, accountsBalance: 0, investmentsBalance: 0, creditCardBalance: 0, investmentAllocation: [], oldestUpdatedAt: null });

    expect(norm(q('.empty-state', card())?.textContent)).toBe('Conecte um banco para ver aqui o seu patrimônio.');
    expect(link(card(), 'Ir para Contas')?.getAttribute('href')).toBe('/accounts');
    expect(q('.dashboard-networth__total', card())).toBeNull();
    expect(q('app-allocation-bars', card())).toBeNull();
  });

  it('criterio 60: pendente mostra "Carregando..."', () => {
    const req = init('pending');

    expect(norm(q('.loading-state', card())?.textContent)).toBe('Carregando...');
    req.flush(NET_WORTH);
  });

  it('criterio 60: erro com alerta e "Tentar novamente" que refaz so o net-worth; outros cards intactos', () => {
    init('error');

    expect(norm(q('[role="alert"]', card())?.textContent)).toBe('Não foi possível carregar seu patrimônio.');
    expect(qa('[role="alert"]').length).toBe(1);
    expect(norm(q('.dashboard-accounts .empty-state')?.textContent)).toBe(
      'Conecte um banco para ver aqui o saldo real das suas contas.'
    );

    const retry = qa('button', card()).find((b) => norm(b.textContent) === 'Tentar novamente') as HTMLButtonElement;
    expect(retry.type).toBe('button');
    retry.click();
    fixture.detectChanges();
    one(NET_WORTH_URL).flush(NET_WORTH);
    for (const url of [SUMMARY_URL, CATEGORIES_URL, ACCOUNTS_URL, COMMITMENT_URL, TX_URL, CATEGORY_URL]) {
      httpMock.expectNone(url);
    }
    fixture.detectChanges();
    expect(norm(q('.dashboard-networth__total', card())?.textContent)).toBe('R$ 92.365,07');
  });

  it('criterio 61: sem grafico de evolucao, serie ou comparacao com mes anterior', () => {
    init();

    expect(q('svg, canvas', card())).toBeNull();
    expect(norm(card().textContent)).not.toMatch(/mês anterior|evolução| vs /i);
  });

  it('criterio 70: card sem rolagem horizontal em 343px', () => {
    init();
    const section = card();
    section.style.width = '343px';
    section.style.boxSizing = 'border-box';

    expect(section.scrollWidth).toBeLessThanOrEqual(section.clientWidth + 1);
  });
});
