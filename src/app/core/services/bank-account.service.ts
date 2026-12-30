// Service de contas bancarias importadas via Open Finance (FE-2, base compartilhada com
// FE-3/FE-4): GET /api/accounts (docs/api-contract.md, secao "Bank Accounts (novo em ARQ-1)").

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { BankAccountResponseList, ImportedCardInvoiceResponse } from '../models/bank-account.model';

const ACCOUNTS_URL = `${environment.apiBaseUrl}/api/accounts`;

@Injectable({ providedIn: 'root' })
export class BankAccountService {
  private readonly http = inject(HttpClient);

  getAll(): Observable<BankAccountResponseList> {
    return this.http.get<BankAccountResponseList>(ACCOUNTS_URL);
  }

  /** Fatura de um cartao importado; sem mes/ano, a aberta. */
  getCardInvoice(bankAccountId: number, month?: number, year?: number): Observable<ImportedCardInvoiceResponse> {
    const params = month && year ? new HttpParams().set('month', month).set('year', year) : undefined;
    return this.http.get<ImportedCardInvoiceResponse>(`${ACCOUNTS_URL}/${bankAccountId}/fatura`, { params });
  }
}
