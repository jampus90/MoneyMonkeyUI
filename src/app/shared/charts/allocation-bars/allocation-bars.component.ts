// FE-6 (D2): barras de alocacao por tipo de investimento. Mesmo visual de category-bars, mas a
// largura e a proporcao do total (`percentage`, limitada a 100%) e ha uma cor so. Sem HTTP e sem
// estados de loading/erro/vazio (quem usa decide). Ordem e percentuais como vem da API.
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';

import { InvestmentAllocationResponse } from '../../../core/models/report.model';
import { INVESTMENT_TYPE_LABELS } from '../../investment-labels';

interface AllocationBar {
  item: InvestmentAllocationResponse;
  label: string;
  widthPercent: number;
}

@Component({
  selector: 'app-allocation-bars',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe],
  templateUrl: './allocation-bars.component.html',
  styleUrl: './allocation-bars.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AllocationBarsComponent {
  readonly allocation = input.required<InvestmentAllocationResponse[]>();
  readonly limit = input<number>();

  protected readonly bars = computed<AllocationBar[]>(() => {
    const limit = this.limit();
    const all = this.allocation();
    const visible = limit != null ? all.slice(0, limit) : all;
    return visible.map((item) => ({
      item,
      label: INVESTMENT_TYPE_LABELS[item.type],
      widthPercent: Math.min(Math.max(item.percentage, 0), 100)
    }));
  });

  /** "e mais 2 tipos" / "e mais 1 tipo" (criterio 26). */
  protected readonly moreLabel = computed<string | null>(() => {
    const hidden = this.allocation().length - this.bars().length;
    if (hidden <= 0) return null;
    return hidden === 1 ? 'e mais 1 tipo' : `e mais ${hidden} tipos`;
  });
}
