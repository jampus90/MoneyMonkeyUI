import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';

import { environment } from '../../../environments/environment';
import { OpenFinanceService } from './open-finance.service';
import { BankConnectionStatus, OpenFinanceProviderType } from '../models/enums.model';
import { BankConnectionResponseList, CategoryRuleResponseList, OpenFinanceStatusResponse } from '../models/open-finance.model';

const BASE = `${environment.apiBaseUrl}/api/open-finance`;

describe('OpenFinanceService (FE-3)', () => {
  let service: OpenFinanceService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    service = TestBed.inject(OpenFinanceService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  describe('criterio 1: leitura', () => {
    it('getStatus faz GET /status e repassa a resposta', () => {
      const body: OpenFinanceStatusResponse = { provider: OpenFinanceProviderType.Fake, enabled: true, connectionCount: 2 };
      let received: unknown;
      service.getStatus().subscribe((r) => (received = r));
      const req = httpMock.expectOne(`${BASE}/status`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.keys()).toEqual([]);
      req.flush(body);
      expect(received).toEqual(body);
    });

    it('getConnections faz GET /connections e repassa a resposta', () => {
      const body: BankConnectionResponseList = {
        bankConnectionResponses: [
          {
            bankConnectionId: 1,
            provider: OpenFinanceProviderType.Fake,
            institutionName: 'Banco Aurora (fictício)',
            status: BankConnectionStatus.Ativa,
            statusMessage: null,
            lastSyncAt: null,
            consentExpiresAt: null,
            createdAt: '2026-12-28T10:00:00Z',
            accounts: [],
            investmentCount: 0,
            investmentsBalance: 0
          }
        ]
      };
      let received: unknown;
      service.getConnections().subscribe((r) => (received = r));
      const req = httpMock.expectOne(`${BASE}/connections`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.keys()).toEqual([]);
      req.flush(body);
      expect(received).toEqual(body);
    });

    it('getCategoryRules faz GET /category-rules e repassa a resposta', () => {
      const body: CategoryRuleResponseList = {
        categoryRuleResponses: [
          { categoryRuleId: 1, pattern: 'ifood', externalCategory: null, categoryId: 3, createdAt: '2026-12-28T10:00:00Z' }
        ]
      };
      let received: unknown;
      service.getCategoryRules().subscribe((r) => (received = r));
      const req = httpMock.expectOne(`${BASE}/category-rules`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.keys()).toEqual([]);
      req.flush(body);
      expect(received).toEqual(body);
    });
  });

  describe('criterio 2: escrita', () => {
    it('createConnectToken() sem argumento envia POST /connect-token com corpo {}', () => {
      service.createConnectToken().subscribe();
      const req = httpMock.expectOne(`${BASE}/connect-token`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush({ provider: OpenFinanceProviderType.Fake, accessToken: 't', expiresAt: null });
    });

    it('createConnectToken({ bankConnectionId: 7 }) envia o id como numero', () => {
      service.createConnectToken({ bankConnectionId: 7 }).subscribe();
      const req = httpMock.expectOne(`${BASE}/connect-token`);
      expect(req.request.body).toEqual({ bankConnectionId: 7 });
      req.flush({ provider: OpenFinanceProviderType.Fake, accessToken: 't' });
    });

    it('createConnection envia POST /connections com o itemId', () => {
      service.createConnection({ itemId: 'fake-item-aurora' }).subscribe();
      const req = httpMock.expectOne(`${BASE}/connections`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ itemId: 'fake-item-aurora' });
      req.flush({});
    });

    it('syncConnection(7) envia POST /connections/7/sync', () => {
      service.syncConnection(7).subscribe();
      const req = httpMock.expectOne(`${BASE}/connections/7/sync`);
      expect(req.request.method).toBe('POST');
      req.flush({});
    });

    it('deleteConnection envia deleteTransactions explicito (false e true)', () => {
      service.deleteConnection(7, false).subscribe();
      const reqFalse = httpMock.expectOne((r) => r.url === `${BASE}/connections/7`);
      expect(reqFalse.request.method).toBe('DELETE');
      expect(reqFalse.request.params.get('deleteTransactions')).toBe('false');
      reqFalse.flush(null, { status: 204, statusText: 'No Content' });

      service.deleteConnection(7, true).subscribe();
      const reqTrue = httpMock.expectOne((r) => r.url === `${BASE}/connections/7`);
      expect(reqTrue.request.params.get('deleteTransactions')).toBe('true');
      reqTrue.flush(null, { status: 204, statusText: 'No Content' });
    });

    it('createCategoryRule envia POST /category-rules com o corpo exato', () => {
      service.createCategoryRule({ pattern: 'ifood', categoryId: 3 }).subscribe();
      const req = httpMock.expectOne(`${BASE}/category-rules`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ pattern: 'ifood', categoryId: 3 });
      req.flush({});
    });

    it('deleteCategoryRule(5) envia DELETE /category-rules/5', () => {
      service.deleteCategoryRule(5).subscribe();
      const req = httpMock.expectOne(`${BASE}/category-rules/5`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
    });
  });
});
