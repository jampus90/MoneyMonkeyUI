// Modelos da secao "Reports (novo em ARQ-1)" de docs/api-contract.md. Campos
// "ausente/null" do contrato tipados como `?: number | null`.

import { InvestmentType, TransactionType } from './enums.model';

export interface MonthlyTotalsResponse {
  month: number;
  year: number;
  totalIncome: number;
  totalExpense: number;
  creditCardExpense: number;
  balance: number;
  transactionCount: number;
}

export interface MonthlySummaryResponse {
  month: number;
  year: number;
  totalIncome: number;
  totalExpense: number;
  creditCardExpense: number;
  balance: number;
  accumulatedBalance: number;
  transactionCount: number;
  previousMonth: MonthlyTotalsResponse;
  incomeChangePercent?: number | null;
  expenseChangePercent?: number | null;
}

export interface CategorySpendingResponse {
  categoryId?: number | null;
  categoryName: string;
  value: number;
  percentage: number;
  transactionCount: number;
}

export interface SpendingByCategoryResponse {
  from: string;
  to: string;
  type: TransactionType;
  totalValue: number;
  categories: CategorySpendingResponse[];
}

export interface CashFlowMonthResponse {
  month: number;
  year: number;
  totalIncome: number;
  totalExpense: number;
  creditCardExpense: number;
  balance: number;
  accumulatedBalance: number;
}

export interface CashFlowResponse {
  fromMonth: number;
  fromYear: number;
  toMonth: number;
  toYear: number;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  months: CashFlowMonthResponse[];
}

export interface CardCommitmentTotalResponse {
  creditCardId: number;
  name: string;
  lastFourDigits: string;
  totalValue: number;
}

export interface CardCommitmentValueResponse {
  creditCardId: number;
  name: string;
  value: number;
}

export interface CommitmentMonthResponse {
  month: number;
  year: number;
  totalValue: number;
  cards: CardCommitmentValueResponse[];
}

export interface CreditCardCommitmentResponse {
  fromMonth: number;
  fromYear: number;
  totalValue: number;
  cards: CardCommitmentTotalResponse[];
  months: CommitmentMonthResponse[];
}

// (novo em ARQ-2) FE-6: patrimonio atual. Sem historico.
export interface InvestmentAllocationResponse {
  type: InvestmentType;
  balance: number;
  percentage: number;
}

export interface NetWorthResponse {
  netWorth: number;
  accountsBalance: number;
  investmentsBalance: number;
  creditCardBalance: number;
  investmentAllocation: InvestmentAllocationResponse[];
  excludedNonBrlCount: number;
  staleConnectionCount: number;
  oldestUpdatedAt?: string | null;
}
