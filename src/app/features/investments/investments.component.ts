// FE-6 (docs/specs/fe-6-investimentos-patrimonio.md): tela /accounts/investments (lazy). Contrato:
// docs/api-contract.md, secoes "Investments (novo em ARQ-2)" e GET /api/report/net-worth.
// A lista usa switchMap (D10 do FE-4): trocar filtros cancela a requisicao anterior (criterio 33).
// A alocacao vem sempre de net-worth e nao muda com os filtros (D3). Unica conta feita aqui: o lucro
// agregado (D4); rentabilidades nunca sao calculadas.

import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  LOCALE_ID,
  OnInit,
  ViewChild,
  inject
} from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, Subscription, catchError, map, of, startWith, switchMap } from 'rxjs';

import { InvestmentService } from '../../core/services/investment.service';
import { ReportService } from '../../core/services/report.service';
import { OpenFinanceService } from '../../core/services/open-finance.service';
import {
  InvestmentFilter,
  InvestmentResponse,
  InvestmentResponseList,
  InvestmentTransactionResponse
} from '../../core/models/investment.model';
import { NetWorthResponse } from '../../core/models/report.model';
import { BankConnectionResponse, OpenFinanceStatusResponse } from '../../core/models/open-finance.model';
import { InvestmentStatus, InvestmentType } from '../../core/models/enums.model';
import { AccountsTabsComponent } from '../../shared/accounts-tabs/accounts-tabs.component';
import { AllocationBarsComponent } from '../../shared/charts/allocation-bars/allocation-bars.component';
import {
  INVESTMENT_TRANSACTION_TYPE_LABELS,
  INVESTMENT_TYPES,
  INVESTMENT_TYPE_LABELS,
  MaturityInfo,
  ProfitView,
  StaleNotice,
  formatChange,
  formatIndexer,
  formatLocalDate,
  formatProfit,
  formatQuantity,
  formatReturns,
  hasQuoteBlock,
  maturityInfo,
  nonBrlNotice,
  quotaUnit,
  staleNotice
} from '../../shared/investment-labels';

type SectionState<T> = { status: 'loading' } | { status: 'error' } | { status: 'success'; data: T };
type TransactionsState = SectionState<InvestmentTransactionResponse[]>;

const LOADING = { status: 'loading' } as const;
const ERROR = { status: 'error' } as const;
const BRL = 'BRL';
const INVESTMENT_GONE_MESSAGE = 'Este investimento não está mais disponível.';

/** FE-7 (D1/D3): bloco de renda variavel; preco medio e cotacao seguem pelos pipes da moeda do item. */
interface QuoteView {
  quantity: string;
  change: ProfitView | null;
}

/** Linha da lista com os textos ja formatados (evita recalcular a cada deteccao de mudancas). */
interface InvestmentRow {
  investment: InvestmentResponse;
  meta: string;
  profit: ProfitView;
  returns: string;
  indexer: string | null;
  maturity: MaturityInfo | null;
  /** So para FII, Acao e ETF (hasQuoteBlock); null nos demais tipos. */
  quote: QuoteView | null;
  closed: boolean;
  foreign: boolean;
}

interface InvestmentGroup {
  type: InvestmentType;
  label: string;
  subtotal: number | null;
  rows: InvestmentRow[];
}

export type EmptyKind = 'filtered' | 'off' | 'noConnections' | 'noInvestments';

const isCountable = (i: InvestmentResponse) => i.status === InvestmentStatus.Ativo && i.currencyCode === BRL;
const round2 = (value: number) => Math.round(value * 100) / 100;

@Component({
  selector: 'app-investments',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    RouterLink,
    ReactiveFormsModule,
    AccountsTabsComponent,
    AllocationBarsComponent
  ],
  templateUrl: './investments.component.html',
  styleUrl: './investments.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class InvestmentsComponent implements OnInit {
  private readonly investmentService = inject(InvestmentService);
  private readonly reportService = inject(ReportService);
  private readonly openFinanceService = inject(OpenFinanceService);
  private readonly route = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly locale = inject(LOCALE_ID);

  readonly types = INVESTMENT_TYPES;
  readonly typeLabels = INVESTMENT_TYPE_LABELS;
  readonly transactionTypeLabels = INVESTMENT_TRANSACTION_TYPE_LABELS;
  readonly formatLocalDate = formatLocalDate;
  private readonly today = new Date();

  list: SectionState<InvestmentResponseList> = LOADING;
  groups: InvestmentGroup[] = [];
  aggregatedProfit: ProfitView | null = null;

  netWorth: SectionState<NetWorthResponse> = LOADING;
  stale: StaleNotice | null = null;
  nonBrl: string | null = null;

  // Falha silenciosa (criterio 19): null = indisponivel.
  status: OpenFinanceStatusResponse | null = null;
  connections: BankConnectionResponse[] | null = null;

  selectedType: InvestmentType | null = null;
  includeClosed = false;
  readonly connectionControl = new FormControl<number | null>(null);

  /** 404 nas movimentacoes (criterio 49): fica visivel ate a proxima recarga pedida pelo usuario. */
  goneMessage: string | null = null;

  readonly expanded = new Set<number>();
  readonly transactions = new Map<number, TransactionsState>();
  private readonly transactionSubscriptions = new Map<number, Subscription>();

  private readonly listReload$ = new Subject<void>();
  private readonly netWorthReload$ = new Subject<void>();

  @ViewChild('allTypesChip')
  private allTypesChip?: ElementRef<HTMLButtonElement>;

  constructor() {
    this.listReload$
      .pipe(
        switchMap(() =>
          this.investmentService.getAll(this.currentFilter()).pipe(
            map((data): SectionState<InvestmentResponseList> => ({ status: 'success', data })),
            catchError(() => of<SectionState<InvestmentResponseList>>(ERROR)),
            startWith<SectionState<InvestmentResponseList>>(LOADING)
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe((state) => this.setList(state));

    this.netWorthReload$
      .pipe(
        switchMap(() =>
          this.reportService.getNetWorth().pipe(
            map((data): SectionState<NetWorthResponse> => ({ status: 'success', data })),
            catchError(() => of<SectionState<NetWorthResponse>>(ERROR)),
            startWith<SectionState<NetWorthResponse>>(LOADING)
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe((state) => {
        this.netWorth = state;
        this.stale = state.status === 'success' ? staleNotice(state.data, new Date(), this.locale) : null;
        this.nonBrl = state.status === 'success' ? nonBrlNotice(state.data.excludedNonBrlCount) : null;
      });

    this.connectionControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.reloadList());
  }

  ngOnInit(): void {
    // D11: o unico query param lido e bankConnectionId (entrada vinda de Contas).
    const raw = this.route.snapshot.queryParamMap.get('bankConnectionId');
    if (raw != null && /^\d+$/.test(raw)) {
      this.connectionControl.setValue(Number(raw), { emitEvent: false });
    }

    this.listReload$.next();
    this.netWorthReload$.next();
    this.openFinanceService.getStatus().subscribe({
      next: (status) => (this.status = status),
      error: () => (this.status = null)
    });
    this.openFinanceService.getConnections().subscribe({
      next: (response) => this.onConnections(response.bankConnectionResponses),
      error: () => (this.connections = null)
    });
  }

  // --- Filtros ---

  get hasFilters(): boolean {
    return this.selectedType !== null || this.connectionControl.value !== null || this.includeClosed;
  }

  selectType(type: InvestmentType | null): void {
    if (this.selectedType === type) return;
    this.selectedType = type;
    this.reloadList();
  }

  onIncludeClosedChange(event: Event): void {
    this.includeClosed = (event.target as HTMLInputElement).checked;
    this.reloadList();
  }

  clearFilters(): void {
    this.selectedType = null;
    this.includeClosed = false;
    this.connectionControl.setValue(null, { emitEvent: false });
    this.reloadList();
    this.cdr.detectChanges();
    this.allTypesChip?.nativeElement.focus();
  }

  /** Recarregar a lista fecha os detalhes e descarta as movimentacoes (criterio 51). */
  reloadList(): void {
    this.goneMessage = null;
    this.expanded.clear();
    this.transactions.clear();
    this.transactionSubscriptions.forEach((subscription) => subscription.unsubscribe());
    this.transactionSubscriptions.clear();
    this.listReload$.next();
  }

  reloadNetWorth(): void {
    this.netWorthReload$.next();
  }

  get emptyKind(): EmptyKind {
    if (this.hasFilters) return 'filtered';
    if (this.status && !this.status.enabled) return 'off';
    if (this.status?.enabled && this.connections?.length === 0) return 'noConnections';
    return 'noInvestments';
  }

  countLabel(count: number): string {
    return count === 1 ? '1 investimento' : `${count} investimentos`;
  }

  // --- Detalhe (D7) ---

  toggleDetails(investment: InvestmentResponse): void {
    const id = investment.investmentId;
    if (this.expanded.has(id)) {
      this.expanded.delete(id);
      return;
    }
    this.expanded.add(id);
    if (!this.transactions.has(id)) this.loadTransactions(id);
  }

  loadTransactions(investmentId: number): void {
    this.transactionSubscriptions.get(investmentId)?.unsubscribe();
    this.transactions.set(investmentId, LOADING);
    const subscription = this.investmentService.getTransactions(investmentId).subscribe({
      next: (response) =>
        this.transactions.set(investmentId, { status: 'success', data: response.investmentTransactionResponses }),
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) {
          // Ex.: conexao removida em outra aba. A linha some na recarga; o aviso fica na secao Posicoes.
          this.reloadList();
          this.goneMessage = INVESTMENT_GONE_MESSAGE;
          return;
        }
        this.transactions.set(investmentId, ERROR);
      }
    });
    this.transactionSubscriptions.set(investmentId, subscription);
  }

  quantityLabel(quantity: number): string {
    return quotaUnit(quantity);
  }

  // --- Privados ---

  private currentFilter(): InvestmentFilter {
    const filter: InvestmentFilter = { includeClosed: this.includeClosed };
    if (this.selectedType !== null) filter.type = this.selectedType;
    const connectionId = this.connectionControl.value;
    if (connectionId !== null) filter.bankConnectionId = connectionId;
    return filter;
  }

  private onConnections(connections: BankConnectionResponse[]): void {
    this.connections = connections;
    const selected = this.connectionControl.value;
    // Criterio 32: id vindo da URL que nao existe mais volta para "Todas as instituicoes".
    if (selected !== null && !connections.some((c) => c.bankConnectionId === selected)) {
      this.connectionControl.setValue(null, { emitEvent: false });
      this.reloadList();
    }
  }

  private setList(state: SectionState<InvestmentResponseList>): void {
    this.list = state;
    const items = state.status === 'success' ? state.data.investmentResponses : [];
    this.groups = this.buildGroups(items);
    this.aggregatedProfit = state.status === 'success' ? this.buildAggregatedProfit(items) : null;
  }

  /** Criterio 35: grupos em ordem do enum; dentro do grupo, a ordem da API. */
  private buildGroups(items: InvestmentResponse[]): InvestmentGroup[] {
    return this.types
      .map((type) => {
        const ofType = items.filter((item) => item.type === type);
        const countable = ofType.filter(isCountable);
        return {
          type,
          label: this.typeLabels[type],
          subtotal: countable.length ? round2(countable.reduce((sum, i) => sum + i.balance, 0)) : null,
          rows: ofType.map((item) => this.buildRow(item))
        };
      })
      .filter((group) => group.rows.length > 0);
  }

  private buildRow(investment: InvestmentResponse): InvestmentRow {
    return {
      investment,
      meta: investment.subtype
        ? `${investment.subtype} · ${investment.institutionName}`
        : investment.institutionName,
      profit: formatProfit(investment.profitAmount, investment.profitPercentage, this.locale),
      returns: formatReturns(investment, this.locale),
      indexer: formatIndexer(investment, this.locale),
      maturity: maturityInfo(investment.maturityDate, investment.status, this.today),
      quote: hasQuoteBlock(investment.type)
        ? {
            quantity: formatQuantity(investment.type, investment.quantity, this.locale),
            // Sem cotacao nao ha variacao (criterio 15); o valor vem pronto da API (D3).
            change: investment.unitValue != null ? formatChange(investment.unitValueChangePercentage, this.locale) : null
          }
        : null,
      closed: investment.status === InvestmentStatus.Encerrado,
      foreign: investment.currencyCode !== BRL
    };
  }

  /** D4: so quando todos os ativos em BRL tem lucro e valor aplicado. */
  private buildAggregatedProfit(items: InvestmentResponse[]): ProfitView | null {
    const countable = items.filter(isCountable);
    if (!countable.length || countable.some((i) => i.profitAmount == null || i.amountInvested == null)) {
      return null;
    }
    const profit = round2(countable.reduce((sum, i) => sum + (i.profitAmount ?? 0), 0));
    const invested = countable.reduce((sum, i) => sum + (i.amountInvested ?? 0), 0);
    const percentage = invested > 0 ? round2((profit / invested) * 100) : null;
    return formatProfit(profit, percentage, this.locale);
  }
}
