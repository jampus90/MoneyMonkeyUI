// FE-3, secao D: saldos de GET /api/accounts (D6: os valores so aparecem aqui). Apresentacional: os dados
// e a recarga ficam no AccountsComponent (D8).

import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { DatePipe } from '@angular/common';

import { BankAccountResponse, BankAccountResponseList } from '../../../core/models/bank-account.model';
import { BankAccountType } from '../../../core/models/enums.model';
import { BrlPipe } from '../../reports/report-currency';
import { BANK_ACCOUNT_TYPE_LABELS } from '../accounts-labels';

@Component({
  selector: 'app-account-balances',
  standalone: true,
  imports: [DatePipe, BrlPipe],
  templateUrl: './account-balances.component.html',
  styleUrl: './account-balances.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AccountBalancesComponent {
  /** null = carregando. */
  @Input() accounts: BankAccountResponseList | null = null;
  @Input() hasError = false;
  @Input() providerEnabled = false;
  @Output() readonly retry = new EventEmitter<void>();

  readonly BankAccountType = BankAccountType;
  readonly accountTypeLabels = BANK_ACCOUNT_TYPE_LABELS;

  get hasCreditCard(): boolean {
    return !!this.accounts?.bankAccountResponses.some((a) => a.type === BankAccountType.CartaoCredito);
  }

  /** Cartao e divida ("em aberto"), nunca destacado como negativo (criterio 19). */
  isNegative(account: BankAccountResponse): boolean {
    return account.type !== BankAccountType.CartaoCredito && account.balance < 0;
  }
}
