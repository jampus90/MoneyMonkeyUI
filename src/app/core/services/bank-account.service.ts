// Service de contas bancarias importadas via Open Finance (FE-2, base compartilhada com
// FE-3/FE-4): GET /api/accounts (docs/api-contract.md, secao "Bank Accounts (novo em ARQ-1)").

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { BankAccountResponseList } from '../models/bank-account.model';

const ACCOUNTS_URL = `${environment.apiBaseUrl}/api/accounts`;

@Injectable({ providedIn: 'root' })
export class BankAccountService {
  private readonly http = inject(HttpClient);

  getAll(): Observable<BankAccountResponseList> {
    return this.http.get<BankAccountResponseList>(ACCOUNTS_URL);
  }
}
