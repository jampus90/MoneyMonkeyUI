// FE-2: comprometimento futuro dos cartoes (CreditCardCommitmentResponse) em barras
// empilhadas horizontais. Cor do cartao pela posicao em `cards`, ciclo fixo do D4; cartao
// ausente de `cards` usa a ultima cor. A divisao por cartao tambem aparece em texto.
// So renderiza o caso com dados; vazio/loading/erro ficam no ReportsComponent.
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';

import {
  CardCommitmentTotalResponse,
  CommitmentMonthResponse,
  CreditCardCommitmentResponse
} from '../../../core/models/report.model';
import { shortMonthLabel } from '../../../core/utils/month';

const CARD_COLOR_CYCLE = ['primary', 'accent', 'income', 'muted', 'primary-dark'] as const;
const FALLBACK_COLOR = CARD_COLOR_CYCLE[CARD_COLOR_CYCLE.length - 1];

interface LegendItem {
  card: CardCommitmentTotalResponse;
  colorClass: string;
}

interface MonthRow {
  key: string;
  label: string;
  month: CommitmentMonthResponse;
  widthPercent: number;
  segments: Array<{ creditCardId: number; name: string; value: number; widthPercent: number; colorClass: string }>;
}

@Component({
  selector: 'app-card-commitment',
  standalone: true,
  imports: [CurrencyPipe],
  templateUrl: './card-commitment.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './card-commitment.component.scss'
})
export class CardCommitmentComponent {
  readonly commitment = input.required<CreditCardCommitmentResponse>();

  protected readonly fromLabel = computed(() =>
    shortMonthLabel({ year: this.commitment().fromYear, month: this.commitment().fromMonth })
  );

  private readonly colorByCardId = computed(
    () =>
      new Map(
        this.commitment().cards.map((card, index) => [card.creditCardId, colorClass(CARD_COLOR_CYCLE[index % CARD_COLOR_CYCLE.length])])
      )
  );

  protected readonly legend = computed<LegendItem[]>(() =>
    this.commitment().cards.map((card) => ({ card, colorClass: this.colorByCardId().get(card.creditCardId)! }))
  );

  protected readonly rows = computed<MonthRow[]>(() => {
    const months = this.commitment().months;
    const maxTotal = Math.max(0, ...months.map((month) => month.totalValue));

    return months.map((month) => ({
      key: `${month.year}-${month.month}`,
      label: shortMonthLabel(month),
      month,
      widthPercent: percent(month.totalValue, maxTotal),
      segments: month.cards.map((card) => ({
        ...card,
        widthPercent: percent(card.value, month.totalValue),
        colorClass: this.colorByCardId().get(card.creditCardId) ?? colorClass(FALLBACK_COLOR)
      }))
    }));
  });
}

function colorClass(name: string): string {
  return `commitment__color--${name}`;
}

function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 10000) / 100 : 0;
}
