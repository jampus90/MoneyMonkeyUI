// FE-4 (docs/specs/fe-4-transacoes-painel-insights.md, secoes E a J): Painel por mes com
// resumo da API, Saldo em contas, Proximas faturas, top categorias e Transacoes do mes.
// Testes no nivel HTTP (HttpTestingController) para validar as chamadas exatas.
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
import { TransactionResponse } from '../../core/models/transaction.model';
import {
  CategorySpendingResponse,
  CreditCardCommitmentResponse,
  MonthlySummaryResponse,
  SpendingByCategoryResponse
} from '../../core/models/report.model';
import { BankAccountResponse, BankAccountResponseList } from '../../core/models/bank-account.model';
import { BankAccountType, TransactionSource, TransactionType } from '../../core/models/enums.model';

registerLocaleData(localePt);

const API = environment.apiBaseUrl;
const SUMMARY_URL = `${API}/api/report/monthly-summary`;
const CATEGORIES_URL = `${API}/api/report/spending-by-category`;
const COMMITMENT_URL = `${API}/api/report/credit-card-commitment`;
const ACCOUNTS_URL = `${API}/api/accounts`;
const TX_URL = `${API}/api/transaction`;
const CATEGORY_URL = `${API}/api/category`;
// FE-6 (ajuste pos-implementacao): o Painel tambem pede o patrimonio ao abrir.
const NET_WORTH_URL = `${API}/api/report/net-worth`;
const NET_WORTH_EMPTY = {
  netWorth: 0,
  accountsBalance: 0,
  investmentsBalance: 0,
  creditCardBalance: 0,
  investmentAllocation: [],
  excludedNonBrlCount: 0,
  staleConnectionCount: 0,
  oldestUpdatedAt: null
};
const MINUS = '\u2212';

// Exemplo de MoneyMonkeyDocs/01-relatorios.md
const SUMMARY: MonthlySummaryResponse = {
  month: 12,
  year: 2026,
  totalIncome: 8500,
  totalExpense: 6230.4,
  creditCardExpense: 1830.4,
  balance: 2269.6,
  accumulatedBalance: 15420.1,
  transactionCount: 47,
  previousMonth: {
    month: 11,
    year: 2026,
    totalIncome: 8500,
    totalExpense: 7010,
    creditCardExpense: 2100,
    balance: 1490,
    transactionCount: 52
  },
  incomeChangePercent: 0,
  expenseChangePercent: -11.12
};

const COMMITMENT: CreditCardCommitmentResponse = {
  fromMonth: 12,
  fromYear: 2026,
  totalValue: 4380,
  cards: [
    { creditCardId: 1, name: 'Nubank', lastFourDigits: '1234', totalValue: 3180 },
    { creditCardId: 2, name: 'Inter', lastFourDigits: '9876', totalValue: 1200 }
  ],
  months: [
    {
      month: 12,
      year: 2026,
      totalValue: 1830.4,
      cards: [
        { creditCardId: 1, name: 'Nubank', value: 1430.4 },
        { creditCardId: 2, name: 'Inter', value: 400 }
      ]
    },
    {
      month: 1,
      year: 2027,
      totalValue: 1350,
      cards: [
        { creditCardId: 1, name: 'Nubank', value: 950 },
        { creditCardId: 2, name: 'Inter', value: 400 }
      ]
    }
  ]
};

function bankAccount(overrides: Partial<BankAccountResponse>): BankAccountResponse {
  return {
    bankAccountId: 1,
    bankConnectionId: 1,
    institutionName: 'Banco Aurora (fictício)',
    name: 'Conta Corrente',
    type: BankAccountType.Corrente,
    balance: 0,
    currencyCode: 'BRL',
    updatedAt: '2026-12-15T09:00:00Z',
    ...overrides
  };
}

// 3 contas do FE-3 (criterio 17 de la).
const ACCOUNTS: BankAccountResponseList = {
  bankAccountResponses: [
    bankAccount({ bankAccountId: 1, name: 'Conta Corrente', number: '•••• 1234', balance: 4832.17 }),
    bankAccount({ bankAccountId: 2, name: 'Cartão Aurora Platinum', type: BankAccountType.CartaoCredito, balance: 1274.9 }),
    bankAccount({
      bankAccountId: 3,
      institutionName: 'Banco Horizonte (fictício)',
      name: 'Poupança',
      type: BankAccountType.Poupanca,
      balance: 10250
    })
  ],
  totalBalance: 15082.17,
  creditCardBalance: 1274.9
};

function spending(count: number): SpendingByCategoryResponse {
  const categories: CategorySpendingResponse[] = Array.from({ length: count }, (_, i) => ({
    categoryId: i + 1,
    categoryName: `Categoria ${i + 1}`,
    value: 100 * (count - i),
    percentage: 10,
    transactionCount: 1
  }));
  return { from: '2026-12-01', to: '2026-12-31', type: TransactionType.Saida, totalValue: 1000, categories };
}

function tx(overrides: Partial<TransactionResponse> = {}): TransactionResponse {
  return {
    transactionId: 1,
    transactionName: 'Mercado',
    value: 100,
    type: TransactionType.Saida,
    source: TransactionSource.Manual,
    isInternalTransfer: false,
    ...overrides
  };
}

describe('DashboardComponent (FE-4)', () => {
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
    jasmine.clock().mockDate(new Date(2026, 11, 15, 10, 0));
    fixture = TestBed.createComponent(DashboardComponent);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    httpMock.verify();
  });

  // --- helpers ---

  function q<T extends HTMLElement = HTMLElement>(selector: string): T | null {
    return (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
  }

  function qa(selector: string): HTMLElement[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(selector));
  }

  function norm(text: string | null | undefined): string {
    return (text ?? '').replace(/\s+/g, ' ').trim();
  }

  function one(url: string): TestRequest {
    return httpMock.expectOne((r) => r.method === 'GET' && r.url === url);
  }

  function count(url: string): number {
    return httpMock.match((r) => r.method === 'GET' && r.url === url).length;
  }

  interface Responses {
    summary?: MonthlySummaryResponse | 'error' | 'pending';
    categories?: SpendingByCategoryResponse | 'error' | 'pending';
    accounts?: BankAccountResponseList | 'error' | 'pending';
    commitment?: CreditCardCommitmentResponse | 'error' | 'pending';
    transactions?: TransactionResponse[] | 'error' | 'pending';
  }

  // Requisicoes deixadas pendentes por init(), por URL.
  let pending: Record<string, TestRequest> = {};

  function respond(req: TestRequest, body: unknown): void {
    if (body === 'pending') {
      pending[req.request.url] = req;
      return;
    }
    if (body === 'error') {
      req.flush('erro', { status: 500, statusText: 'Server Error' });
    } else {
      req.flush(body as object);
    }
  }

  function init(responses: Responses = {}): void {
    pending = {};
    fixture.detectChanges();
    respond(one(SUMMARY_URL), responses.summary ?? SUMMARY);
    respond(one(CATEGORIES_URL), responses.categories ?? spending(3));
    respond(one(ACCOUNTS_URL), responses.accounts ?? ACCOUNTS);
    respond(one(COMMITMENT_URL), responses.commitment ?? COMMITMENT);
    const transactions = responses.transactions ?? [];
    respond(one(TX_URL), Array.isArray(transactions) ? { transactionResponses: transactions } : transactions);
    one(CATEGORY_URL).flush({ categoryResponses: [] });
    one(NET_WORTH_URL).flush(NET_WORTH_EMPTY);
    fixture.detectChanges();
  }

  function previousMonth(): void {
    q<HTMLButtonElement>('app-month-picker button[aria-label="Mês anterior"]')!.click();
    fixture.detectChanges();
  }

  function link(container: HTMLElement | null, text: string): HTMLAnchorElement | undefined {
    return Array.from(container?.querySelectorAll<HTMLAnchorElement>('a') ?? []).find((a) => norm(a.textContent) === text);
  }

  // ===================== E. Mes e resumo =====================

  it('criterio 26: chamadas exatas ao abrir; sem GET /api/creditcard nem fatura', () => {
    fixture.detectChanges();

    expect(one(SUMMARY_URL).request.urlWithParams).toBe(
      `${SUMMARY_URL}?month=12&year=2026&includeCreditCardInstallments=true`
    );
    expect(one(CATEGORIES_URL).request.urlWithParams).toBe(
      `${CATEGORIES_URL}?from=2026-12-01&to=2026-12-31&type=1&includeCreditCardInstallments=true`
    );
    one(ACCOUNTS_URL);
    expect(one(COMMITMENT_URL).request.urlWithParams).toBe(COMMITMENT_URL);
    expect(one(TX_URL).request.urlWithParams).toBe(`${TX_URL}?from=2026-12-01&to=2026-12-31`);
    one(CATEGORY_URL);
    one(NET_WORTH_URL);
    expect(httpMock.match((r) => r.url.includes('/api/creditcard')).length).toBe(0);
  });

  it('criterio 27: cabecalho com saudacao, data e seletor de mes limitado ao mes atual', () => {
    init();

    const header = q('.dashboard-header')!;
    expect(norm(header.querySelector('.dashboard-hero__line')?.textContent)).toBe(
      'Olá, Ana — terça-feira, 15 de dezembro de 2026'
    );
    expect(header.querySelector('app-month-picker')).toBeTruthy();
    expect(norm(header.querySelector('app-month-picker')?.textContent)).toContain('dezembro de 2026');
    expect(q<HTMLButtonElement>('app-month-picker button[aria-label="Próximo mês"]')!.disabled).toBeTrue();
  });

  it('criterio 27 (D9): ir para novembro refaz so summary, categorias e transacoes', () => {
    init();

    previousMonth();

    expect(one(SUMMARY_URL).request.urlWithParams).toBe(
      `${SUMMARY_URL}?month=11&year=2026&includeCreditCardInstallments=true`
    );
    expect(one(CATEGORIES_URL).request.urlWithParams).toBe(
      `${CATEGORIES_URL}?from=2026-11-01&to=2026-11-30&type=1&includeCreditCardInstallments=true`
    );
    expect(one(TX_URL).request.urlWithParams).toBe(`${TX_URL}?from=2026-11-01&to=2026-11-30`);
    expect(count(ACCOUNTS_URL)).toBe(0);
    expect(count(COMMITMENT_URL)).toBe(0);
    expect(count(CATEGORY_URL)).toBe(0);
  });

  it('criterio 27 (D10): resposta atrasada do mes anterior e descartada', () => {
    fixture.detectChanges();
    const decSummary = one(SUMMARY_URL);
    const decCategories = one(CATEGORIES_URL);
    const decTx = one(TX_URL);
    one(ACCOUNTS_URL).flush(ACCOUNTS);
    one(COMMITMENT_URL).flush(COMMITMENT);
    one(CATEGORY_URL).flush({ categoryResponses: [] });
    one(NET_WORTH_URL).flush(NET_WORTH_EMPTY);

    previousMonth();
    one(SUMMARY_URL).flush({ ...SUMMARY, month: 11, accumulatedBalance: 100 });
    one(CATEGORIES_URL).flush(spending(1));
    one(TX_URL).flush({ transactionResponses: [tx({ transactionName: 'Novembro', transactionDate: '2026-11-10' })] });
    fixture.detectChanges();

    for (const req of [decSummary, decCategories, decTx]) {
      if (!req.cancelled) {
        req.flush(req === decTx ? { transactionResponses: [tx({ transactionName: 'Dezembro', transactionDate: '2026-12-10' })] } : req === decSummary ? SUMMARY : spending(7));
      }
    }
    fixture.detectChanges();

    expect(norm(q('.dashboard-hero__balance')?.textContent)).toBe('R$ 100,00');
    expect(qa('.dashboard-recent__name').map((e) => norm(e.textContent))).toEqual(['Novembro']);
    expect(qa('app-category-bars li').length).toBe(1);
  });

  it('criterio 28 (D6): heroi "Resultado acumulado" com accumulatedBalance e legenda do mes', () => {
    init();

    const hero = q('.dashboard-hero')!;
    expect(norm(hero.querySelector('.dashboard-hero__label')?.textContent)).toBe('Resultado acumulado');
    expect(norm(hero.querySelector('.dashboard-hero__balance')?.textContent)).toBe('R$ 15.420,10');
    expect(norm(hero.querySelector('.dashboard-hero__caption')?.textContent)).toBe(
      'tudo o que está registrado no app até o fim de dezembro de 2026'
    );
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('entradas − saídas de todas as transações');
  });

  it('criterio 28: accumulatedBalance negativo usa U+2212', () => {
    init({ summary: { ...SUMMARY, accumulatedBalance: -320.5 } });

    expect(norm(q('.dashboard-hero__balance')?.textContent)).toBe(`${MINUS} R$ 320,50`);
  });

  function card(modifier: 'entradas' | 'saidas' | 'resultado'): HTMLElement {
    return q(`.dashboard-summary__card--${modifier}`)!;
  }

  it('criterio 29: tres mini-cards na ordem, valores, variacao e links', () => {
    init();

    const cards = qa('.dashboard-summary__card');
    expect(cards.map((c) => norm(c.querySelector('.dashboard-summary__label')?.textContent))).toEqual([
      'Entradas do mês',
      'Saídas do mês',
      'Resultado do mês'
    ]);
    expect(cards.map((c) => c.tagName)).toEqual(['A', 'A', 'A']);

    expect(norm(card('entradas').querySelector('.dashboard-summary__value')?.textContent)).toBe('R$ 8.500,00');
    const incomeChange = card('entradas').querySelector('.dashboard-summary__change')!;
    expect(norm(incomeChange.textContent)).toBe('= 0,0% vs nov/2026');
    expect(incomeChange.getAttribute('aria-label')).toBe('Sem variação em relação a nov/2026');
    expect(card('entradas').getAttribute('href')).toBe('/transactions');

    expect(norm(card('saidas').querySelector('.dashboard-summary__value')?.textContent)).toBe('R$ 6.230,40');
    const expenseChange = card('saidas').querySelector('.dashboard-summary__change')!;
    expect(norm(expenseChange.textContent)).toBe('▼ 11,1% vs nov/2026');
    expect(expenseChange.getAttribute('aria-label')).toBe('Queda de 11,1% em relação a nov/2026');
    expect(norm(card('saidas').textContent)).toContain('inclui R$ 1.830,40 de faturas de cartão');
    expect(card('saidas').getAttribute('href')).toBe('/transactions');

    expect(norm(card('resultado').querySelector('.dashboard-summary__value')?.textContent)).toBe('+ R$ 2.269,60');
    expect(norm(card('resultado').textContent)).toContain('47 lançamentos');
    expect(card('resultado').getAttribute('href')).toBe('/reports');
  });

  it('criterio 29: sem variacao e sem faturas de cartao', () => {
    init({ summary: { ...SUMMARY, incomeChangePercent: null, expenseChangePercent: undefined, creditCardExpense: 0, transactionCount: 1 } });

    expect(norm(card('entradas').querySelector('.dashboard-summary__change')?.textContent)).toBe('sem comparação com nov/2026');
    expect(norm(card('saidas').querySelector('.dashboard-summary__change')?.textContent)).toBe('sem comparação com nov/2026');
    expect(norm(card('saidas').textContent)).not.toContain('faturas de cartão');
    expect(norm(card('resultado').textContent)).toContain('1 lançamento');
    expect(norm(card('resultado').textContent)).not.toContain('1 lançamentos');
  });

  it('criterio 30: resumo pendente mostra Carregando no heroi e nos 3 mini-cards', () => {
    init({ summary: 'pending' });

    expect(norm(q('.dashboard-hero .loading-state')?.textContent)).toBe('Carregando...');
    for (const modifier of ['entradas', 'saidas', 'resultado'] as const) {
      expect(norm(card(modifier).querySelector('.loading-state')?.textContent)).toBe('Carregando...');
    }
  });

  it('criterio 30: erro no resumo mostra um alerta no heroi, "—" nos cards e Tentar novamente refaz so o resumo', () => {
    init({ summary: 'error' });

    const alerts = qa('[role="alert"]');
    expect(alerts.length).toBe(1);
    expect(alerts[0].closest('.dashboard-hero')).toBeTruthy();
    expect(norm(alerts[0].textContent)).toBe('Não foi possível carregar o resumo do mês.');
    for (const modifier of ['entradas', 'saidas', 'resultado'] as const) {
      expect(norm(card(modifier).querySelector('.dashboard-summary__value')?.textContent)).toBe('—');
    }

    const retry = qa('.dashboard-hero button').find((b) => norm(b.textContent) === 'Tentar novamente')!;
    retry.click();
    fixture.detectChanges();

    one(SUMMARY_URL).flush(SUMMARY);
    expect(count(CATEGORIES_URL) + count(TX_URL) + count(ACCOUNTS_URL) + count(COMMITMENT_URL)).toBe(0);
    fixture.detectChanges();
    expect(norm(q('.dashboard-hero__balance')?.textContent)).toBe('R$ 15.420,10');
  });

  // ===================== F. Saldo em contas =====================

  it('criterio 31: Saldo em contas com total, contas nao cartao, faturas conectadas e link', () => {
    init();

    const section = q('.dashboard-accounts')!;
    expect(norm(section.querySelector('h2')?.textContent)).toBe('Saldo em contas');
    expect(norm(section.querySelector('.dashboard-accounts__total')?.textContent)).toBe('R$ 15.082,17');
    expect(norm(section.textContent)).toContain('saldo informado pelos bancos conectados');

    const items = Array.from(section.querySelectorAll('.dashboard-accounts__item')).map((i) => norm(i.textContent));
    expect(items.length).toBe(2);
    expect(items[0]).toContain('Conta Corrente');
    expect(items[0]).toContain('Banco Aurora (fictício)');
    expect(items[0]).toContain('R$ 4.832,17');
    expect(items[1]).toContain('Poupança');
    expect(items[1]).toContain('Banco Horizonte (fictício)');
    expect(items[1]).toContain('R$ 10.250,00');
    expect(norm(section.textContent)).not.toContain('Cartão Aurora Platinum');

    expect(norm(section.querySelector('.dashboard-accounts__cards')?.textContent)).toBe(
      'Faturas de cartões conectados: R$ 1.274,90'
    );
    expect(link(section, 'ver contas')?.getAttribute('href')).toBe('/accounts');
  });

  it('criterio 31: sem faturas conectadas a linha nao aparece', () => {
    init({ accounts: { ...ACCOUNTS, creditCardBalance: 0 } });

    expect(q('.dashboard-accounts__cards')).toBeNull();
  });

  it('criterio 32 (D8): sem contas mostra empty-state com link para /accounts', () => {
    init({ accounts: { bankAccountResponses: [], totalBalance: 0, creditCardBalance: 0 } });

    const section = q('.dashboard-accounts')!;
    expect(norm(section.querySelector('.empty-state')?.textContent)).toBe(
      'Conecte um banco para ver aqui o saldo real das suas contas.'
    );
    expect(link(section, 'Ir para Contas')?.getAttribute('href')).toBe('/accounts');
    expect(section.querySelector('.dashboard-accounts__total')).toBeNull();
  });

  it('criterio 33: contas pendente e erro (sem tentar de novo, resto nao afetado)', () => {
    init({ accounts: 'error' });

    const section = q('.dashboard-accounts')!;
    const alert = section.querySelector('[role="alert"]')!;
    expect(norm(alert.textContent)).toBe('Não foi possível carregar suas contas.');
    expect(section.querySelector('button')).toBeNull();
    expect(norm(q('.dashboard-hero__balance')?.textContent)).toBe('R$ 15.420,10');
  });

  it('criterio 33: contas pendente mostra Carregando', () => {
    init({ accounts: 'pending' });

    expect(norm(q('.dashboard-accounts .loading-state')?.textContent)).toBe('Carregando...');
  });

  // ===================== G. Onde voce mais gastou =====================

  it('criterio 34: top 5 categorias de saida, "+ 2 outras categorias" e link', () => {
    init({ categories: spending(7) });

    const section = q('.dashboard-categories')!;
    expect(norm(section.querySelector('h2')?.textContent)).toBe('Onde você mais gastou');
    expect(norm(section.querySelector('.dashboard-categories__subtitle')?.textContent)).toBe('dezembro de 2026');
    expect(section.querySelectorAll('app-category-bars li').length).toBe(5);
    expect(section.querySelector('.category-bars__fill--expense')).toBeTruthy();
    expect(norm(section.querySelector('.dashboard-categories__more')?.textContent)).toBe('+ 2 outras categorias');
    expect(link(section, 'ver relatório completo')?.getAttribute('href')).toBe('/reports');
  });

  it('criterio 34: singular com 6 e nada com 5 ou menos', () => {
    init({ categories: spending(6) });
    expect(norm(q('.dashboard-categories__more')?.textContent)).toBe('+ 1 outra categoria');
  });

  it('criterio 34: com 5 categorias nao ha texto de outras', () => {
    init({ categories: spending(5) });
    expect(q('.dashboard-categories__more')).toBeNull();
  });

  it('criterio 35: vazio, carregando e erro das categorias', () => {
    init({ categories: spending(0) });
    expect(norm(q('.dashboard-categories .empty-state')?.textContent)).toBe('Nenhum gasto registrado em dezembro de 2026.');

    previousMonth();
    one(SUMMARY_URL).flush(SUMMARY);
    one(TX_URL).flush({ transactionResponses: [] });
    const pending = one(CATEGORIES_URL);
    fixture.detectChanges();
    expect(norm(q('.dashboard-categories .loading-state')?.textContent)).toBe('Carregando...');

    pending.flush('erro', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(norm(q('.dashboard-categories [role="alert"]')?.textContent)).toBe(
      'Não foi possível carregar os gastos por categoria.'
    );
  });

  // ===================== H. Proximas faturas =====================

  it('criterio 36: Proximas faturas com ate 3 meses, divisao por cartao, total e links', () => {
    const extra = {
      ...COMMITMENT,
      months: [
        ...COMMITMENT.months,
        { month: 2, year: 2027, totalValue: 400, cards: [{ creditCardId: 2, name: 'Inter', value: 400 }] },
        { month: 3, year: 2027, totalValue: 100, cards: [{ creditCardId: 2, name: 'Inter', value: 100 }] }
      ]
    };
    init({ commitment: extra });

    const section = q('.dashboard-commitment')!;
    expect(norm(section.querySelector('h2')?.textContent)).toBe('Próximas faturas');
    const months = Array.from(section.querySelectorAll('.dashboard-commitment__month'));
    expect(months.length).toBe(3);
    expect(norm(months[0].querySelector('.dashboard-commitment__label')?.textContent)).toBe('dez/2026');
    expect(norm(months[0].querySelector('.dashboard-commitment__value')?.textContent)).toBe('R$ 1.830,40');
    expect(norm(months[0].querySelector('.dashboard-commitment__cards')?.textContent)).toBe(
      'Nubank R$ 1.430,40 · Inter R$ 400,00'
    );
    expect(norm(months[1].querySelector('.dashboard-commitment__label')?.textContent)).toBe('jan/2027');
    expect(norm(section.querySelector('.dashboard-commitment__total')?.textContent)).toBe('Total comprometido: R$ 4.380,00');
    expect(link(section, 'ver cartões')?.getAttribute('href')).toBe('/credit-cards');
    expect(link(section, 'ver relatório')?.getAttribute('href')).toBe('/reports');
  });

  it('criterio 37: sem cartoes, sem faturas futuras e erro', () => {
    init({ commitment: { ...COMMITMENT, cards: [], months: [], totalValue: 0 } });
    const section = q('.dashboard-commitment')!;
    expect(norm(section.querySelector('.empty-state')?.textContent)).toBe('Nenhum cartão cadastrado.');
    expect(link(section, 'Cadastrar cartão')?.getAttribute('href')).toBe('/credit-cards');
  });

  it('criterio 37: cartoes sem meses mostra "Nenhuma fatura futura."', () => {
    init({ commitment: { ...COMMITMENT, months: [] } });
    expect(norm(q('.dashboard-commitment .empty-state')?.textContent)).toBe('Nenhuma fatura futura.');
  });

  it('criterio 37: carregando e erro', () => {
    init({ commitment: 'pending' });
    expect(norm(q('.dashboard-commitment .loading-state')?.textContent)).toBe('Carregando...');
    pending[COMMITMENT_URL].flush('erro', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(norm(q('.dashboard-commitment [role="alert"]')?.textContent)).toBe(
      'Não foi possível carregar as próximas faturas.'
    );
  });

  // ===================== I. Transacoes do mes =====================

  it('criterio 38: titulo muda com o mes, 5 mais recentes, badge de transferencia interna', () => {
    init({
      transactions: [
        tx({ transactionId: 1, transactionName: 'T1', transactionDate: '2026-12-01' }),
        tx({ transactionId: 2, transactionName: 'T2', transactionDate: '2026-12-02', isInternalTransfer: true }),
        tx({ transactionId: 3, transactionName: 'T3', transactionDate: '2026-12-03' }),
        tx({ transactionId: 4, transactionName: 'T4', transactionDate: '2026-12-04' }),
        tx({ transactionId: 5, transactionName: 'T5', transactionDate: '2026-12-05' }),
        tx({ transactionId: 6, transactionName: 'T6', transactionDate: '2026-12-06' })
      ]
    });

    const section = q('.dashboard-recent')!;
    expect(norm(section.querySelector('h2')?.textContent)).toBe('Transações de dezembro de 2026');
    expect(qa('.dashboard-recent__name').map((e) => norm(e.textContent))).toEqual(['T6', 'T5', 'T4', 'T3', 'T2']);
    const internal = qa('.dashboard-recent__item')[4].querySelector('.dashboard-recent__internal');
    expect(norm(internal?.textContent)).toBe('Transferência interna');
    expect(qa('.dashboard-recent__internal').length).toBe(1);
    expect(link(section, 'ver todas')?.getAttribute('href')).toBe('/transactions');

    previousMonth();
    one(SUMMARY_URL).flush(SUMMARY);
    one(CATEGORIES_URL).flush(spending(0));
    one(TX_URL).flush({ transactionResponses: [] });
    fixture.detectChanges();
    expect(norm(section.querySelector('h2')?.textContent)).toBe('Transações de novembro de 2026');
    expect(norm(section.querySelector('.empty-state')?.textContent)).toBe('Nenhuma transação em novembro de 2026.');
  });

  it('criterio 38: erro nas transacoes mantem a mensagem atual', () => {
    init({ transactions: 'error' });
    expect(norm(q('.dashboard-recent [role="alert"]')?.textContent)).toBe(
      'Não foi possível carregar suas transações. Tente novamente.'
    );
  });

  // ===================== J. Acessibilidade =====================

  it('criterio 39: secoes com aria-labelledby no titulo, na ordem de leitura definida', () => {
    init();

    const page = q('.dashboard-page')!;
    const blocks = Array.from(page.querySelectorAll<HTMLElement>('header.dashboard-header, section'));
    expect(blocks.map((b) => b.classList[0])).toEqual([
      'dashboard-header',
      'dashboard-hero',
      'dashboard-summary',
      'dashboard-networth',
      'dashboard-accounts',
      'dashboard-commitment',
      'dashboard-categories',
      'dashboard-recent'
    ]);
    blocks
      .filter((b) => b.tagName === 'SECTION')
      .forEach((section) => {
        const id = section.getAttribute('aria-labelledby');
        expect(id).withContext(section.className).toBeTruthy();
        const title = page.querySelector(`#${id}`);
        expect(title).withContext(section.className).toBeTruthy();
        expect(section.contains(title)).withContext(section.className).toBeTrue();
      });
  });
});
