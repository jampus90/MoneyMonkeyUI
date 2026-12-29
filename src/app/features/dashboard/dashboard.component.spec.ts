import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideRouter } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';

import { DashboardComponent } from './dashboard.component';
import { AuthService } from '../../core/services/auth.service';
import { TransactionService } from '../../core/services/transaction.service';
import { ReportService } from '../../core/services/report.service';
import { BankAccountService } from '../../core/services/bank-account.service';
import { CategoryService } from '../../core/services/category.service';
import { TransactionResponse } from '../../core/models/transaction.model';
import { MonthlySummaryResponse } from '../../core/models/report.model';
import { CategoryResponse } from '../../core/models/category.model';
import { TransactionSource, TransactionType } from '../../core/models/enums.model';

registerLocaleData(localePt);

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let component: DashboardComponent;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let transactionServiceSpy: jasmine.SpyObj<TransactionService>;
  let reportServiceSpy: jasmine.SpyObj<ReportService>;
  let bankAccountServiceSpy: jasmine.SpyObj<BankAccountService>;
  let categoryServiceSpy: jasmine.SpyObj<CategoryService>;

  const entradaTx = (overrides: Partial<TransactionResponse> = {}): TransactionResponse => ({
    transactionId: 1,
    transactionName: 'Salário',
    value: 500,
    type: TransactionType.Entrada,
    source: TransactionSource.Manual,
    isInternalTransfer: false,
    ...overrides
  });

  const saidaTx = (overrides: Partial<TransactionResponse> = {}): TransactionResponse => ({
    transactionId: 2,
    transactionName: 'Mercado',
    value: 120,
    type: TransactionType.Saida,
    source: TransactionSource.Manual,
    isInternalTransfer: false,
    ...overrides
  });

  function setupTransactions(list: TransactionResponse[]) {
    transactionServiceSpy.getAll.and.returnValue(of({ transactionResponses: list }));
  }

  function setupCategories(list: CategoryResponse[]) {
    categoryServiceSpy.getAll.and.returnValue(of({ categoryResponses: list }));
  }

  beforeEach(async () => {
    authServiceSpy = jasmine.createSpyObj('AuthService', ['getFirstName']);
    authServiceSpy.getFirstName.and.returnValue(null);

    transactionServiceSpy = jasmine.createSpyObj('TransactionService', ['getAll']);
    transactionServiceSpy.getAll.and.returnValue(of({ transactionResponses: [] }));

    // FE-4: o Painel passa a usar /api/report/* e /api/accounts (D6/D7); sem /api/creditcard.
    const emptySummary: MonthlySummaryResponse = {
      month: 12,
      year: 2026,
      totalIncome: 0,
      totalExpense: 0,
      creditCardExpense: 0,
      balance: 0,
      accumulatedBalance: 0,
      transactionCount: 0,
      previousMonth: { month: 11, year: 2026, totalIncome: 0, totalExpense: 0, creditCardExpense: 0, balance: 0, transactionCount: 0 }
    };
    reportServiceSpy = jasmine.createSpyObj('ReportService', [
      'getMonthlySummary',
      'getSpendingByCategory',
      'getCreditCardCommitment',
      'getNetWorth'
    ]);
    reportServiceSpy.getMonthlySummary.and.returnValue(of(emptySummary));
    reportServiceSpy.getSpendingByCategory.and.returnValue(
      of({ from: '2026-12-01', to: '2026-12-31', type: TransactionType.Saida, totalValue: 0, categories: [] })
    );
    reportServiceSpy.getCreditCardCommitment.and.returnValue(
      of({ fromMonth: 12, fromYear: 2026, totalValue: 0, cards: [], months: [] })
    );
    // FE-6 (ajuste pos-implementacao): o Painel tambem pede o patrimonio ao abrir.
    reportServiceSpy.getNetWorth.and.returnValue(
      of({
        netWorth: 0,
        accountsBalance: 0,
        investmentsBalance: 0,
        creditCardBalance: 0,
        investmentAllocation: [],
        excludedNonBrlCount: 0,
        staleConnectionCount: 0,
        oldestUpdatedAt: null
      })
    );
    bankAccountServiceSpy = jasmine.createSpyObj('BankAccountService', ['getAll']);
    bankAccountServiceSpy.getAll.and.returnValue(of({ bankAccountResponses: [], totalBalance: 0, creditCardBalance: 0 }));

    categoryServiceSpy = jasmine.createSpyObj('CategoryService', ['getAll']);
    categoryServiceSpy.getAll.and.returnValue(of({ categoryResponses: [] }));

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: TransactionService, useValue: transactionServiceSpy },
        { provide: ReportService, useValue: reportServiceSpy },
        { provide: BankAccountService, useValue: bankAccountServiceSpy },
        { provide: CategoryService, useValue: categoryServiceSpy },
        { provide: LOCALE_ID, useValue: 'pt-BR' }
      ]
    }).compileComponents();

    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 28));

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it('deve criar o componente', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  // ===================== UX-7 =====================
  // Data do navegador fixada em 28/12/2026 (segunda-feira) via jasmine.clock() no beforeEach.

  // CurrencyPipe usa espaco nao separavel (U+00A0) entre "R$" e o valor.
  function norm(text: string | null | undefined): string {
    return (text ?? '').replace(/\s+/g, ' ');
  }

  function el(selector: string): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector(selector);
  }

  // --- Data e saudação (UX-7 crit. 1-3) ---

  it('UX-7 crit. 1: data em minusculas, sem capitalizacao por palavra', () => {
    fixture.detectChanges();

    const date = el('.dashboard-hero__date')!;
    expect(date.textContent?.trim()).toBe('segunda-feira, 28 de dezembro de 2026');
    expect(getComputedStyle(date).textTransform).toBe('none');
  });

  it('UX-7 crit. 2: saudacao e data na mesma linha do heroi', () => {
    authServiceSpy.getFirstName.and.returnValue('Ana');
    fixture.detectChanges();

    const line = el('.dashboard-hero__line')!;
    expect(line.textContent?.replace(/\s+/g, ' ').trim()).toBe('Olá, Ana — segunda-feira, 28 de dezembro de 2026');
  });

  it('UX-7 crit. 3: fallback sem nome exibe saudacao generica seguida da data, sem erro', () => {
    authServiceSpy.getFirstName.and.returnValue(null);
    expect(() => fixture.detectChanges()).not.toThrow();

    const line = el('.dashboard-hero__line')!.textContent?.replace(/\s+/g, ' ').trim();
    expect(line).toBe('Olá — segunda-feira, 28 de dezembro de 2026');
  });

  // FE-4 (D6/D7): os testes do heroi "saldo total" (UX-7 crit. 4-6, MVP-7 crit. 12), dos
  // mini-cards calculados no navegador e do mini-card Cartoes (UX-7 crit. 7-17, UX-10 crit.
  // 21-24) foram substituidos pelos de dashboard.component.fe4.spec.ts (criterios 26-39).

  // --- Transações recentes (criterios 18-26) ---

  function recentRowsText(): string[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.dashboard-recent__item')).map(
      (el) => (el as HTMLElement).textContent ?? ''
    );
  }

  it('criterio 18: exibe exatamente as 5 transacoes mais recentes por transactionDate, ordem decrescente', () => {
    const list: TransactionResponse[] = [
      entradaTx({ transactionId: 1, transactionName: 'T1', transactionDate: '2026-08-01' }),
      entradaTx({ transactionId: 2, transactionName: 'T2', transactionDate: '2026-08-02' }),
      entradaTx({ transactionId: 3, transactionName: 'T3', transactionDate: '2026-08-03' }),
      entradaTx({ transactionId: 4, transactionName: 'T4', transactionDate: '2026-08-04' }),
      entradaTx({ transactionId: 5, transactionName: 'T5', transactionDate: '2026-08-05' }),
      entradaTx({ transactionId: 6, transactionName: 'T6', transactionDate: '2026-08-06' }),
      entradaTx({ transactionId: 7, transactionName: 'T7', transactionDate: '2026-08-07' })
    ];
    setupTransactions(list);
    fixture.detectChanges();

    expect(component.recentTransactions.map((t: TransactionResponse) => t.transactionName)).toEqual([
      'T7',
      'T6',
      'T5',
      'T4',
      'T3'
    ]);

    const rows = recentRowsText();
    expect(rows.length).toBe(5);
  });

  // FE-4 (D6): o saldo do heroi vem da API; so a exclusao dos recentes continua valendo.
  it('criterio 19 (atualizado FE-4): transacoes sem transactionDate sao excluidas da lista do mes', () => {
    setupTransactions([
      entradaTx({ transactionId: 1, transactionName: 'Com data', value: 100, transactionDate: '2026-08-01' }),
      entradaTx({ transactionId: 2, transactionName: 'Sem data', value: 50 })
    ]);
    fixture.detectChanges();

    expect(component.recentTransactions.map((t: TransactionResponse) => t.transactionName)).toEqual(['Com data']);
  });

  it('criterio 20: menos de 5 transacoes elegiveis exibe todas sem preenchimento artificial', () => {
    setupTransactions([
      entradaTx({ transactionId: 1, transactionName: 'T1', transactionDate: '2026-08-01' }),
      entradaTx({ transactionId: 2, transactionName: 'T2', transactionDate: '2026-08-02' }),
      entradaTx({ transactionId: 3, transactionName: 'T3', transactionDate: '2026-08-03' })
    ]);
    fixture.detectChanges();

    expect(component.recentTransactions.length).toBe(3);
    expect(recentRowsText().length).toBe(3);
  });

  it('criterio 21: categoryId presente mas nao encontrado usa fallback "Categoria não encontrada"; sem categoryId nao exibe texto de categoria', () => {
    setupCategories([{ categoryId: 3, name: 'Alimentação', type: TransactionType.Saida }]);
    setupTransactions([
      saidaTx({ transactionId: 1, transactionName: 'Sem match', categoryId: 99, transactionDate: '2026-08-01' }),
      entradaTx({ transactionId: 2, transactionName: 'Sem categoria', transactionDate: '2026-08-02' })
    ]);
    fixture.detectChanges();

    const rows = recentRowsText();
    const semMatchRow = rows.find((r) => r.includes('Sem match'));
    const semCategoriaRow = rows.find((r) => r.includes('Sem categoria'));

    expect(semMatchRow).toContain('Categoria não encontrada');
    expect(semCategoriaRow).not.toContain('Categoria não encontrada');
  });

  it('criterio 22: falha ao carregar GET /api/category nao bloqueia recentes, usa fallback estavel', () => {
    categoryServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    setupTransactions([saidaTx({ transactionId: 1, categoryId: 3, transactionDate: '2026-08-01' })]);

    fixture.detectChanges();

    const rows = recentRowsText();
    expect(rows.length).toBe(1);
    expect(rows[0]).toContain('Categoria não encontrada');
  });

  it('criterio 23: link "ver todas" aponta para /transactions e esta sempre presente', () => {
    setupTransactions([]);
    fixture.detectChanges();

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.dashboard-recent__link');
    expect(link).toBeTruthy();
    expect(link?.getAttribute('href')).toBe('/transactions');
  });

  // FE-4 (D7): o mini-card Cartoes saiu; a independencia e verificada contra o resumo do mes.
  it('criterio 24 (atualizado FE-4): loading da secao de transacoes independente das outras', () => {
    const subject = new Subject<{ transactionResponses: TransactionResponse[] }>();
    transactionServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.dashboard-recent .loading-state')).toBeTruthy();
    expect(compiled.querySelector('.dashboard-summary__card--entradas .dashboard-summary__value')).toBeTruthy();
  });

  it('criterio 25 (atualizado FE-4): erro ao carregar transacoes exibe mensagem de erro sem bloquear o resumo', () => {
    transactionServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.dashboard-recent__error')).toBeTruthy();
    expect(compiled.querySelector('.dashboard-summary__card--entradas .dashboard-summary__value')).toBeTruthy();
  });

  it('criterio 26: nenhuma transacao cadastrada exibe estado vazio sem quebrar o link "ver todas"', () => {
    setupTransactions([]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const emptyState = compiled.querySelector('.dashboard-recent .empty-state');
    expect(emptyState).toBeTruthy();
    // FE-4 (criterio 38): o vazio cita o mes selecionado.
    expect(emptyState?.textContent).toContain('Nenhuma transação em dezembro de 2026.');

    const link = compiled.querySelector('a.dashboard-recent__link');
    expect(link).toBeTruthy();
    expect(link?.getAttribute('href')).toBe('/transactions');
  });

  // --- Transações recentes: sinal, cor, marcador, divisórias (UX-7 crit. 19-22) ---

  function recentItems(): HTMLElement[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.dashboard-recent__item'));
  }

  it('UX-7 crit. 19: valores com sinal (+ / U+2212) e cor por tipo', () => {
    setupTransactions([
      entradaTx({ transactionId: 1, value: 6200, transactionDate: '2026-12-05' }),
      saidaTx({ transactionId: 2, value: 187.4, transactionDate: '2026-12-04' })
    ]);
    fixture.detectChanges();

    const [entrada, saida] = recentItems().map((i) => i.querySelector('.dashboard-recent__value') as HTMLElement);
    expect(entrada.textContent?.replace(/\s+/g, ' ').trim()).toBe('+ R$ 6.200,00');
    expect(saida.textContent?.replace(/\s+/g, ' ').trim()).toBe('\u2212 R$ 187,40');
    expect(entrada.classList).toContain('dashboard-recent__value--positive');
    expect(getComputedStyle(entrada).color).toBe('rgb(75, 107, 48)');
    expect(saida.classList).toContain('dashboard-recent__value--negative');
  });

  it('UX-7 crit. 20: marcador circular aria-hidden por tipo', () => {
    setupTransactions([
      entradaTx({ transactionId: 1, value: 6200, transactionDate: '2026-12-05' }),
      saidaTx({ transactionId: 2, value: 187.4, transactionDate: '2026-12-04' })
    ]);
    fixture.detectChanges();

    const [entrada, saida] = recentItems().map((i) => i.querySelector('.dashboard-recent__marker') as HTMLElement);
    expect(entrada.getAttribute('aria-hidden')).toBe('true');
    expect(saida.getAttribute('aria-hidden')).toBe('true');
    expect(entrada.classList).toContain('dashboard-recent__marker--entrada');
    expect(saida.classList).toContain('dashboard-recent__marker--saida');
    expect(getComputedStyle(entrada).backgroundColor).toBe('rgb(220, 235, 200)');
    expect(getComputedStyle(saida).backgroundColor).toBe('rgb(246, 225, 218)');
  });

  it('UX-7 crit. 21: linha secundaria "categoria · dd/MM" ou so "dd/MM" sem categoria', () => {
    setupCategories([{ categoryId: 3, name: 'Alimentação', type: TransactionType.Saida }]);
    setupTransactions([
      saidaTx({ transactionId: 1, categoryId: 3, transactionDate: '2026-12-03' }),
      entradaTx({ transactionId: 2, transactionDate: '2026-12-02' })
    ]);
    fixture.detectChanges();

    const metas = recentItems().map((i) => i.querySelector('.dashboard-recent__meta')?.textContent?.replace(/\s+/g, ' ').trim());
    expect(metas).toEqual(['Alimentação · 03/12', '02/12']);
  });

  it('UX-7 crit. 22: divisoria em todos os itens exceto o ultimo', () => {
    setupTransactions([
      entradaTx({ transactionId: 1, transactionDate: '2026-12-03' }),
      entradaTx({ transactionId: 2, transactionDate: '2026-12-02' }),
      entradaTx({ transactionId: 3, transactionDate: '2026-12-01' })
    ]);
    fixture.detectChanges();

    const styles = recentItems().map((i) => getComputedStyle(i).borderBottomStyle);
    expect(styles).toEqual(['solid', 'solid', 'none']);
  });

  // --- Casos de borda: chamadas proprias, tipos numericos ---

  it('caso de borda (atualizado FE-4): as chamadas sao proprias do componente, cada uma feita uma unica vez', () => {
    fixture.detectChanges();

    expect(transactionServiceSpy.getAll).toHaveBeenCalledTimes(1);
    expect(reportServiceSpy.getMonthlySummary).toHaveBeenCalledTimes(1);
    expect(bankAccountServiceSpy.getAll).toHaveBeenCalledTimes(1);
    expect(categoryServiceSpy.getAll).toHaveBeenCalledTimes(1);
  });

  it('caso de borda: type e categoryId sao tratados como number, nunca string', () => {
    setupCategories([{ categoryId: 3, name: 'Alimentação', type: TransactionType.Saida }]);
    setupTransactions([saidaTx({ transactionId: 1, categoryId: 3, transactionDate: '2026-08-01', value: 50 })]);
    fixture.detectChanges();

    expect(typeof component.transactions[0].categoryId).toBe('number');
    expect(typeof component.transactions[0].type).toBe('number');
  });
});
