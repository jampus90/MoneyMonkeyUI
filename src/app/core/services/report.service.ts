// Service dos relatorios (FE-2), consumindo GET /api/report/* (docs/api-contract.md, secao
// "Reports (novo em ARQ-1)"). Todos os params sao sempre enviados (D1/D2): o frontend nao
// depende dos defaults (UTC) da API. Authorization anexado pelo auth.interceptor.ts.

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { TransactionType } from '../models/enums.model';
import {
  CashFlowResponse,
  CreditCardCommitmentResponse,
  MonthlySummaryResponse,
  NetWorthResponse,
  SpendingByCategoryResponse
} from '../models/report.model';

const REPORTS_URL = `${environment.apiBaseUrl}/api/report`;

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);

  getMonthlySummary(
    month: number,
    year: number,
    includeCreditCardInstallments: boolean
  ): Observable<MonthlySummaryResponse> {
    return this.http.get<MonthlySummaryResponse>(`${REPORTS_URL}/monthly-summary`, {
      params: { month, year, includeCreditCardInstallments }
    });
  }

  // `type` e numerico (enum do contrato): Entrada = 0 tambem e enviado, nunca omitido.
  getSpendingByCategory(
    from: string,
    to: string,
    type: TransactionType,
    includeCreditCardInstallments: boolean
  ): Observable<SpendingByCategoryResponse> {
    return this.http.get<SpendingByCategoryResponse>(`${REPORTS_URL}/spending-by-category`, {
      params: { from, to, type, includeCreditCardInstallments }
    });
  }

  getCashFlow(from: string, to: string, includeCreditCardInstallments: boolean): Observable<CashFlowResponse> {
    return this.http.get<CashFlowResponse>(`${REPORTS_URL}/cash-flow`, {
      params: { from, to, includeCreditCardInstallments }
    });
  }

  getCreditCardCommitment(): Observable<CreditCardCommitmentResponse> {
    return this.http.get<CreditCardCommitmentResponse>(`${REPORTS_URL}/credit-card-commitment`);
  }

  /** FE-6: patrimonio atual (contas sem cartoes + investimentos ativos). Sem parametros, sem historico. */
  getNetWorth(): Observable<NetWorthResponse> {
    return this.http.get<NetWorthResponse>(`${REPORTS_URL}/net-worth`);
  }
}
