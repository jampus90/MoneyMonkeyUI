// Modelos da secao "Bank Accounts (novo em ARQ-1)" de docs/api-contract.md.

import { BankAccountType } from './enums.model';

export interface BankAccountResponse {
  bankAccountId: number;
  bankConnectionId: number;
  institutionName: string;
  name: string;
  type: BankAccountType;
  number?: string;
  balance: number;
  currencyCode: string;
  updatedAt: string;
}

export interface BankAccountResponseList {
  bankAccountResponses: BankAccountResponse[];
  totalBalance: number;
  creditCardBalance: number;
}
