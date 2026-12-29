// Modelos da secao "Investments (novo em ARQ-2)" de docs/api-contract.md (FE-6).
// Opcionais tipados como `?: T | null` (a API envia null). Percentuais em pontos percentuais (1.05 = 1,05%).

import { InvestmentIndexer, InvestmentStatus, InvestmentTransactionType, InvestmentType } from './enums.model';

export interface InvestmentResponse {
  investmentId: number;
  bankConnectionId: number;
  institutionName: string;
  name: string;
  type: InvestmentType;
  subtype?: string | null;
  code?: string | null;
  issuer?: string | null;
  status: InvestmentStatus;
  balance: number;
  amountInvested?: number | null;
  profitAmount?: number | null;
  profitPercentage?: number | null;
  quantity?: number | null;
  unitValue?: number | null;
  // Novo em BE-6; preco medio e variacao da cotacao em pontos percentuais, calculados pela API.
  averagePrice?: number | null;
  unitValueChangePercentage?: number | null;
  monthlyReturn?: number | null;
  yearToDateReturn?: number | null;
  last12MonthsReturn?: number | null;
  indexer?: InvestmentIndexer | null;
  indexerPercentage?: number | null;
  fixedRate?: number | null;
  purchaseDate?: string | null; // date
  maturityDate?: string | null; // date
  currencyCode: string;
  updatedAt: string; // date-time
}

export interface InvestmentResponseList {
  investmentResponses: InvestmentResponse[];
  totalBalance: number;
}

export interface InvestmentTransactionResponse {
  investmentTransactionId: number;
  investmentId: number;
  type: InvestmentTransactionType;
  description: string;
  amount: number; // sempre positivo
  quantity?: number | null;
  unitValue?: number | null;
  date: string; // date
}

export interface InvestmentTransactionResponseList {
  investmentTransactionResponses: InvestmentTransactionResponse[];
}

/** Query params opcionais de GET /api/investments (so do frontend). */
export interface InvestmentFilter {
  type?: InvestmentType;
  bankConnectionId?: number;
  includeClosed?: boolean;
}
