import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';

import { environment } from '../../../environments/environment';
import { ReportService } from './report.service';
import {
  BankAccountType,
  BankConnectionStatus,
  OpenFinanceProviderType,
  InvestmentType,
  TransactionSource,
  TransactionType
} from '../models/enums.model';
import {
  CashFlowResponse,
  CreditCardCommitmentResponse,
  MonthlySummaryResponse,
  NetWorthResponse,
  SpendingByCategoryResponse
} from '../models/report.model';

// FE-2 criterio 1: valores numericos dos enums novos (ARQ-1).
describe('enums ARQ-1 (FE-2 criterio 1)', () => {
  it('tem os valores numericos do contrato', () => {
    expect(TransactionSource.Manual).toBe(0);
    expect(TransactionSource.OpenFinance).toBe(1);
    expect(BankAccountType.Corrente).toBe(0);
    expect(BankAccountType.Poupanca).toBe(1);
    expect(BankAccountType.CartaoCredito).toBe(2);
    expect(BankAccountType.Outro).toBe(3);
    expect(BankConnectionStatus.Pendente).toBe(0);
    expect(BankConnectionStatus.Atualizando).toBe(1);
    expect(BankConnectionStatus.Ativa).toBe(2);
    expect(BankConnectionStatus.AcaoNecessaria).toBe(3);
    expect(BankConnectionStatus.Erro).toBe(4);
    expect(OpenFinanceProviderType.None).toBe(0);
    expect(OpenFinanceProviderType.Fake).toBe(1);
    expect(OpenFinanceProviderType.Pluggy).toBe(2);
    expect(TransactionType.Entrada).toBe(0);
    expect(TransactionType.Saida).toBe(1);
  });
});

describe('ReportService (FE-2)', () => {
  let service: ReportService;
  let httpMock: HttpTestingController;
  const base = `${environment.apiBaseUrl}/api/report`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    service = TestBed.inject(ReportService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('criterio 2: getMonthlySummary envia month, year e includeCreditCardInstallments e repassa a resposta', () => {
    const response = { month: 12, year: 2026 } as MonthlySummaryResponse;
    let received: MonthlySummaryResponse | undefined;

    service.getMonthlySummary(12, 2026, true).subscribe((res) => (received = res));

    const req = httpMock.expectOne((r) => r.url === `${base}/monthly-summary`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('month')).toBe('12');
    expect(req.request.params.get('year')).toBe('2026');
    expect(req.request.params.get('includeCreditCardInstallments')).toBe('true');
    req.flush(response);
    expect(received).toEqual(response);
  });

  it('criterio 2: includeCreditCardInstallments=false tambem e enviado', () => {
    service.getMonthlySummary(1, 2027, false).subscribe();

    const req = httpMock.expectOne((r) => r.url === `${base}/monthly-summary`);
    expect(req.request.urlWithParams).toBe(
      `${base}/monthly-summary?month=1&year=2027&includeCreditCardInstallments=false`
    );
    req.flush({});
  });

  it('criterio 3: getSpendingByCategory envia type=0 para Entrada (nao omite) e type=1 para Saida', () => {
    let received: SpendingByCategoryResponse | undefined;
    const response = { totalValue: 10, categories: [] } as unknown as SpendingByCategoryResponse;

    service.getSpendingByCategory('2026-12-01', '2026-12-31', TransactionType.Entrada, true).subscribe((res) => (received = res));
    const income = httpMock.expectOne((r) => r.url === `${base}/spending-by-category`);
    expect(income.request.method).toBe('GET');
    expect(income.request.urlWithParams).toBe(
      `${base}/spending-by-category?from=2026-12-01&to=2026-12-31&type=0&includeCreditCardInstallments=true`
    );
    income.flush(response);
    expect(received).toEqual(response);

    service.getSpendingByCategory('2026-12-01', '2026-12-31', TransactionType.Saida, true).subscribe();
    const expense = httpMock.expectOne((r) => r.url === `${base}/spending-by-category`);
    expect(expense.request.params.get('type')).toBe('1');
    expense.flush(response);
  });

  it('criterio 4: getCashFlow envia from, to e includeCreditCardInstallments', () => {
    let received: CashFlowResponse | undefined;
    const response = { months: [] } as unknown as CashFlowResponse;

    service.getCashFlow('2026-07-01', '2026-12-31', false).subscribe((res) => (received = res));

    const req = httpMock.expectOne((r) => r.url === `${base}/cash-flow`);
    expect(req.request.method).toBe('GET');
    expect(req.request.urlWithParams).toBe(
      `${base}/cash-flow?from=2026-07-01&to=2026-12-31&includeCreditCardInstallments=false`
    );
    req.flush(response);
    expect(received).toEqual(response);
  });

  it('criterio 4: getCreditCardCommitment nao envia query params', () => {
    let received: CreditCardCommitmentResponse | undefined;
    const response = { totalValue: 0, cards: [], months: [] } as unknown as CreditCardCommitmentResponse;

    service.getCreditCardCommitment().subscribe((res) => (received = res));

    const req = httpMock.expectOne(`${base}/credit-card-commitment`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    expect(req.request.urlWithParams).toBe(`${base}/credit-card-commitment`);
    req.flush(response);
    expect(received).toEqual(response);
  });

  it('FE-6 criterio 4: getNetWorth faz GET /api/report/net-worth sem params e repassa a resposta', () => {
    const response: NetWorthResponse = {
      netWorth: 98470.47,
      accountsBalance: 16297.57,
      investmentsBalance: 82172.9,
      creditCardBalance: 1274.9,
      investmentAllocation: [{ type: InvestmentType.RendaFixa, balance: 23642.73, percentage: 28.77 }],
      excludedNonBrlCount: 0,
      staleConnectionCount: 0,
      oldestUpdatedAt: null
    };
    let received: NetWorthResponse | undefined;

    service.getNetWorth().subscribe((res) => (received = res));

    const req = httpMock.expectOne(`${base}/net-worth`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(response);
    expect(received).toEqual(response);
  });
});
