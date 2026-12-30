// Modelos da secao "Open Finance (novo em ARQ-1)" de docs/api-contract.md (FE-3).
// Opcionais tipados como `?: T | null`: a API envia null em vez de omitir (ajustado pos-implementacao).

import { BankAccountResponse } from './bank-account.model';
import { BankConnectionStatus, OpenFinanceProviderType } from './enums.model';

export interface OpenFinanceStatusResponse {
  provider: OpenFinanceProviderType;
  enabled: boolean;
  connectionCount: number;
}

export interface ConnectTokenRequest {
  bankConnectionId?: number; // int32; modo "update" (reconectar)
}

export interface ConnectTokenResponse {
  provider: OpenFinanceProviderType;
  accessToken: string; // repassar ao widget; nao guardar
  itemId?: string | null; // so ao reconectar: item a atualizar no widget
  expiresAt?: string | null; // Pluggy: sempre null - pedir token novo a cada abertura
}

export interface CreateBankConnectionRequest {
  itemId: string; // max 100
}

export interface BankConnectionResponse {
  bankConnectionId: number;
  provider: OpenFinanceProviderType;
  institutionName: string;
  status: BankConnectionStatus;
  statusMessage?: string | null;
  lastSyncAt?: string | null;
  consentExpiresAt?: string | null;
  createdAt: string;
  accounts: BankAccountResponse[];
  investmentCount: number; // (novo em ARQ-2) investimentos Ativo desta conexao
  investmentsBalance: number; // (novo em ARQ-2) soma do balance desses investimentos (BRL)
}

export interface BankConnectionResponseList {
  bankConnectionResponses: BankConnectionResponse[];
}

export interface SyncResultResponse {
  bankConnectionId: number;
  status: BankConnectionStatus;
  lastSyncAt?: string | null;
  accountsCreated: number;
  accountsUpdated: number;
  transactionsCreated: number;
  transactionsUpdated: number;
  transactionsSkipped: number;
  investmentsCreated: number; // (novo em ARQ-2)
  investmentsUpdated: number;
  investmentsClosed: number;
  investmentTransactionsCreated: number;
  investmentTransactionsUpdated: number;
}

export interface CategoryRuleRequest {
  pattern?: string; // max 100
  externalCategory?: string; // max 100
  categoryId: number;
}

export interface CategoryRuleResponse {
  categoryRuleId: number;
  pattern?: string | null;
  externalCategory?: string | null;
  categoryId: number;
  createdAt: string;
}

export interface CategoryRuleResponseList {
  categoryRuleResponses: CategoryRuleResponse[];
}
