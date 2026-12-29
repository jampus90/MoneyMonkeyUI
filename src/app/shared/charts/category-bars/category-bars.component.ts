// FE-2: barras horizontais por categoria (D4/D5), compartilhado com FE-4. Sem HTTP e sem
// estados de loading/erro/vazio (quem usa decide). Largura relativa a maior categoria; o
// texto mostra o % do total vindo da API (sem normalizar).
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';

import { CategorySpendingResponse } from '../../../core/models/report.model';
import { TransactionType } from '../../../core/models/enums.model';

interface CategoryBar {
  category: CategorySpendingResponse;
  widthPercent: number;
  colorClass: string;
}

@Component({
  selector: 'app-category-bars',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe],
  templateUrl: './category-bars.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './category-bars.component.scss'
})
export class CategoryBarsComponent {
  readonly categories = input.required<CategorySpendingResponse[]>();
  readonly type = input.required<TransactionType>();
  readonly limit = input<number>();

  protected readonly bars = computed<CategoryBar[]>(() => {
    const all = this.categories();
    const limit = this.limit();
    const visible = limit != null ? all.slice(0, limit) : all;
    const maxValue = Math.max(0, ...visible.map((category) => category.value));
    const typeClass =
      this.type() === TransactionType.Entrada ? 'category-bars__fill--income' : 'category-bars__fill--expense';

    return visible.map((category) => ({
      category,
      widthPercent: maxValue > 0 ? Math.round((category.value / maxValue) * 10000) / 100 : 0,
      colorClass: category.categoryId == null ? 'category-bars__fill--uncategorized' : typeClass
    }));
  });
}
