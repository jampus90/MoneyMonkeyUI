import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';

import { environment } from '../../../environments/environment';
import { BankAccountService } from './bank-account.service';
import { BankAccountResponseList } from '../models/bank-account.model';
import { BankAccountType } from '../models/enums.model';

describe('BankAccountService (FE-2)', () => {
  let service: BankAccountService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    service = TestBed.inject(BankAccountService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('criterio 5: getAll envia 1 GET para /api/accounts sem params e repassa a resposta', () => {
    const response: BankAccountResponseList = {
      bankAccountResponses: [
        {
          bankAccountId: 1,
          bankConnectionId: 2,
          institutionName: 'Banco Aurora',
          name: 'Conta Corrente',
          type: BankAccountType.Corrente,
          number: '•••• 1234',
          balance: -50.5,
          currencyCode: 'BRL',
          updatedAt: '2026-12-28T10:00:00Z'
        }
      ],
      totalBalance: -50.5,
      creditCardBalance: 0
    };
    let received: BankAccountResponseList | undefined;

    service.getAll().subscribe((res) => (received = res));

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/accounts`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(response);
    expect(received).toEqual(response);
  });
});
