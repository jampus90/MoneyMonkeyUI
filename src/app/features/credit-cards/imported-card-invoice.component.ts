// Fatura de um cartao importado pelo Open Finance (GET /api/accounts/{id}/fatura). Somente leitura: tudo vem do banco.
// O mes da fatura e o do vencimento; sem mes/ano a API devolve a aberta.

import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { BankAccountService } from '../../core/services/bank-account.service';
import {
  BankAccountResponse,
  ImportedCardInvoiceItemResponse,
  ImportedCardInvoiceResponse
} from '../../core/models/bank-account.model';
import { CardInvoiceStatus } from '../../core/models/enums.model';

const STATUS_LABELS: Record<CardInvoiceStatus, string> = {
  [CardInvoiceStatus.Aberta]: 'Fatura aberta',
  [CardInvoiceStatus.Fechada]: 'Fatura fechada',
  [CardInvoiceStatus.Futura]: 'Fatura futura'
};

const CENT = 0.005;

@Component({
  selector: 'app-imported-card-invoice',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './imported-card-invoice.component.html',
  styleUrl: './credit-card-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ImportedCardInvoiceComponent implements OnInit {
  private readonly bankAccountService = inject(BankAccountService);
  private readonly bankAccountId = Number(inject(ActivatedRoute).snapshot.paramMap.get('bankAccountId'));

  readonly CardInvoiceStatus = CardInvoiceStatus;

  card: BankAccountResponse | null = null;
  invoice: ImportedCardInvoiceResponse | null = null;
  isLoading = true;
  hasError = false;

  ngOnInit(): void {
    this.loadInvoice();
    // So identifica o cartao no titulo; se falhar, fica o titulo generico.
    this.bankAccountService.getAll().subscribe({
      next: ({ bankAccountResponses }) =>
        (this.card = bankAccountResponses.find((a) => a.bankAccountId === this.bankAccountId) ?? null),
      error: () => undefined
    });
  }

  loadInvoice(month?: number, year?: number): void {
    this.isLoading = true;
    this.hasError = false;
    this.bankAccountService.getCardInvoice(this.bankAccountId, month, year).subscribe({
      next: (invoice) => {
        this.invoice = invoice;
        this.isLoading = false;
      },
      error: () => {
        this.hasError = true;
        this.isLoading = false;
      }
    });
  }

  changeMonth(delta: 1 | -1): void {
    if (!this.invoice || this.isLoading) return;
    const target = new Date(this.invoice.invoiceYear, this.invoice.invoiceMonth - 1 + delta, 1);
    this.loadInvoice(target.getMonth() + 1, target.getFullYear());
  }

  invoiceDate(invoice: ImportedCardInvoiceResponse): Date {
    return new Date(invoice.invoiceYear, invoice.invoiceMonth - 1, 1);
  }

  statusLabel(invoice: ImportedCardInvoiceResponse): string {
    return STATUS_LABELS[invoice.status];
  }

  installmentLabel(item: ImportedCardInvoiceItemResponse): string {
    return item.installmentNumber ? `${item.installmentNumber}/${item.installmentsCount}` : 'À vista';
  }

  /** O total do banco pode incluir juros, saldo anterior ou compras fora do periodo importado. */
  differsFromBank(invoice: ImportedCardInvoiceResponse): boolean {
    return invoice.totalFromBank && Math.abs(invoice.totalValue - invoice.itemsTotal) > CENT;
  }
}
