// Service do Open Finance (FE-3): docs/api-contract.md, secao "Open Finance (novo em ARQ-1)".
// Autenticacao (Bearer) anexada pelo auth.interceptor.ts. POST /webhook nao e chamado pelo frontend.

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  BankConnectionResponse,
  BankConnectionResponseList,
  CategoryRuleRequest,
  CategoryRuleResponse,
  CategoryRuleResponseList,
  ConnectTokenRequest,
  ConnectTokenResponse,
  CreateBankConnectionRequest,
  OpenFinanceStatusResponse,
  SyncResultResponse
} from '../models/open-finance.model';

const OPEN_FINANCE_URL = `${environment.apiBaseUrl}/api/open-finance`;

@Injectable({ providedIn: 'root' })
export class OpenFinanceService {
  private readonly http = inject(HttpClient);

  getStatus(): Observable<OpenFinanceStatusResponse> {
    return this.http.get<OpenFinanceStatusResponse>(`${OPEN_FINANCE_URL}/status`);
  }

  /** Corpo opcional: sem argumento envia `{}`. Pedir sempre um token novo ao abrir o widget (expiresAt pode ser null). */
  createConnectToken(request: ConnectTokenRequest = {}): Observable<ConnectTokenResponse> {
    return this.http.post<ConnectTokenResponse>(`${OPEN_FINANCE_URL}/connect-token`, request);
  }

  createConnection(request: CreateBankConnectionRequest): Observable<BankConnectionResponse> {
    return this.http.post<BankConnectionResponse>(`${OPEN_FINANCE_URL}/connections`, request);
  }

  getConnections(): Observable<BankConnectionResponseList> {
    return this.http.get<BankConnectionResponseList>(`${OPEN_FINANCE_URL}/connections`);
  }

  syncConnection(bankConnectionId: number): Observable<SyncResultResponse> {
    return this.http.post<SyncResultResponse>(`${OPEN_FINANCE_URL}/connections/${bankConnectionId}/sync`, null);
  }

  /** `deleteTransactions` sempre explicito (D4). */
  deleteConnection(bankConnectionId: number, deleteTransactions: boolean): Observable<void> {
    const params = new HttpParams().set('deleteTransactions', String(deleteTransactions));
    return this.http.delete<void>(`${OPEN_FINANCE_URL}/connections/${bankConnectionId}`, { params });
  }

  getCategoryRules(): Observable<CategoryRuleResponseList> {
    return this.http.get<CategoryRuleResponseList>(`${OPEN_FINANCE_URL}/category-rules`);
  }

  createCategoryRule(request: CategoryRuleRequest): Observable<CategoryRuleResponse> {
    return this.http.post<CategoryRuleResponse>(`${OPEN_FINANCE_URL}/category-rules`, request);
  }

  deleteCategoryRule(categoryRuleId: number): Observable<void> {
    return this.http.delete<void>(`${OPEN_FINANCE_URL}/category-rules/${categoryRuleId}`);
  }
}
