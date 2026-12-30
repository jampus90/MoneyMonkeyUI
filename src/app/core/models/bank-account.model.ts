// Modelos da secao "Bank Accounts (novo em ARQ-1)" de docs/api-contract.md.

import { BankAccountType, CardInvoiceStatus } from './enums.model';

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
  creditLimit?: number | null; // so CartaoCredito, quando o banco informa
  billClosingDate?: string | null; // date
  billDueDate?: string | null; // date
}

export interface ImportedCardInvoiceItemResponse {
  transactionId?: number | null; // null = parcela prevista
  description: string;
  categoryId?: number | null;
  externalCategory?: string | null;
  purchaseDate: string; // date
  installmentNumber?: number | null;
  installmentsCount?: number | null;
  value: number; // negativo = estorno
  isForecast: boolean;
}

export interface ImportedCardInvoiceResponse {
  bankAccountId: number;
  invoiceMonth: number; // mes do vencimento
  invoiceYear: number;
  status: CardInvoiceStatus;
  closingDate: string; // date
  dueDate: string; // date
  datesEstimated: boolean;
  totalValue: number;
  itemsTotal: number;
  totalFromBank: boolean;
  minimumPayment?: number | null;
  items: ImportedCardInvoiceItemResponse[];
}

export interface BankAccountResponseList {
  bankAccountResponses: BankAccountResponse[];
  totalBalance: number;
  creditCardBalance: number;
}
