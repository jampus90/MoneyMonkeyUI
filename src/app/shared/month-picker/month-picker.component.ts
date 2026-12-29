// FE-2: seletor de mes (‹ rotulo ›), compartilhado com FE-3/FE-4. Nao guarda estado
// proprio: so emite valueChange e quem usa atualiza `value`.
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { YearMonth, addMonths, compareYearMonth, monthLabel } from '../../core/utils/month';

@Component({
  selector: 'app-month-picker',
  standalone: true,
  templateUrl: './month-picker.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './month-picker.component.scss'
})
export class MonthPickerComponent {
  readonly value = input.required<YearMonth>();
  readonly max = input<YearMonth>();
  readonly valueChange = output<YearMonth>();

  protected readonly label = computed(() => monthLabel(this.value()));

  protected readonly isNextDisabled = computed(() => {
    const max = this.max();
    return max != null && compareYearMonth(this.value(), max) >= 0;
  });

  protected previous(): void {
    this.valueChange.emit(addMonths(this.value(), -1));
  }

  protected next(): void {
    if (!this.isNextDisabled()) {
      this.valueChange.emit(addMonths(this.value(), 1));
    }
  }
}
