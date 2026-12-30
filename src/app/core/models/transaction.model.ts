// DTOs de transacao espelhando docs/api-contract.md (secao "Transactions").

import { PaymentMethod, TransactionSource, TransactionType } from './enums.model';

export interface TransactionResponse {
  transactionId: number; // int32
  transactionName: string;
  value: number;
  type: TransactionType;
  paymentMethod?: PaymentMethod;
  categoryId?: number; // int32
  transactionDate?: string; // date
  source: TransactionSource; // (novo em ARQ-1) sempre presente; antigas = Manual
  bankAccountId?: number; // (novo em ARQ-1) int32; so em importadas e enquanto a conta existir
  externalCategory?: string; // (novo em ARQ-1) so informativo
  isInternalTransfer: boolean; // (novo em ARQ-1) true = nao entra nos relatorios
  isPending?: boolean; // compra de cartao importada em fatura nao fechada
  installmentNumber?: number;
  installmentsCount?: number;
}

export interface TransactionResponseList {
  transactionResponses: TransactionResponse[];
}

export interface TransactionRequest {
  transactionName: string; // max 100
  value: number; // > 0.01
  type: TransactionType;
  paymentMethod?: PaymentMethod;
  categoryId?: number; // int32
  transactionDate?: string; // date, opcional
  isInternalTransfer?: boolean; // (novo em ARQ-1) opcional, default false na API
}

/** (novo em ARQ-1) Tipo so do frontend: query params de GET /api/transaction. */
export interface TransactionFilter {
  from?: string; // date
  to?: string; // date
  type?: TransactionType;
  categoryId?: number;
  source?: TransactionSource;
  bankAccountId?: number;
}
