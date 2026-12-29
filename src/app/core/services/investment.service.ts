// Service de investimentos (FE-6): docs/api-contract.md, secao "Investments (novo em ARQ-2)".
// Somente leitura; Authorization anexado pelo auth.interceptor.ts.

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  InvestmentFilter,
  InvestmentResponseList,
  InvestmentTransactionResponseList
} from '../models/investment.model';

const INVESTMENTS_URL = `${environment.apiBaseUrl}/api/investments`;

@Injectable({ providedIn: 'root' })
export class InvestmentService {
  private readonly http = inject(HttpClient);

  /** Campos undefined/null nao viram param; `type = 0` (RendaFixa) e enviado (criterio 2). */
  getAll(filter: InvestmentFilter = {}): Observable<InvestmentResponseList> {
    let params = new HttpParams();
    for (const key of ['type', 'bankConnectionId', 'includeClosed'] as const) {
      const value = filter[key];
      if (value != null) params = params.set(key, String(value));
    }
    return this.http.get<InvestmentResponseList>(INVESTMENTS_URL, { params });
  }

  /** Sem `from`/`to`: todas as movimentacoes gravadas (D7). */
  getTransactions(investmentId: number): Observable<InvestmentTransactionResponseList> {
    return this.http.get<InvestmentTransactionResponseList>(`${INVESTMENTS_URL}/${investmentId}/transactions`);
  }
}
