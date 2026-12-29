// Service de transacoes, consumindo GET/POST /api/transaction (docs/api-contract.md,
// secao "Transactions"). Autenticacao (Authorization: Bearer <token>) e anexada
// automaticamente pelo auth.interceptor.ts entregue no MVP-1.

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  TransactionFilter,
  TransactionRequest,
  TransactionResponse,
  TransactionResponseList
} from '../models/transaction.model';

const TRANSACTIONS_URL = `${environment.apiBaseUrl}/api/transaction`;
// Ordem fixa dos query params na URL (mesma ordem do contrato).
const FILTER_KEYS: (keyof TransactionFilter)[] = ['from', 'to', 'type', 'categoryId', 'source', 'bankAccountId'];

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private readonly http = inject(HttpClient);

  // FE-4: filtros opcionais viram query params (ARQ-1). So `null`/`undefined` sao omitidos:
  // enums numericos com valor 0 (Entrada, Manual) sao enviados.
  getAll(filter: TransactionFilter = {}): Observable<TransactionResponseList> {
    let params = new HttpParams();
    for (const key of FILTER_KEYS) {
      const value = filter[key];
      if (value != null) {
        params = params.set(key, value);
      }
    }
    return this.http.get<TransactionResponseList>(TRANSACTIONS_URL, { params });
  }

  create(request: TransactionRequest): Observable<TransactionResponse> {
    return this.http.post<TransactionResponse>(TRANSACTIONS_URL, request);
  }
}
