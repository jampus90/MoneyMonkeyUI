// FE-2: grafico de barras agrupadas (entradas x saidas por mes) em SVG puro, com tabela
// alternativa. Sem estados de loading/erro (o ReportsComponent decide); trata so o vazio.
// Altura util de 160 unidades do viewBox; o maior valor do periodo ocupa a altura toda.
import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, inject, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';

import { CashFlowMonthResponse, CashFlowResponse } from '../../../core/models/report.model';
import { monthAbbreviation, shortMonthLabel } from '../../../core/utils/month';
import { BrlPipe, SignedBrlPipe, formatBrl, formatSignedBrl } from '../report-currency';

export const CASH_FLOW_PLOT_HEIGHT = 160;
const SLOT_WIDTH = 40;
const BAR_WIDTH = 12;
// 2px de respiro entre as barras do par (dataviz: espaco de superficie entre preenchimentos).
const BAR_GAP = 2;
const SLOT_PADDING = (SLOT_WIDTH - 2 * BAR_WIDTH - BAR_GAP) / 2;

interface CashFlowBarPair {
  month: CashFlowMonthResponse;
  key: string;
  abbreviation: string;
  shortLabel: string;
  incomeX: number;
  expenseX: number;
  incomeHeight: number;
  expenseHeight: number;
}

@Component({
  selector: 'app-cash-flow-chart',
  standalone: true,
  imports: [CurrencyPipe, BrlPipe, SignedBrlPipe],
  templateUrl: './cash-flow-chart.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './cash-flow-chart.component.scss'
})
export class CashFlowChartComponent {
  private readonly locale = inject(LOCALE_ID);

  readonly cashFlow = input.required<CashFlowResponse>();

  protected readonly plotHeight = CASH_FLOW_PLOT_HEIGHT;
  protected readonly barWidth = BAR_WIDTH;

  protected readonly periodLabel = computed(() => {
    const flow = this.cashFlow();
    const from = shortMonthLabel({ year: flow.fromYear, month: flow.fromMonth });
    const to = shortMonthLabel({ year: flow.toYear, month: flow.toMonth });
    return `${from} a ${to}`;
  });

  protected readonly isEmpty = computed(() =>
    this.cashFlow().months.every((month) => month.totalIncome === 0 && month.totalExpense === 0)
  );

  protected readonly viewBox = computed(
    () => `0 0 ${this.cashFlow().months.length * SLOT_WIDTH} ${CASH_FLOW_PLOT_HEIGHT}`
  );

  protected readonly ariaLabel = computed(() => {
    const flow = this.cashFlow();
    return (
      `Fluxo de caixa de ${this.periodLabel()}: ` +
      `entradas ${formatBrl(flow.totalIncome, this.locale)}, ` +
      `saídas ${formatBrl(flow.totalExpense, this.locale)}, ` +
      `resultado ${formatSignedBrl(flow.balance, this.locale)}.`
    );
  });

  protected readonly pairs = computed<CashFlowBarPair[]>(() => {
    const months = this.cashFlow().months;
    const maxValue = Math.max(0, ...months.flatMap((month) => [month.totalIncome, month.totalExpense]));
    const height = (value: number) => (maxValue > 0 ? (value / maxValue) * CASH_FLOW_PLOT_HEIGHT : 0);

    return months.map((month, index) => {
      const slotX = index * SLOT_WIDTH + SLOT_PADDING;
      return {
        month,
        key: `${month.year}-${String(month.month).padStart(2, '0')}`,
        abbreviation: monthAbbreviation(month),
        shortLabel: shortMonthLabel(month),
        incomeX: slotX,
        expenseX: slotX + BAR_WIDTH + BAR_GAP,
        incomeHeight: round2(height(month.totalIncome)),
        expenseHeight: round2(height(month.totalExpense))
      };
    });
  });
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
