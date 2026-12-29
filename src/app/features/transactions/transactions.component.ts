// Dashboard de transacoes: listagem (GET /api/transaction) e criacao (POST /api/transaction),
// conforme docs/specs/mvp-2-dashboard-transacoes.md. Autenticacao ja e tratada pelo
// auth.interceptor.ts entregue no MVP-1.
// FE-4 (docs/specs/fe-4-transacoes-painel-insights.md): filtros de API (mes, tipo, categoria,
// origem, conta) + busca no cliente, lista agrupada por dia, badges de origem/transferencia
// interna, totais sem transferencias internas (D3) e recarga apos criar (D4).

import { Component, OnInit, inject, ChangeDetectionStrategy, DestroyRef, ElementRef, ViewChild, LOCALE_ID } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { CurrencyPipe, formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, catchError, map, of, switchMap } from 'rxjs';

import { TransactionService } from '../../core/services/transaction.service';
import { CategoryService } from '../../core/services/category.service';
import { BankAccountService } from '../../core/services/bank-account.service';
import { TransactionFilter, TransactionRequest, TransactionResponse } from '../../core/models/transaction.model';
import { CategoryResponse } from '../../core/models/category.model';
import { BankAccountResponse } from '../../core/models/bank-account.model';
import { PaymentMethod, TransactionSource, TransactionType } from '../../core/models/enums.model';
import { YearMonth, currentYearMonth, firstDayOfMonth, lastDayOfMonth, monthLabel } from '../../core/utils/month';
import { MonthPickerComponent } from '../../shared/month-picker/month-picker.component';
import { formatSignedBrl } from '../reports/report-currency';

const LOAD_ERROR_MESSAGE = 'Não foi possível carregar as transações. Tente novamente.';
const CREATE_BAD_REQUEST_MESSAGE = 'Não foi possível salvar a transação. Verifique os dados informados.';
const CREATE_CONNECTION_ERROR_MESSAGE = 'Erro de conexão. Tente novamente.';
// Fallback estavel para categoryId presente mas nao encontrado no mapa (categoria excluida/
// inconsistencia, criterio 9) e tambem para o caso de falha ao carregar GET /api/category
// (criterio 10) - mesmo texto em ambos os casos, conforme permitido pela spec (UX-2).
const CATEGORY_NOT_FOUND_LABEL = 'Categoria não encontrada';

// UX-9: query param usado pelo CTA "+ Nova transação" da NavBar para abrir o formulario.
const NEW_TRANSACTION_QUERY_PARAM = 'nova';

const NO_DATE_LABEL = 'Sem data';
const DAY_TITLE_FORMAT = "EEEE, d 'de' MMMM";

const TRANSACTION_TYPES: TransactionType[] = [TransactionType.Entrada, TransactionType.Saida];
const PAYMENT_METHODS: PaymentMethod[] = [
  PaymentMethod.Pix,
  PaymentMethod.Dinheiro,
  PaymentMethod.CartaoCredito,
  PaymentMethod.CartaoDebito,
  PaymentMethod.Boleto,
  PaymentMethod.Transferencia,
  PaymentMethod.Outro
];

const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  [TransactionType.Entrada]: 'Entrada',
  [TransactionType.Saida]: 'Saída'
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.Pix]: 'Pix',
  [PaymentMethod.Dinheiro]: 'Dinheiro',
  [PaymentMethod.CartaoCredito]: 'Cartão de crédito',
  [PaymentMethod.CartaoDebito]: 'Cartão de débito',
  [PaymentMethod.Boleto]: 'Boleto',
  [PaymentMethod.Transferencia]: 'Transferência',
  [PaymentMethod.Outro]: 'Outro'
};

const SOURCE_OPTIONS: { value: TransactionSource; label: string }[] = [
  { value: TransactionSource.Manual, label: 'Manual' },
  { value: TransactionSource.OpenFinance, label: 'Banco' }
];

/** Grupo de um dia na lista (criterios 14-15). `date` null = "Sem data". */
export interface TransactionDayGroup {
  date: string | null;
  title: string;
  total: string;
  transactions: TransactionResponse[];
}

type ListResult = { ok: true; transactions: TransactionResponse[] } | { ok: false };

/** Minusculas e sem acentos, para a busca por nome (criterio 11). */
function normalizeForSearch(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Entradas - Saidas, sem transferencias internas (D3). Tipos fora de 0/1 nao entram. */
function sumByType(transactions: TransactionResponse[], type: TransactionType): number {
  return transactions
    .filter((transaction) => transaction.type === type && !transaction.isInternalTransfer)
    .reduce((total, transaction) => total + transaction.value, 0);
}

function positiveNumberValidator(control: AbstractControl): ValidationErrors | null {
  const raw = control.value;
  if (raw === null || raw === '') {
    return null; // campo vazio: tratado pelo Validators.required
  }
  const num = Number(raw);
  if (isNaN(num)) {
    return { notANumber: true };
  }
  if (num <= 0) {
    return { notPositive: true };
  }
  return null;
}

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe, MonthPickerComponent],
  templateUrl: './transactions.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './transactions.component.scss'
})
export class TransactionsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly transactionService = inject(TransactionService);
  private readonly categoryService = inject(CategoryService);
  private readonly bankAccountService = inject(BankAccountService);
  private readonly locale = inject(LOCALE_ID);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly TransactionType = TransactionType;
  readonly transactionTypes = TRANSACTION_TYPES;
  readonly paymentMethods = PAYMENT_METHODS;
  readonly transactionTypeLabels = TRANSACTION_TYPE_LABELS;
  readonly paymentMethodLabels = PAYMENT_METHOD_LABELS;
  readonly sourceOptions = SOURCE_OPTIONS;

  transactions: TransactionResponse[] = [];
  isLoadingList = true;
  listError: string | null = null;

  createError: string | null = null;

  // FE-4 (D1): mes local atual; o seletor nao tem `max` (ha transacoes com data futura).
  selectedMonth: YearMonth = currentYearMonth();

  // FE-4 criterio 10: contas de GET /api/accounts (falha silenciosa -> lista vazia, sem filtro).
  accounts: BankAccountResponse[] = [];
  private accountsById = new Map<number, BankAccountResponse>();

  // FE-4 (D10): cada recarga passa pelo switchMap, que cancela a requisicao anterior pendente.
  private readonly listReload$ = new Subject<TransactionFilter>();

  // UX-9: formulario de criacao sob demanda (fechado por padrao).
  isFormOpen = false;

  // UX-10: destino do foco ao fechar o painel (Cancelar ou sucesso). O botao fica sempre
  // no DOM, entao a referencia e estatica.
  @ViewChild('newTransactionButton', { static: true })
  private newTransactionButton!: ElementRef<HTMLButtonElement>;

  private transactionNameInputRef?: ElementRef<HTMLInputElement>;

  // FE-5 (D5): destino do foco depois de "Limpar filtros" (o botao some).
  @ViewChild('filterSearchInput')
  private filterSearchInput?: ElementRef<HTMLInputElement>;

  // Foca o nome sempre que o input passa a existir, ou seja, quando o formulario abre
  // (pelo botao do cabecalho ou via query param `nova=1`).
  @ViewChild('transactionNameInput')
  set transactionNameInput(input: ElementRef<HTMLInputElement> | undefined) {
    this.transactionNameInputRef = input;
    input?.nativeElement.focus();
  }

  // Mapeamento categoryId -> name (criterio 7), montado uma unica vez a partir de
  // GET /api/category. Permanece vazio se a chamada falhar (criterio 10), o que faz
  // toda transacao com categoryId presente cair no fallback de "nao encontrada".
  private categoryNamesById = new Map<number, string>();

  // Lista de categorias usada para popular o <select> de categoria do formulario de
  // criacao (MVP-6). Montada a partir da mesma chamada de loadCategories() (UX-2) -
  // nenhuma segunda chamada a GET /api/category e feita (criterio 2). Permanece vazia
  // se a lista vier vazia ou a chamada falhar (criterios 3 e 4), sem quebrar o formulario.
  categories: CategoryResponse[] = [];

  readonly form = this.fb.group({
    transactionName: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(100)]),
    value: this.fb.nonNullable.control('', [Validators.required, positiveNumberValidator]),
    type: this.fb.control<TransactionType | null>(null, Validators.required),
    paymentMethod: this.fb.control<PaymentMethod | null>(null),
    categoryId: this.fb.control<number | null>(null),
    transactionDate: this.fb.nonNullable.control(''),
    isInternalTransfer: this.fb.nonNullable.control(false)
  });

  // FE-4 (D2): busca so no cliente; os demais vao como query params.
  readonly filterForm = this.fb.group({
    search: this.fb.nonNullable.control(''),
    type: this.fb.control<TransactionType | null>(null),
    categoryId: this.fb.control<number | null>(null),
    source: this.fb.control<TransactionSource | null>(null),
    bankAccountId: this.fb.control<number | null>(null)
  });

  constructor() {
    this.listReload$
      .pipe(
        switchMap((filter) =>
          this.transactionService.getAll(filter).pipe(
            map((response): ListResult => ({ ok: true, transactions: response.transactionResponses })),
            catchError(() => of<ListResult>({ ok: false }))
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe((result) => {
        this.isLoadingList = false;
        if (result.ok) {
          this.transactions = result.transactions;
        } else {
          this.transactions = [];
          this.listError = LOAD_ERROR_MESSAGE;
        }
      });

    this.bindFilterChanges();
  }

  ngOnInit(): void {
    this.loadTransactions();
    this.loadCategories();
    this.loadAccounts();

    // Reage a mudancas do query param (nao so ao snapshot), para que o CTA da NavBar
    // abra o formulario mesmo com o usuario ja em /transactions (UX-9, criterio 14).
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (params.get(NEW_TRANSACTION_QUERY_PARAM) === '1') {
        this.openForm();
      }
    });
  }

  // FE-4 (D3): totais sobre as transacoes visiveis (filtros + busca), sem transferencias
  // internas. Tipos fora de Entrada/Saida nao entram em nenhum total (UX-9).
  get totalIncome(): number {
    return sumByType(this.visibleTransactions, TransactionType.Entrada);
  }

  get totalExpense(): number {
    return sumByType(this.visibleTransactions, TransactionType.Saida);
  }

  get totalResultLabel(): string {
    return formatSignedBrl(this.totalIncome - this.totalExpense, this.locale);
  }

  get visibleCountLabel(): string {
    const count = this.visibleTransactions.length;
    return `${count} ${count === 1 ? 'transação' : 'transações'}`;
  }

  get selectedMonthLabel(): string {
    return monthLabel(this.selectedMonth);
  }

  // Criterio 11: busca no cliente sobre o que veio da API.
  get visibleTransactions(): TransactionResponse[] {
    const term = normalizeForSearch(this.filterForm.controls.search.value);
    if (!term) {
      return this.transactions;
    }
    return this.transactions.filter((transaction) =>
      normalizeForSearch(transaction.transactionName).includes(term)
    );
  }

  // Criterio 14: um grupo por dia (data desc), ordem da API dentro do dia, "Sem data" por ultimo.
  get dayGroups(): TransactionDayGroup[] {
    const byDate = new Map<string | null, TransactionResponse[]>();
    for (const transaction of this.visibleTransactions) {
      const key = transaction.transactionDate ? transaction.transactionDate.substring(0, 10) : null;
      const group = byDate.get(key);
      if (group) {
        group.push(transaction);
      } else {
        byDate.set(key, [transaction]);
      }
    }

    const dates = [...byDate.keys()].filter((key): key is string => key !== null).sort().reverse();
    const keys: (string | null)[] = byDate.has(null) ? [...dates, null] : dates;

    return keys.map((date) => {
      const transactions = byDate.get(date)!;
      return {
        date,
        title: date ? this.dayTitle(date) : NO_DATE_LABEL,
        total: formatSignedBrl(
          sumByType(transactions, TransactionType.Entrada) - sumByType(transactions, TransactionType.Saida),
          this.locale
        ),
        transactions
      };
    });
  }

  // Criterio 7: com Tipo escolhido, so categorias daquele tipo.
  get categoryFilterOptions(): CategoryResponse[] {
    const type = this.filterForm.controls.type.value;
    return type == null ? this.categories : this.categories.filter((category) => category.type === type);
  }

  // Criterio 12: algum de Tipo/Categoria/Origem/Conta/Busca diferente do padrao (o mes nao conta).
  get hasActiveFilters(): boolean {
    const raw = this.filterForm.getRawValue();
    return (
      raw.type != null ||
      raw.categoryId != null ||
      raw.source != null ||
      raw.bankAccountId != null ||
      raw.search.trim() !== ''
    );
  }

  get emptyMessage(): string {
    return this.hasActiveFilters
      ? 'Nenhuma transação encontrada com esses filtros.'
      : `Nenhuma transação em ${this.selectedMonthLabel}.`;
  }

  onMonthChange(month: YearMonth): void {
    this.selectedMonth = month;
    this.loadTransactions();
  }

  // Criterio 12: volta os 5 filtros ao padrao sem disparar varias requisicoes; mantem o mes.
  clearFilters(): void {
    this.filterForm.reset(
      { search: '', type: null, categoryId: null, source: null, bankAccountId: null },
      { emitEvent: false }
    );
    this.filterForm.controls.bankAccountId.enable({ emitEvent: false });
    this.loadTransactions();
    this.filterSearchInput?.nativeElement.focus();
  }

  accountOptionLabel(account: BankAccountResponse): string {
    return `${account.institutionName} · ${account.name}`;
  }

  // Criterio 17 (D5): badge so em importadas; null = sem badge.
  sourceBadge(transaction: TransactionResponse): { text: string; title: string | null } | null {
    if (transaction.source !== TransactionSource.OpenFinance) {
      return null;
    }
    const account = transaction.bankAccountId != null ? this.accountsById.get(transaction.bankAccountId) : undefined;
    if (!account) {
      return { text: 'Banco', title: null };
    }
    return { text: `Banco · ${account.name}`, title: this.accountOptionLabel(account) };
  }

  // Criterio 16: "{categoria} · {forma de pagamento}", partes ausentes omitidas; null = sem meta.
  transactionMeta(transaction: TransactionResponse): string | null {
    const parts = [
      this.categoryName(transaction),
      transaction.paymentMethod != null ? this.paymentMethodLabels[transaction.paymentMethod] : null
    ].filter((part): part is string => !!part);
    return parts.length > 0 ? parts.join(' · ') : null;
  }

  openForm(): void {
    this.isFormOpen = true;
  }

  // UX-10: com o painel ja aberto, o botao do cabecalho nao reseta; so foca o primeiro campo.
  onNewTransactionClick(): void {
    if (this.isFormOpen) {
      this.transactionNameInputRef?.nativeElement.focus();
      return;
    }
    this.openForm();
  }

  // Fecha e reseta o formulario (Cancelar ou sucesso) e remove `nova` da URL, para que um
  // novo clique no CTA da NavBar volte a disparar a abertura (UX-9, criterio 15).
  closeForm(): void {
    this.isFormOpen = false;
    this.createError = null;
    this.resetForm();
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [NEW_TRANSACTION_QUERY_PARAM]: null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
    // UX-10: devolve o foco ao botao do cabecalho, perto de onde o usuario estava.
    this.newTransactionButton.nativeElement.focus();
  }

  // FE-4: (re)carrega com o mes e os filtros atuais. A lista anterior continua na tela
  // (aria-busy) ate a resposta chegar (criterio 21).
  loadTransactions(): void {
    this.isLoadingList = true;
    this.listError = null;
    this.listReload$.next(this.buildFilter());
  }

  // Chamada auxiliar e silenciosa (sem estado de loading/erro dedicado, ver spec UX-2):
  // se falhar, categoryNamesById permanece vazio e a listagem de transacoes segue
  // renderizando normalmente, com fallback textual para categorias (criterio 10).
  loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (response) => {
        this.categoryNamesById = new Map(
          response.categoryResponses.map((category) => [category.categoryId, category.name])
        );
        this.categories = response.categoryResponses;
      },
      error: () => {
        // Falha silenciosa: nao ha estado de erro dedicado a categorias nesta tela (ver spec).
      }
    });
  }

  // FE-4 criterio 10: chamada auxiliar e silenciosa; sem contas, o filtro Conta nao aparece.
  loadAccounts(): void {
    this.bankAccountService.getAll().subscribe({
      next: (response) => {
        this.accounts = response.bankAccountResponses;
        this.accountsById = new Map(this.accounts.map((account) => [account.bankAccountId, account]));
      },
      error: () => {
        // Falha silenciosa (criterio 10).
      }
    });
  }

  // Rotulo da <option> do select de categoria (MVP-6). Inclui o type entre parenteses
  // para desambiguar categorias homonimas de types diferentes (ver "Casos de borda" da
  // spec) - usa apenas name/type, ja existentes em CategoryResponse.
  categoryOptionLabel(category: CategoryResponse): string {
    return `${category.name} (${this.transactionTypeLabels[category.type]})`;
  }

  transactionSign(transaction: TransactionResponse): string {
    return transaction.type === TransactionType.Entrada ? '+' : '−';
  }

  // Retorna o nome da categoria resolvido, um fallback estavel (categoria nao encontrada
  // ou mapa nao carregado) ou null quando a transacao nao tem categoryId (criterios 6, 8, 9, 10).
  categoryName(transaction: TransactionResponse): string | null {
    if (transaction.categoryId == null) {
      return null;
    }
    return this.categoryNamesById.get(transaction.categoryId) ?? CATEGORY_NOT_FOUND_LABEL;
  }

  onSubmit(): void {
    this.createError = null;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.buildRequest();

    this.transactionService.create(payload).subscribe({
      next: () => {
        // D4: a transacao nova pode nao pertencer ao filtro atual, entao a lista vem da API.
        this.closeForm();
        this.loadTransactions();
      },
      error: (err: HttpErrorResponse) => {
        this.createError = err.status === 400 ? CREATE_BAD_REQUEST_MESSAGE : CREATE_CONNECTION_ERROR_MESSAGE;
      }
    });
  }

  // Criterios 7, 9 e 10: regras entre filtros aplicadas antes da requisicao, para nunca
  // sair uma requisicao com combinacao invalida. Cada mudanca gera uma unica requisicao.
  private bindFilterChanges(): void {
    const controls = this.filterForm.controls;

    controls.type.valueChanges.pipe(takeUntilDestroyed()).subscribe((type) => {
      const categoryId = controls.categoryId.value;
      const category = this.categories.find((item) => item.categoryId === categoryId);
      if (type != null && category && category.type !== type) {
        controls.categoryId.setValue(null, { emitEvent: false });
      }
      this.loadTransactions();
    });

    controls.categoryId.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.loadTransactions());

    controls.source.valueChanges.pipe(takeUntilDestroyed()).subscribe((source) => {
      if (source === TransactionSource.Manual) {
        controls.bankAccountId.setValue(null, { emitEvent: false });
        controls.bankAccountId.disable({ emitEvent: false });
      } else {
        controls.bankAccountId.enable({ emitEvent: false });
      }
      this.loadTransactions();
    });

    controls.bankAccountId.valueChanges.pipe(takeUntilDestroyed()).subscribe((bankAccountId) => {
      if (bankAccountId != null && controls.source.value == null) {
        controls.source.setValue(TransactionSource.OpenFinance, { emitEvent: false });
      }
      this.loadTransactions();
    });
  }

  private buildFilter(): TransactionFilter {
    const raw = this.filterForm.getRawValue();
    const filter: TransactionFilter = {
      from: firstDayOfMonth(this.selectedMonth),
      to: lastDayOfMonth(this.selectedMonth)
    };
    if (raw.type != null) {
      filter.type = raw.type;
    }
    if (raw.categoryId != null) {
      filter.categoryId = raw.categoryId;
    }
    if (raw.source != null) {
      filter.source = raw.source;
    }
    if (raw.bankAccountId != null) {
      filter.bankAccountId = raw.bankAccountId;
    }
    return filter;
  }

  // Criterio 14: monta a data como LOCAL a partir de yyyy-MM-dd (nunca new Date('yyyy-MM-dd'), que e UTC).
  private dayTitle(date: string): string {
    const [year, month, day] = date.split('-').map(Number);
    return formatDate(new Date(year, month - 1, day), DAY_TITLE_FORMAT, this.locale);
  }

  private resetForm(): void {
    this.form.reset({
      transactionName: '',
      value: '',
      type: null,
      paymentMethod: null,
      categoryId: null,
      transactionDate: '',
      isInternalTransfer: false
    });
  }

  private buildRequest(): TransactionRequest {
    const raw = this.form.getRawValue();

    const request: TransactionRequest = {
      transactionName: raw.transactionName,
      value: Number(raw.value),
      type: raw.type as TransactionType
    };

    if (raw.paymentMethod !== null) {
      request.paymentMethod = raw.paymentMethod;
    }
    if (raw.categoryId !== null) {
      request.categoryId = raw.categoryId;
    }
    if (raw.transactionDate) {
      request.transactionDate = raw.transactionDate;
    }
    // Criterio 24: desmarcado -> a chave nao e enviada (default false na API).
    if (raw.isInternalTransfer) {
      request.isInternalTransfer = true;
    }

    return request;
  }
}
