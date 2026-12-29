// Relatorios (FE-2, docs/specs/fe-2-relatorios.md): resumo do mes, gastos por categoria,
// fluxo de caixa e proximas faturas dos cartoes. Cada secao tem estado proprio
// (carregando/erro/sucesso) e um gatilho proprio; switchMap descarta respostas atrasadas (D7).
// O frontend nao recalcula nada: so exibe o que /api/report/* devolve.

import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, map, of, startWith, switchMap } from 'rxjs';

import { ReportService } from '../../core/services/report.service';
import { TransactionType } from '../../core/models/enums.model';
import {
  CashFlowResponse,
  CreditCardCommitmentResponse,
  MonthlySummaryResponse,
  SpendingByCategoryResponse
} from '../../core/models/report.model';
import {
  YearMonth,
  addMonths,
  changePercentAriaLabel,
  currentYearMonth,
  firstDayOfMonth,
  formatChangePercent,
  lastDayOfMonth,
  monthLabel,
  shortMonthLabel
} from '../../core/utils/month';
import { MonthPickerComponent } from '../../shared/month-picker/month-picker.component';
import { CategoryBarsComponent } from '../../shared/charts/category-bars/category-bars.component';
import { CashFlowChartComponent } from './cash-flow-chart/cash-flow-chart.component';
import { CardCommitmentComponent } from './card-commitment/card-commitment.component';
import { BrlPipe, SignedBrlPipe } from './report-currency';

export type SectionState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; data: T };

type CashFlowPeriod = 6 | 12;

interface ChangeView {
  text: string;
  ariaLabel: string | null;
}

const LOADING = { status: 'loading' } as const;
const ERROR = { status: 'error' } as const;

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CurrencyPipe,
    RouterLink,
    MonthPickerComponent,
    CategoryBarsComponent,
    CashFlowChartComponent,
    CardCommitmentComponent,
    BrlPipe,
    SignedBrlPipe
  ],
  templateUrl: './reports.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './reports.component.scss'
})
export class ReportsComponent implements OnInit {
  private readonly reportService = inject(ReportService);

  readonly TransactionType = TransactionType;

  // D1/D3: mes local do navegador; o seletor nao avanca alem do mes atual.
  readonly maxMonth: YearMonth = currentYearMonth();
  selectedMonth: YearMonth = this.maxMonth;
  includeInstallments = true;
  categoryType: TransactionType = TransactionType.Saida;
  cashFlowPeriod: CashFlowPeriod = 6;

  summary: SectionState<MonthlySummaryResponse> = LOADING;
  categories: SectionState<SpendingByCategoryResponse> = LOADING;
  cashFlow: SectionState<CashFlowResponse> = LOADING;
  commitment: SectionState<CreditCardCommitmentResponse> = LOADING;

  private readonly summaryReload$ = new Subject<void>();
  private readonly categoriesReload$ = new Subject<void>();
  private readonly cashFlowReload$ = new Subject<void>();
  private readonly commitmentReload$ = new Subject<void>();

  constructor() {
    this.bindSection(
      this.summaryReload$,
      () =>
        this.reportService.getMonthlySummary(
          this.selectedMonth.month,
          this.selectedMonth.year,
          this.includeInstallments
        ),
      (state) => (this.summary = state)
    );
    this.bindSection(
      this.categoriesReload$,
      () =>
        this.reportService.getSpendingByCategory(
          firstDayOfMonth(this.selectedMonth),
          lastDayOfMonth(this.selectedMonth),
          this.categoryType,
          this.includeInstallments
        ),
      (state) => (this.categories = state)
    );
    this.bindSection(
      this.cashFlowReload$,
      () =>
        this.reportService.getCashFlow(
          firstDayOfMonth(addMonths(this.selectedMonth, -(this.cashFlowPeriod - 1))),
          lastDayOfMonth(this.selectedMonth),
          this.includeInstallments
        ),
      (state) => (this.cashFlow = state)
    );
    this.bindSection(
      this.commitmentReload$,
      () => this.reportService.getCreditCardCommitment(),
      (state) => (this.commitment = state)
    );
  }

  ngOnInit(): void {
    this.reloadMonthSections();
    this.reloadCommitment();
  }

  get selectedMonthLabel(): string {
    return monthLabel(this.selectedMonth);
  }

  get categoryTypeLabel(): string {
    return this.categoryType === TransactionType.Entrada ? 'Entradas' : 'Saídas';
  }

  get categoryEmptyMessage(): string {
    const noun = this.categoryType === TransactionType.Entrada ? 'entrada' : 'saída';
    return `Nenhuma ${noun} registrada em ${this.selectedMonthLabel}.`;
  }

  // --- Resumo do mes ---

  previousMonthLabel(summary: MonthlySummaryResponse): string {
    return shortMonthLabel({ year: summary.previousMonth.year, month: summary.previousMonth.month });
  }

  changeView(value: number | null | undefined, summary: MonthlySummaryResponse): ChangeView {
    const previous = this.previousMonthLabel(summary);
    const formatted = formatChangePercent(value);
    if (formatted == null) {
      return { text: `sem comparação com ${previous}`, ariaLabel: null };
    }
    return {
      text: `${formatted} vs ${previous}`,
      ariaLabel: changePercentAriaLabel(value, summary.previousMonth)
    };
  }

  summaryMonthLabel(summary: MonthlySummaryResponse): string {
    return monthLabel({ year: summary.year, month: summary.month });
  }

  isSummaryEmpty(summary: MonthlySummaryResponse): boolean {
    return summary.totalIncome === 0 && summary.totalExpense === 0 && summary.transactionCount === 0;
  }

  transactionCountLabel(count: number): string {
    return `${count} ${count === 1 ? 'lançamento' : 'lançamentos'} no mês`;
  }

  // --- Controles ---

  onMonthChange(month: YearMonth): void {
    this.selectedMonth = month;
    this.reloadMonthSections();
  }

  onInstallmentsChange(checked: boolean): void {
    this.includeInstallments = checked;
    this.reloadMonthSections();
  }

  onCategoryTypeChange(type: TransactionType): void {
    this.categoryType = type;
    this.reloadCategories();
  }

  onCashFlowPeriodChange(period: CashFlowPeriod): void {
    this.cashFlowPeriod = period;
    this.reloadCashFlow();
  }

  reloadSummary(): void {
    this.summaryReload$.next();
  }

  reloadCategories(): void {
    this.categoriesReload$.next();
  }

  reloadCashFlow(): void {
    this.cashFlowReload$.next();
  }

  reloadCommitment(): void {
    this.commitmentReload$.next();
  }

  private reloadMonthSections(): void {
    this.reloadSummary();
    this.reloadCategories();
    this.reloadCashFlow();
  }

  // Cada gatilho dispara uma nova requisicao com os params do momento; switchMap cancela a
  // anterior ainda pendente, entao so a ultima resposta de cada secao e exibida (D7).
  private bindSection<T>(
    trigger$: Subject<void>,
    request: () => Observable<T>,
    assign: (state: SectionState<T>) => void
  ): void {
    trigger$
      .pipe(
        switchMap(() =>
          request().pipe(
            map((data): SectionState<T> => ({ status: 'success', data })),
            catchError(() => of<SectionState<T>>(ERROR)),
            startWith<SectionState<T>>(LOADING)
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe(assign);
  }
}
