// FE-6 (docs/specs/fe-6-investimentos-patrimonio.md), criterios 1-3.
import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';

import { environment } from '../../../environments/environment';
import { InvestmentService } from './investment.service';
import {
  InvestmentIndexer,
  InvestmentStatus,
  InvestmentTransactionType,
  InvestmentType
} from '../models/enums.model';
import { InvestmentResponseList, InvestmentTransactionResponseList } from '../models/investment.model';

describe('enums ARQ-2/BE-4 (FE-6 criterio 1)', () => {
  it('InvestmentType tem os numeros do contrato (Fii = 2)', () => {
    expect(InvestmentType.RendaFixa).toBe(0);
    expect(InvestmentType.Fundo).toBe(1);
    expect(InvestmentType.Fii).toBe(2);
    expect(InvestmentType.Acao).toBe(3);
    expect(InvestmentType.Etf).toBe(4);
    expect(InvestmentType.Coe).toBe(5);
    expect(InvestmentType.Previdencia).toBe(6);
    expect(InvestmentType.Outro).toBe(7);
  });

  it('InvestmentStatus, InvestmentIndexer e InvestmentTransactionType tem os numeros do contrato', () => {
    expect(InvestmentStatus.Ativo).toBe(0);
    expect(InvestmentStatus.Encerrado).toBe(1);
    expect(InvestmentIndexer.PreFixado).toBe(0);
    expect(InvestmentIndexer.Cdi).toBe(1);
    expect(InvestmentIndexer.Selic).toBe(2);
    expect(InvestmentIndexer.Ipca).toBe(3);
    expect(InvestmentIndexer.Igpm).toBe(4);
    expect(InvestmentIndexer.Outro).toBe(5);
    expect(InvestmentTransactionType.Aplicacao).toBe(0);
    expect(InvestmentTransactionType.Resgate).toBe(1);
    expect(InvestmentTransactionType.Rendimento).toBe(2);
    expect(InvestmentTransactionType.Imposto).toBe(3);
    expect(InvestmentTransactionType.Outro).toBe(4);
  });
});

describe('InvestmentService (FE-6)', () => {
  let service: InvestmentService;
  let httpMock: HttpTestingController;
  const base = `${environment.apiBaseUrl}/api/investments`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(InvestmentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('criterio 2: getAll() sem filtro faz GET sem params e repassa a resposta', () => {
    const response: InvestmentResponseList = { investmentResponses: [], totalBalance: 10 };
    let received: InvestmentResponseList | undefined;

    service.getAll().subscribe((res) => (received = res));

    const req = httpMock.expectOne(base);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(response);
    expect(received).toEqual(response);
  });

  it('criterio 2: envia type=0 (RendaFixa nao e omitido), bankConnectionId e includeClosed', () => {
    service.getAll({ type: InvestmentType.RendaFixa, bankConnectionId: 7, includeClosed: true }).subscribe();

    const req = httpMock.expectOne((r) => r.url === base);
    expect(req.request.params.get('type')).toBe('0');
    expect(req.request.params.get('bankConnectionId')).toBe('7');
    expect(req.request.params.get('includeClosed')).toBe('true');
    req.flush({ investmentResponses: [], totalBalance: 0 });
  });

  it('criterio 2: includeClosed=false e enviado sozinho; undefined/null nao viram param', () => {
    service.getAll({ includeClosed: false }).subscribe();
    const only = httpMock.expectOne((r) => r.url === base);
    expect(only.request.urlWithParams).toBe(`${base}?includeClosed=false`);
    only.flush({ investmentResponses: [], totalBalance: 0 });

    service
      .getAll({ type: undefined, bankConnectionId: null as unknown as undefined, includeClosed: undefined })
      .subscribe();
    const none = httpMock.expectOne((r) => r.url === base);
    expect(none.request.params.keys()).toEqual([]);
    none.flush({ investmentResponses: [], totalBalance: 0 });
  });

  it('criterio 3: getTransactions(15) faz GET .../15/transactions sem params', () => {
    const response: InvestmentTransactionResponseList = { investmentTransactionResponses: [] };
    let received: InvestmentTransactionResponseList | undefined;

    service.getTransactions(15).subscribe((res) => (received = res));

    const req = httpMock.expectOne(`${base}/15/transactions`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(response);
    expect(received).toEqual(response);
  });
});
