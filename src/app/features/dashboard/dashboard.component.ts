// Painel (Dashboard): tela pos-login com saudacao e transacoes do mes, conforme
// docs/specs/mvp-7-painel-dashboard.md e o polish de docs/specs/ux-7-painel-polish.md.
// FE-4 (docs/specs/fe-4-transacoes-painel-insights.md): Painel por mes com dados da API
// (D6) - heroi "Resultado acumulado" e mini-cards de /api/report/monthly-summary, Saldo em
// contas (/api/accounts), Proximas faturas (/api/report/credit-card-commitment, D7), top
// categorias (/api/report/spending-by-category) e Transacoes do mes. Cada secao tem estado
// proprio; switchMap descarta respostas atrasadas (D10). Secoes que nao dependem do mes nao
// sao recarregadas ao trocar de mes (D9).
// FE-6 (docs/specs/fe-6-investimentos-patrimonio.md, secao I): card "Patrimonio total"
// (/api/report/net-worth), carregado uma vez junto com as demais secoes e nunca recarregado ao trocar
// o mes (D13).

import { Component, OnInit, inject, ChangeDetectionStrategy, LOCALE_ID } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, map, of, startWith, switchMap } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { TransactionService } from '../../core/services/transaction.service';
import { CategoryService } from '../../core/services/category.service';
import { ReportService } from '../../core/services/report.service';
import { BankAccountService } from '../../core/services/bank-account.service';
import { TransactionResponse } from '../../core/models/transaction.model';
import {
  CommitmentMonthResponse,
  CreditCardCommitmentResponse,
  MonthlySummaryResponse,
  NetWorthResponse,
  SpendingByCategoryResponse
} from '../../core/models/report.model';
import { BankAccountResponse, BankAccountResponseList } from '../../core/models/bank-account.model';
import { BankAccountType, TransactionType } from '../../core/models/enums.model';
import {
  YearMonth,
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
import { AllocationBarsComponent } from '../../shared/charts/allocation-bars/allocation-bars.component';
import { StaleNotice, nonBrlNotice, staleNotice } from '../../shared/investment-labels';
import { BrlPipe, SignedBrlPipe, formatBrl } from '../reports/report-currency';

type SectionState<T> = { status: 'loading' } | { status: 'error' } | { status: 'success'; data: T };

interface ChangeView {
  text: string;
  ariaLabel: string | null;
}

const LOADING = { status: 'loading' } as const;
const ERROR = { status: 'error' } as const;

const TRANSACTIONS_LOAD_ERROR_MESSAGE = 'Não foi possível carregar suas transações. Tente novamente.';
// Mesmo fallback estavel de UX-2/MVP-6 para categoryId presente mas nao encontrado no mapa
// (categoria excluida/inconsistente) e para falha ao carregar GET /api/category (criterio 22).
const CATEGORY_NOT_FOUND_LABEL = 'Categoria não encontrada';
// Tamanho fixo do widget de transacoes (criterio 9 do MVP-7) - constante de produto.
const RECENT_TRANSACTIONS_LIMIT = 5;
// FE-4 criterio 34: top 5 categorias.
const TOP_CATEGORIES_LIMIT = 5;
// FE-4 criterio 36: so os 3 primeiros meses de faturas.
const COMMITMENT_MONTHS_LIMIT = 3;
// FE-4: o Painel sempre inclui parcelas de cartao (o toggle fica so em Relatorios).
const INCLUDE_INSTALLMENTS = true;
// FE-6 criterio 57: no card do Painel, so as 3 maiores fatias da alocacao.
const NET_WORTH_ALLOCATION_LIMIT = 3;


@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    MonthPickerComponent,
    CategoryBarsComponent,
    AllocationBarsComponent,
    BrlPipe,
    SignedBrlPipe
  ],
  templateUrl: './dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly transactionService = inject(TransactionService);
  private readonly categoryService = inject(CategoryService);
  private readonly reportService = inject(ReportService);
  private readonly bankAccountService = inject(BankAccountService);
  private readonly locale = inject(LOCALE_ID);

  readonly TransactionType = TransactionType;
  readonly topCategoriesLimit = TOP_CATEGORIES_LIMIT;
  readonly netWorthAllocationLimit = NET_WORTH_ALLOCATION_LIMIT;

  // FE-4 criterio 27: mes local; o seletor nao avanca alem do mes atual.
  readonly maxMonth: YearMonth = currentYearMonth();
  selectedMonth: YearMonth = this.maxMonth;

  summary: SectionState<MonthlySummaryResponse> = LOADING;
  categories: SectionState<SpendingByCategoryResponse> = LOADING;
  accounts: SectionState<BankAccountResponseList> = LOADING;
  commitment: SectionState<CreditCardCommitmentResponse> = LOADING;
  netWorth: SectionState<NetWorthResponse> = LOADING;
  netWorthStale: StaleNotice | null = null;
  netWorthNonBrl: string | null = null;

  // Transacoes do mes selecionado (criterio 38).
  transactions: TransactionResponse[] = [];
  isLoadingTransactions = true;
  transactionsError: string | null = null;

  // Mapa categoryId -> name (mesmo padrao de categoryName() em TransactionsComponent/UX-2).
  // Falha ao carregar GET /api/category e silenciosa (criterio 22 do MVP-7).
  private categoryNamesById = new Map<number, string>();

  private readonly summaryReload$ = new Subject<void>();
  private readonly categoriesReload$ = new Subject<void>();
  private readonly accountsReload$ = new Subject<void>();
  private readonly commitmentReload$ = new Subject<void>();
  private readonly netWorthReload$ = new Subject<void>();
  private readonly transactionsReload$ = new Subject<void>();

  constructor() {
    this.bindSection(
      this.summaryReload$,
      () => this.reportService.getMonthlySummary(this.selectedMonth.month, this.selectedMonth.year, INCLUDE_INSTALLMENTS),
      (state) => (this.summary = state)
    );
    this.bindSection(
      this.categoriesReload$,
      () =>
        this.reportService.getSpendingByCategory(
          firstDayOfMonth(this.selectedMonth),
          lastDayOfMonth(this.selectedMonth),
          TransactionType.Saida,
          INCLUDE_INSTALLMENTS
        ),
      (state) => (this.categories = state)
    );
    this.bindSection(this.accountsReload$, () => this.bankAccountService.getAll(), (state) => (this.accounts = state));
    this.bindSection(
      this.commitmentReload$,
      () => this.reportService.getCreditCardCommitment(),
      (state) => (this.commitment = state)
    );
    this.bindSection(this.netWorthReload$, () => this.reportService.getNetWorth(), (state) => {
      this.netWorth = state;
      this.netWorthStale = state.status === 'success' ? staleNotice(state.data, new Date(), this.locale) : null;
      this.netWorthNonBrl = state.status === 'success' ? nonBrlNotice(state.data.excludedNonBrlCount) : null;
    });
    this.bindSection(
      this.transactionsReload$,
      () =>
        this.transactionService.getAll({
          from: firstDayOfMonth(this.selectedMonth),
          to: lastDayOfMonth(this.selectedMonth)
        }),
      (state) => {
        this.isLoadingTransactions = state.status === 'loading';
        this.transactionsError = state.status === 'error' ? TRANSACTIONS_LOAD_ERROR_MESSAGE : null;
        this.transactions = state.status === 'success' ? state.data.transactionResponses : [];
      }
    );
  }

  ngOnInit(): void {
    this.reloadMonthSections();
    this.accountsReload$.next();
    this.commitmentReload$.next();
    this.loadCategories();
    this.netWorthReload$.next();
  }

  // Saudacao (UX-7 criterios 2-3): nome via AuthService.getFirstName() com fallback
  // generico "Olá" quando null; exibida na mesma linha da data, separada por travessao.
  get greetingText(): string {
    const firstName = this.authService.getFirstName();
    return firstName ? `Olá, ${firstName}` : 'Olá';
  }

  get formattedDate(): string {
    return new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date());
  }

  get selectedMonthLabel(): string {
    return monthLabel(this.selectedMonth);
  }

  onMonthChange(month: YearMonth): void {
    this.selectedMonth = month;
    this.reloadMonthSections();
  }

  // Criterio 30: "Tentar novamente" refaz so o resumo.
  reloadSummary(): void {
    this.summaryReload$.next();
  }

  // --- Resumo (criterio 29) ---

  changeView(value: number | null | undefined, summary: MonthlySummaryResponse): ChangeView {
    const previous: YearMonth = { year: summary.previousMonth.year, month: summary.previousMonth.month };
    const formatted = formatChangePercent(value);
    if (formatted == null) {
      return { text: `sem comparação com ${shortMonthLabel(previous)}`, ariaLabel: null };
    }
    return { text: `${formatted} vs ${shortMonthLabel(previous)}`, ariaLabel: changePercentAriaLabel(value, previous) };
  }

  launchCountLabel(count: number): string {
    return `${count} ${count === 1 ? 'lançamento' : 'lançamentos'}`;
  }

  // --- Patrimonio total (FE-6, secao I) ---

  // Criterio 60: "Tentar novamente" refaz so o net-worth.
  reloadNetWorth(): void {
    this.netWorthReload$.next();
  }

  // --- Saldo em contas (criterio 31) ---

  nonCardAccounts(list: BankAccountResponseList): BankAccountResponse[] {
    return list.bankAccountResponses.filter((account) => account.type !== BankAccountType.CartaoCredito);
  }

  // --- Onde voce mais gastou (criterio 34) ---

  otherCategoriesLabel(response: SpendingByCategoryResponse): string | null {
    const others = response.categories.length - TOP_CATEGORIES_LIMIT;
    if (others <= 0) {
      return null;
    }
    return others === 1 ? '+ 1 outra categoria' : `+ ${others} outras categorias`;
  }

  // --- Proximas faturas (criterio 36) ---

  visibleCommitmentMonths(response: CreditCardCommitmentResponse): CommitmentMonthResponse[] {
    return response.months.slice(0, COMMITMENT_MONTHS_LIMIT);
  }

  commitmentMonthLabel(month: CommitmentMonthResponse): string {
    return shortMonthLabel({ year: month.year, month: month.month });
  }

  commitmentCardsLabel(month: CommitmentMonthResponse): string {
    return month.cards.map((card) => `${card.name} ${formatBrl(card.value, this.locale)}`).join(' · ');
  }

  // --- Transacoes do mes (criterio 38, regras do UX-7/MVP-7) ---

  // As 5 mais recentes por transactionDate decrescente, excluindo transacoes sem data
  // (criterio 19 do MVP-7) - ordenacao sempre client-side.
  get recentTransactions(): TransactionResponse[] {
    return this.transactions
      .filter((transaction) => transaction.transactionDate != null)
      .slice()
      .sort((a, b) => new Date(b.transactionDate!).getTime() - new Date(a.transactionDate!).getTime())
      .slice(0, RECENT_TRANSACTIONS_LIMIT);
  }

  categoryName(transaction: TransactionResponse): string | null {
    if (transaction.categoryId == null) {
      return null;
    }
    return this.categoryNamesById.get(transaction.categoryId) ?? CATEGORY_NOT_FOUND_LABEL;
  }

  transactionSign(transaction: TransactionResponse): string {
    return transaction.type === TransactionType.Entrada ? '+' : '\u2212';
  }

  private reloadMonthSections(): void {
    this.summaryReload$.next();
    this.categoriesReload$.next();
    this.transactionsReload$.next();
  }

  private loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (response) => {
        this.categoryNamesById = new Map(
          response.categoryResponses.map((category) => [category.categoryId, category.name])
        );
      },
      error: () => {
        // Falha silenciosa (mesmo padrao de UX-2/MVP-6): o fallback de categoria cobre o caso.
      }
    });
  }

  // Cada gatilho dispara uma nova requisicao com os params do momento; switchMap cancela a
  // anterior ainda pendente (D10). Mesmo padrao do ReportsComponent (FE-2).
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
