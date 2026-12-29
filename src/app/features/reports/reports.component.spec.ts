import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideRouter } from '@angular/router';

import { ReportsComponent } from './reports.component';
import { environment } from '../../../environments/environment';
import { TransactionType } from '../../core/models/enums.model';
import {
  CashFlowMonthResponse,
  CashFlowResponse,
  CreditCardCommitmentResponse,
  MonthlySummaryResponse,
  SpendingByCategoryResponse
} from '../../core/models/report.model';

registerLocaleData(localePt);

const BASE = `${environment.apiBaseUrl}/api/report`;
const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

type Path = 'monthly-summary' | 'spending-by-category' | 'cash-flow' | 'credit-card-commitment';

function summaryFixture(overrides: Partial<MonthlySummaryResponse> = {}): MonthlySummaryResponse {
  return {
    month: 12,
    year: 2026,
    totalIncome: 8500,
    totalExpense: 6230.4,
    creditCardExpense: 1830.4,
    balance: 2269.6,
    accumulatedBalance: 15420.1,
    transactionCount: 47,
    previousMonth: {
      month: 11,
      year: 2026,
      totalIncome: 8500,
      totalExpense: 7010,
      creditCardExpense: 2100,
      balance: 1490,
      transactionCount: 52
    },
    incomeChangePercent: 0,
    expenseChangePercent: -11.12,
    ...overrides
  };
}

function categoriesFixture(overrides: Partial<SpendingByCategoryResponse> = {}): SpendingByCategoryResponse {
  return {
    from: '2026-12-01',
    to: '2026-12-31',
    type: TransactionType.Saida,
    totalValue: 6230.4,
    categories: [
      { categoryId: 1, categoryName: 'Moradia', value: 2200, percentage: 35.31, transactionCount: 2 },
      { categoryId: 2, categoryName: 'Mercado', value: 1100, percentage: 17.65, transactionCount: 9 },
      { categoryId: null, categoryName: 'Sem categoria', value: 412.3, percentage: 6.62, transactionCount: 4 }
    ],
    ...overrides
  };
}

function cfMonth(month: number, totalIncome: number, totalExpense: number, accumulatedBalance = 0): CashFlowMonthResponse {
  return {
    month,
    year: 2026,
    totalIncome,
    totalExpense,
    creditCardExpense: 0,
    balance: Math.round((totalIncome - totalExpense) * 100) / 100,
    accumulatedBalance
  };
}

function cashFlowFixture(overrides: Partial<CashFlowResponse> = {}): CashFlowResponse {
  return {
    fromMonth: 7,
    fromYear: 2026,
    toMonth: 12,
    toYear: 2026,
    totalIncome: 25500,
    totalExpense: 20180.4,
    balance: 5319.6,
    months: [
      cfMonth(7, 4000, 2440, 10660.5),
      cfMonth(8, 4000, 4200, 10460.5),
      cfMonth(9, 4000, 3000, 11460.5),
      cfMonth(10, 4000, 3500, 11960.5),
      cfMonth(11, 1000, 820, 12140.5),
      cfMonth(12, 8500, 6220.4, -14420.1)
    ],
    ...overrides
  };
}

function commitmentFixture(overrides: Partial<CreditCardCommitmentResponse> = {}): CreditCardCommitmentResponse {
  return {
    fromMonth: 12,
    fromYear: 2026,
    totalValue: 4380,
    cards: [
      { creditCardId: 1, name: 'Nubank', lastFourDigits: '1234', totalValue: 3180 },
      { creditCardId: 2, name: 'Inter', lastFourDigits: '9876', totalValue: 1200 }
    ],
    months: [
      {
        month: 12,
        year: 2026,
        totalValue: 1830.4,
        cards: [
          { creditCardId: 1, name: 'Nubank', value: 1430.4 },
          { creditCardId: 2, name: 'Inter', value: 400 }
        ]
      },
      {
        month: 1,
        year: 2027,
        totalValue: 1350,
        cards: [
          { creditCardId: 1, name: 'Nubank', value: 950 },
          { creditCardId: 2, name: 'Inter', value: 400 }
        ]
      }
    ],
    ...overrides
  };
}

describe('ReportsComponent (FE-2)', () => {
  let fixture: ComponentFixture<ReportsComponent>;
  let httpMock: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 15, 10, 0));
    await TestBed.configureTestingModule({
      imports: [ReportsComponent],
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pt-BR' }
      ]
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  function create(): void {
    fixture = TestBed.createComponent(ReportsComponent);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const render = () => fixture.detectChanges();
  const match = (path: Path) => httpMock.match((r) => r.url === `${BASE}/${path}`);
  const one = (path: Path): TestRequest => httpMock.expectOne((r) => r.url === `${BASE}/${path}`);
  const query = (req: TestRequest) => req.request.urlWithParams.split('?')[1] ?? '';

  // Abre a tela e responde todas as 4 chamadas iniciais com os fixtures.
  function createLoaded(
    data: {
      summary?: MonthlySummaryResponse;
      categories?: SpendingByCategoryResponse;
      cashFlow?: CashFlowResponse;
      commitment?: CreditCardCommitmentResponse;
    } = {}
  ): void {
    create();
    one('monthly-summary').flush(data.summary ?? summaryFixture());
    one('spending-by-category').flush(data.categories ?? categoriesFixture());
    one('cash-flow').flush(data.cashFlow ?? cashFlowFixture());
    one('credit-card-commitment').flush(data.commitment ?? commitmentFixture());
    render();
  }

  const section = (id: string) => el.querySelector<HTMLElement>(`section[aria-labelledby="${id}"]`)!;
  const summarySection = () => section('reports-summary-title');
  const categoriesSection = () => section('reports-categories-title');
  const cashFlowSection = () => section('reports-cash-flow-title');
  const commitmentSection = () => section('reports-commitment-title');

  const previousMonthButton = () => el.querySelector<HTMLButtonElement>('button[aria-label="Mês anterior"]')!;
  const nextMonthButton = () => el.querySelector<HTMLButtonElement>('button[aria-label="Próximo mês"]')!;
  const installmentsCheckbox = () => el.querySelector<HTMLInputElement>('input[type="checkbox"]')!;

  function radio(container: HTMLElement, label: string): HTMLInputElement {
    const labels = Array.from(container.querySelectorAll('label'));
    const found = labels.find((l) => norm(l.textContent) === label)!;
    return (found.querySelector('input') ?? document.getElementById(found.htmlFor)) as HTMLInputElement;
  }

  function choose(input: HTMLInputElement): void {
    input.click();
    render();
  }

  const tiles = () => Array.from(summarySection().querySelectorAll<HTMLElement>('.summary-tile'));
  const tile = (label: string) =>
    tiles().find((t) => norm(t.querySelector('.summary-tile__label')?.textContent) === label)!;
  const tileValue = (label: string) => tile(label).querySelector<HTMLElement>('.summary-tile__value')!;

  // ---------------------------------------------------------------- C. carregamento e controles

  describe('C. carregamento inicial e controles', () => {
    it('criterio 13: faz exatamente 4 requisicoes com os params do mes local', () => {
      create();

      expect(query(one('monthly-summary'))).toBe('month=12&year=2026&includeCreditCardInstallments=true');
      expect(query(one('spending-by-category'))).toBe(
        'from=2026-12-01&to=2026-12-31&type=1&includeCreditCardInstallments=true'
      );
      expect(query(one('cash-flow'))).toBe('from=2026-07-01&to=2026-12-31&includeCreditCardInstallments=true');
      const commitment = one('credit-card-commitment');
      expect(commitment.request.urlWithParams).toBe(`${BASE}/credit-card-commitment`);
      httpMock.verify();
    });

    it('criterio 14: "Próximo mês" desabilitado no mes atual; "Mês anterior" refaz so as 3 chamadas do mes', () => {
      createLoaded();

      expect(nextMonthButton().disabled).toBeTrue();
      previousMonthButton().click();
      render();

      expect(norm(el.querySelector('.month-picker__label')?.textContent)).toBe('novembro de 2026');
      expect(query(one('monthly-summary'))).toBe('month=11&year=2026&includeCreditCardInstallments=true');
      expect(query(one('spending-by-category'))).toBe(
        'from=2026-11-01&to=2026-11-30&type=1&includeCreditCardInstallments=true'
      );
      expect(query(one('cash-flow'))).toBe('from=2026-06-01&to=2026-11-30&includeCreditCardInstallments=true');
      expect(match('credit-card-commitment').length).toBe(0);
      expect(nextMonthButton().disabled).toBeFalse();
      httpMock.verify();
    });

    it('criterio 15: toggle "Incluir parcelas de cartão" marcado, com label e texto auxiliar', () => {
      createLoaded();

      const checkbox = installmentsCheckbox();
      expect(checkbox.checked).toBeTrue();
      const label = checkbox.closest('label') ?? el.querySelector(`label[for="${checkbox.id}"]`);
      expect(checkbox.id === '' && !checkbox.closest('label')).toBeFalse();
      expect(norm(label?.textContent)).toBe('Incluir parcelas de cartão');
      expect(norm(el.textContent)).toContain('Compras no cartão contam como saída no mês da fatura.');
    });

    it('criterio 15: desmarcar/marcar refaz so as 3 chamadas com includeCreditCardInstallments false/true', () => {
      createLoaded();

      installmentsCheckbox().click();
      render();
      expect(query(one('monthly-summary'))).toContain('includeCreditCardInstallments=false');
      expect(query(one('spending-by-category'))).toContain('includeCreditCardInstallments=false');
      expect(query(one('cash-flow'))).toContain('includeCreditCardInstallments=false');
      expect(match('credit-card-commitment').length).toBe(0);

      installmentsCheckbox().click();
      render();
      expect(query(one('monthly-summary'))).toBe('month=12&year=2026&includeCreditCardInstallments=true');
      expect(query(one('spending-by-category'))).toContain('includeCreditCardInstallments=true');
      expect(query(one('cash-flow'))).toContain('includeCreditCardInstallments=true');
      expect(match('credit-card-commitment').length).toBe(0);
      httpMock.verify();
    });

    // Criterio 16 (D7): a resposta atrasada de dezembro nunca sobrescreve novembro.
    const lateCases: Array<{
      path: Path;
      december: () => object;
      november: () => object;
      read: () => string;
      expected: string;
      stale: string;
    }> = [
      {
        path: 'monthly-summary',
        december: () => summaryFixture(),
        november: () => summaryFixture({ month: 11, totalIncome: 1111 }),
        read: () => norm(tileValue('Entradas').textContent),
        expected: 'R$ 1.111,00',
        stale: 'R$ 8.500,00'
      },
      {
        path: 'spending-by-category',
        december: () => categoriesFixture(),
        november: () => categoriesFixture({ totalValue: 999, from: '2026-11-01', to: '2026-11-30' }),
        read: () => norm(categoriesSection().textContent),
        expected: 'Total: R$ 999,00',
        stale: 'Total: R$ 6.230,40'
      },
      {
        path: 'cash-flow',
        december: () => cashFlowFixture(),
        november: () => cashFlowFixture({ totalIncome: 777, toMonth: 11, fromMonth: 6 }),
        read: () => cashFlowSection().querySelector('svg')?.getAttribute('aria-label') ?? '',
        expected: 'entradas R$ 777,00',
        stale: 'entradas R$ 25.500,00'
      }
    ];

    for (const c of lateCases) {
      it(`criterio 16: ${c.path} - resposta atrasada de dezembro nao sobrescreve novembro`, () => {
        create();
        const december = one(c.path);
        // Responde as outras chamadas iniciais para isolar a secao testada.
        for (const other of ['monthly-summary', 'spending-by-category', 'cash-flow'] as Path[]) {
          if (other !== c.path) {
            one(other).flush(
              other === 'monthly-summary' ? summaryFixture() : other === 'cash-flow' ? cashFlowFixture() : categoriesFixture()
            );
          }
        }
        one('credit-card-commitment').flush(commitmentFixture());

        previousMonthButton().click();
        render();
        for (const other of ['monthly-summary', 'spending-by-category', 'cash-flow'] as Path[]) {
          if (other !== c.path) {
            match(other).forEach((r) => r.flush(other === 'monthly-summary' ? summaryFixture() : other === 'cash-flow' ? cashFlowFixture() : categoriesFixture()));
          }
        }
        const november = one(c.path);
        november.flush(c.november());
        render();
        expect(norm(c.read())).toContain(c.expected);

        if (!december.cancelled) {
          december.flush(c.december());
        }
        render();
        expect(december.cancelled).toBeTrue();
        expect(norm(c.read())).toContain(c.expected);
        expect(norm(c.read())).not.toContain(c.stale);
      });
    }
  });

  // ---------------------------------------------------------------- D. Resumo do mes

  describe('D. resumo do mes', () => {
    it('criterio 17: 4 tiles na ordem, com rotulos e valores exatos', () => {
      createLoaded();

      expect(norm(summarySection().querySelector('h2')?.textContent)).toBe('Resumo de dezembro de 2026');
      expect(tiles().map((t) => norm(t.querySelector('.summary-tile__label')?.textContent))).toEqual([
        'Entradas',
        'Saídas',
        'Resultado do mês',
        'Resultado acumulado'
      ]);
      expect(norm(tileValue('Entradas').textContent)).toBe('R$ 8.500,00');
      expect(norm(tileValue('Saídas').textContent)).toBe('R$ 6.230,40');
      expect(norm(tileValue('Resultado do mês').textContent)).toBe('+ R$ 2.269,60');
      expect(norm(tileValue('Resultado acumulado').textContent)).toBe('R$ 15.420,10');
    });

    it('criterio 18: variacao com texto e aria-label; null/ausente mostra "sem comparação"', () => {
      createLoaded();

      const incomeChange = tile('Entradas').querySelector('.summary-tile__change')!;
      const expenseChange = tile('Saídas').querySelector('.summary-tile__change')!;
      expect(norm(incomeChange.textContent)).toBe('= 0,0% vs nov/2026');
      expect(incomeChange.getAttribute('aria-label')).toBe('Sem variação em relação a nov/2026');
      expect(norm(expenseChange.textContent)).toBe('▼ 11,1% vs nov/2026');
      expect(expenseChange.getAttribute('aria-label')).toBe('Queda de 11,1% em relação a nov/2026');
    });

    it('criterio 18: incomeChangePercent null e expenseChangePercent ausente', () => {
      const summary = summaryFixture({ incomeChangePercent: null });
      delete summary.expenseChangePercent;
      createLoaded({ summary });

      expect(norm(tile('Entradas').querySelector('.summary-tile__change')?.textContent)).toBe('sem comparação com nov/2026');
      expect(norm(tile('Saídas').querySelector('.summary-tile__change')?.textContent)).toBe('sem comparação com nov/2026');
    });

    it('criterio 19: resultado do mes positivo com "+ ", classe --positive e o mes anterior', () => {
      createLoaded();

      const value = tileValue('Resultado do mês');
      expect(value.classList).toContain('summary-tile__value--positive');
      expect(value.classList).not.toContain('summary-tile__value--negative');
      expect(norm(tile('Resultado do mês').textContent)).toContain('R$ 1.490,00 em nov/2026');
    });

    it('criterio 19: resultado negativo usa "− " (U+2212), valor absoluto e --negative; zero sem sinal nem classes', () => {
      createLoaded({ summary: summaryFixture({ balance: -200.5, accumulatedBalance: -10 }) });

      const value = tileValue('Resultado do mês');
      expect(norm(value.textContent)).toBe('\u2212 R$ 200,50');
      expect(value.classList).toContain('summary-tile__value--negative');
      expect(norm(tileValue('Resultado acumulado').textContent)).toBe('\u2212 R$ 10,00');
      expect(norm(summarySection().textContent)).not.toContain('-R$');

      previousMonthButton().click();
      render();
      one('monthly-summary').flush(summaryFixture({ month: 11, balance: 0 }));
      render();
      const zero = tileValue('Resultado do mês');
      expect(norm(zero.textContent)).toBe('R$ 0,00');
      expect(zero.classList).not.toContain('summary-tile__value--positive');
      expect(zero.classList).not.toContain('summary-tile__value--negative');
    });

    it('criterio 20: linha de faturas de cartao, legenda do acumulado e contagem de lancamentos', () => {
      createLoaded();

      expect(norm(tile('Saídas').textContent)).toContain('inclui R$ 1.830,40 de faturas de cartão');
      expect(norm(tile('Resultado acumulado').textContent)).toContain(
        'tudo o que está registrado no app até o fim de dezembro de 2026'
      );
      expect(norm(summarySection().textContent).toLowerCase()).not.toContain('saldo em conta');
      expect(norm(summarySection().textContent)).toContain('47 lançamentos no mês');
    });

    it('criterio 20: creditCardExpense 0 remove a linha; 1 lancamento no singular', () => {
      createLoaded({ summary: summaryFixture({ creditCardExpense: 0, transactionCount: 1 }) });

      expect(norm(tile('Saídas').textContent)).not.toContain('faturas de cartão');
      expect(norm(summarySection().textContent)).toContain('1 lançamento no mês');
    });

    it('FE-5 criterio 33 (D10): com parcelas incluidas (padrao), o tile Saídas mostra "Inclui parcelas de cartão"', () => {
      createLoaded();

      const scope = tile('Saídas').querySelector('.summary-tile__scope');
      expect(norm(scope?.textContent)).toBe('Inclui parcelas de cartão');
      expect(summarySection().querySelectorAll('.summary-tile__scope').length).toBe(1);
    });

    it('FE-5 criterio 34 (D10): desmarcar "Incluir parcelas de cartão" remove a nota; a de faturas segue a regra atual', () => {
      createLoaded();

      installmentsCheckbox().click();
      render();
      one('monthly-summary').flush(summaryFixture());
      one('spending-by-category').flush(categoriesFixture());
      one('cash-flow').flush(cashFlowFixture());
      render();

      expect(tile('Saídas').querySelector('.summary-tile__scope')).toBeNull();
      expect(norm(tile('Saídas').textContent)).toContain('inclui R$ 1.830,40 de faturas de cartão');
    });

    it('criterio 21: mes vazio mostra R$ 0,00 nos 4 tiles e o empty-state', () => {
      createLoaded({
        summary: summaryFixture({
          totalIncome: 0,
          totalExpense: 0,
          creditCardExpense: 0,
          balance: 0,
          accumulatedBalance: 0,
          transactionCount: 0
        })
      });

      expect(tiles().map((t) => norm(t.querySelector('.summary-tile__value')?.textContent))).toEqual([
        'R$ 0,00',
        'R$ 0,00',
        'R$ 0,00',
        'R$ 0,00'
      ]);
      expect(norm(summarySection().querySelector('.empty-state')?.textContent)).toBe(
        'Nenhum lançamento em dezembro de 2026.'
      );
    });

    it('criterio 22: carregando mostra "Carregando..." e nenhum tile', () => {
      create();

      expect(norm(summarySection().querySelector('.loading-state')?.textContent)).toBe('Carregando...');
      expect(tiles().length).toBe(0);
    });

    const errors: Array<[string, (r: TestRequest) => void]> = [
      ['400', (r) => r.flush({ message: 'Mês inválido' }, { status: 400, statusText: 'Bad Request' })],
      ['500', (r) => r.flush(null, { status: 500, statusText: 'Server Error' })],
      ['rede (status 0)', (r) => r.error(new ProgressEvent('error'))]
    ];

    for (const [name, fail] of errors) {
      it(`criterio 22: erro ${name} mostra alerta; "Tentar novamente" refaz so monthly-summary`, () => {
        create();
        fail(one('monthly-summary'));
        one('spending-by-category').flush(categoriesFixture());
        one('cash-flow').flush(cashFlowFixture());
        one('credit-card-commitment').flush(commitmentFixture());
        render();

        const alert = summarySection().querySelector('[role="alert"]');
        expect(norm(alert?.textContent)).toBe('Não foi possível carregar o resumo do mês.');
        expect(tiles().length).toBe(0);
        // As outras secoes nao sao afetadas.
        expect(norm(categoriesSection().textContent)).toContain('Total: R$ 6.230,40');
        expect(cashFlowSection().querySelector('svg')).not.toBeNull();

        const retry = Array.from(summarySection().querySelectorAll('button')).find(
          (b) => norm(b.textContent) === 'Tentar novamente'
        )!;
        retry.click();
        render();

        expect(query(one('monthly-summary'))).toBe('month=12&year=2026&includeCreditCardInstallments=true');
        httpMock.verify();
      });
    }
  });

  // ---------------------------------------------------------------- E. Gastos por categoria

  describe('E. gastos por categoria', () => {
    it('criterio 23: renderiza app-category-bars com todas as categorias e o total', () => {
      createLoaded();

      const bars = categoriesSection().querySelector('app-category-bars');
      expect(bars).not.toBeNull();
      expect(bars!.querySelectorAll('li').length).toBe(3);
      expect(bars!.querySelectorAll('.category-bars__fill--expense').length).toBe(2);
      expect(norm(bars!.textContent)).toContain('Sem categoria');
      expect(norm(categoriesSection().textContent)).toContain('Total: R$ 6.230,40');
    });

    it('criterio 24: seletor Saídas/Entradas acessivel; Entradas refaz com type=0 e muda o subtitulo', () => {
      createLoaded();

      const group = categoriesSection().querySelector<HTMLElement>('fieldset, [role="radiogroup"]')!;
      const accessibleName =
        group.tagName === 'FIELDSET' ? norm(group.querySelector('legend')?.textContent) : group.getAttribute('aria-label');
      expect(accessibleName).toBe('Tipo');
      expect(radio(group, 'Saídas').checked).toBeTrue();
      expect(norm(categoriesSection().querySelector('.report-section__subtitle')?.textContent)).toBe(
        'Saídas de dezembro de 2026'
      );

      choose(radio(group, 'Entradas'));

      expect(query(one('spending-by-category'))).toBe(
        'from=2026-12-01&to=2026-12-31&type=0&includeCreditCardInstallments=true'
      );
      httpMock.verify();
      expect(norm(categoriesSection().querySelector('h2')?.textContent)).toBe('Gastos por categoria');
      expect(norm(categoriesSection().querySelector('.report-section__subtitle')?.textContent)).toBe(
        'Entradas de dezembro de 2026'
      );
    });

    it('criterio 24: barras com --income quando Entradas', () => {
      createLoaded();
      choose(radio(categoriesSection(), 'Entradas'));
      one('spending-by-category').flush(categoriesFixture({ type: TransactionType.Entrada, categories: categoriesFixture().categories.slice(0, 2) }));
      render();

      expect(categoriesSection().querySelectorAll('.category-bars__fill--income').length).toBe(2);
    });

    it('criterio 25: vazio mostra empty-state por tipo, sem app-category-bars', () => {
      createLoaded({ categories: categoriesFixture({ categories: [], totalValue: 0 }) });

      expect(norm(categoriesSection().querySelector('.empty-state')?.textContent)).toBe(
        'Nenhuma saída registrada em dezembro de 2026.'
      );
      expect(categoriesSection().querySelector('app-category-bars')).toBeNull();

      choose(radio(categoriesSection(), 'Entradas'));
      one('spending-by-category').flush(categoriesFixture({ categories: [], totalValue: 0, type: TransactionType.Entrada }));
      render();
      expect(norm(categoriesSection().querySelector('.empty-state')?.textContent)).toBe(
        'Nenhuma entrada registrada em dezembro de 2026.'
      );
    });

    it('criterio 26: carregando e erro com "Tentar novamente" que refaz so spending-by-category', () => {
      create();
      expect(norm(categoriesSection().querySelector('.loading-state')?.textContent)).toBe('Carregando...');

      one('spending-by-category').flush(null, { status: 500, statusText: 'Server Error' });
      one('monthly-summary').flush(summaryFixture());
      one('cash-flow').flush(cashFlowFixture());
      one('credit-card-commitment').flush(commitmentFixture());
      render();

      expect(norm(categoriesSection().querySelector('[role="alert"]')?.textContent)).toBe(
        'Não foi possível carregar os gastos por categoria.'
      );
      Array.from(categoriesSection().querySelectorAll('button'))
        .find((b) => norm(b.textContent) === 'Tentar novamente')!
        .click();
      render();
      expect(query(one('spending-by-category'))).toBe(
        'from=2026-12-01&to=2026-12-31&type=1&includeCreditCardInstallments=true'
      );
      httpMock.verify();
    });
  });

  // ---------------------------------------------------------------- F. Fluxo de caixa

  describe('F. fluxo de caixa', () => {
    const svg = () => cashFlowSection().querySelector('svg');
    const bars = (kind: 'income' | 'expense') =>
      Array.from(cashFlowSection().querySelectorAll<SVGRectElement>(`rect.cash-flow__bar--${kind}`));

    it('criterio 27: seletor 6/12 meses; 12 meses refaz cash-flow com o ano inteiro', () => {
      createLoaded();

      const group = cashFlowSection().querySelector<HTMLElement>('fieldset, [role="radiogroup"]')!;
      expect(radio(group, '6 meses').checked).toBeTrue();
      choose(radio(group, '12 meses'));

      expect(query(one('cash-flow'))).toBe('from=2026-01-01&to=2026-12-31&includeCreditCardInstallments=true');
      httpMock.verify();
    });

    it('criterio 27: novembro com 12 meses cruza o ano', () => {
      createLoaded();
      choose(radio(cashFlowSection(), '12 meses'));
      one('cash-flow').flush(cashFlowFixture());

      previousMonthButton().click();
      render();

      expect(query(one('cash-flow'))).toBe('from=2025-12-01&to=2026-11-30&includeCreditCardInstallments=true');
    });

    it('criterio 28: svg role="img" com aria-label resumido e 2 rects por mes em ordem cronologica', () => {
      createLoaded();

      expect(svg()?.getAttribute('role')).toBe('img');
      expect(norm(svg()?.getAttribute('aria-label'))).toBe(
        'Fluxo de caixa de jul/2026 a dez/2026: entradas R$ 25.500,00, saídas R$ 20.180,40, resultado + R$ 5.319,60.'
      );
      const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
      expect(bars('income').map((r) => r.getAttribute('data-month'))).toEqual(months);
      expect(bars('expense').map((r) => r.getAttribute('data-month'))).toEqual(months);
    });

    it('criterio 28: resultado negativo no aria-label usa "−"', () => {
      createLoaded({ cashFlow: cashFlowFixture({ balance: -10 }) });

      expect(norm(svg()?.getAttribute('aria-label'))).toContain('resultado \u2212 R$ 10,00.');
    });

    it('criterio 29: altura proporcional ao maior valor do periodo (160 unidades)', () => {
      createLoaded();

      const heights = (kind: 'income' | 'expense') => bars(kind).map((r) => Number(r.getAttribute('height')));
      const expectedIncome = [4000, 4000, 4000, 4000, 1000, 8500].map((v) => (v / 8500) * 160);
      const expectedExpense = [2440, 4200, 3000, 3500, 820, 6220.4].map((v) => (v / 8500) * 160);
      heights('income').forEach((h, i) => expect(Math.abs(h - expectedIncome[i])).toBeLessThanOrEqual(0.5));
      heights('expense').forEach((h, i) => expect(Math.abs(h - expectedExpense[i])).toBeLessThanOrEqual(0.5));
      expect(Math.max(...heights('income'))).toBeCloseTo(160, 1);
    });

    it('criterio 29: valor 0 tem altura 0', () => {
      const months = cashFlowFixture().months.map((m) => ({ ...m }));
      months[0] = cfMonth(7, 4000, 0);
      createLoaded({ cashFlow: cashFlowFixture({ months }) });

      expect(Number(bars('expense')[0].getAttribute('height'))).toBe(0);
    });

    it('criterio 29: rotulos do mes com resultado assinado e legenda Entradas/Saídas', () => {
      createLoaded();

      const labels = Array.from(cashFlowSection().querySelectorAll('.cash-flow__month')).map((m) => norm(m.textContent));
      expect(labels[0]).toBe('jul + R$ 1.560,00');
      expect(labels[1]).toBe('ago \u2212 R$ 200,00');
      expect(labels.map((l) => l.split(' ')[0])).toEqual(['jul', 'ago', 'set', 'out', 'nov', 'dez']);
      const legend = norm(cashFlowSection().querySelector('.cash-flow__legend')?.textContent);
      expect(legend).toContain('Entradas');
      expect(legend).toContain('Saídas');
    });

    it('criterio 30: tabela alternativa dentro de <details>', () => {
      createLoaded();

      const details = cashFlowSection().querySelector('details')!;
      expect(norm(details.querySelector('summary')?.textContent)).toBe('Ver dados em tabela');
      const table = details.querySelector('table')!;
      expect(norm(table.querySelector('caption')?.textContent)).toBe('Fluxo de caixa mês a mês');
      const headers = Array.from(table.querySelectorAll('thead th'));
      expect(headers.map((h) => norm(h.textContent))).toEqual([
        'Mês',
        'Entradas',
        'Saídas',
        'Resultado',
        'Resultado acumulado'
      ]);
      expect(headers.every((h) => h.getAttribute('scope') === 'col')).toBeTrue();

      const rows = Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
        Array.from(tr.querySelectorAll('th, td')).map((c) => norm(c.textContent))
      );
      expect(rows.length).toBe(6);
      expect(rows[0]).toEqual(['jul/2026', 'R$ 4.000,00', 'R$ 2.440,00', '+ R$ 1.560,00', 'R$ 10.660,50']);
      expect(rows[5]).toEqual(['dez/2026', 'R$ 8.500,00', 'R$ 6.220,40', '+ R$ 2.279,60', '\u2212 R$ 14.420,10']);
      const total = Array.from(table.querySelectorAll('tfoot tr th, tfoot tr td')).map((c) => norm(c.textContent));
      expect(total).toEqual(['Total', 'R$ 25.500,00', 'R$ 20.180,40', '+ R$ 5.319,60', '']);
    });

    it('criterio 31: todos os meses zerados -> sem svg e com empty-state', () => {
      const months = [7, 8, 9, 10, 11, 12].map((m) => cfMonth(m, 0, 0));
      createLoaded({ cashFlow: cashFlowFixture({ months, totalIncome: 0, totalExpense: 0, balance: 0 }) });

      expect(svg()).toBeNull();
      expect(norm(cashFlowSection().querySelector('.empty-state')?.textContent)).toBe(
        'Sem entradas nem saídas de jul/2026 a dez/2026.'
      );
    });

    it('criterio 32: carregando e erro com "Tentar novamente" que refaz so cash-flow', () => {
      create();
      expect(norm(cashFlowSection().querySelector('.loading-state')?.textContent)).toBe('Carregando...');

      one('cash-flow').error(new ProgressEvent('error'));
      one('monthly-summary').flush(summaryFixture());
      one('spending-by-category').flush(categoriesFixture());
      one('credit-card-commitment').flush(commitmentFixture());
      render();

      expect(norm(cashFlowSection().querySelector('[role="alert"]')?.textContent)).toBe(
        'Não foi possível carregar o fluxo de caixa.'
      );
      Array.from(cashFlowSection().querySelectorAll('button'))
        .find((b) => norm(b.textContent) === 'Tentar novamente')!
        .click();
      render();
      expect(query(one('cash-flow'))).toBe('from=2026-07-01&to=2026-12-31&includeCreditCardInstallments=true');
      httpMock.verify();
    });
  });

  // ---------------------------------------------------------------- G. Proximas faturas

  describe('G. proximas faturas dos cartoes', () => {
    const legendItems = () => Array.from(commitmentSection().querySelectorAll<HTMLElement>('.commitment__legend-item'));
    const rows = () => Array.from(commitmentSection().querySelectorAll<HTMLElement>('.commitment__month'));

    it('criterio 33: total e legenda por cartao com cor do ciclo pela posicao', () => {
      createLoaded();

      expect(norm(commitmentSection().textContent)).toContain('R$ 4.380,00 comprometidos a partir de dez/2026');
      expect(legendItems().map((i) => norm(i.textContent))).toEqual([
        'Nubank •••• 1234 — R$ 3.180,00',
        'Inter •••• 9876 — R$ 1.200,00'
      ]);
      expect(legendItems()[0].querySelector('.commitment__swatch')?.classList).toContain('commitment__color--primary');
      expect(legendItems()[1].querySelector('.commitment__swatch')?.classList).toContain('commitment__color--accent');
    });

    it('criterio 34: uma linha por mes com total, barra empilhada decorativa e divisao em texto', () => {
      createLoaded();

      expect(rows().length).toBe(2);
      const first = rows()[0];
      expect(norm(first.querySelector('.commitment__month-label')?.textContent)).toBe('dez/2026');
      expect(norm(first.querySelector('.commitment__month-total')?.textContent)).toBe('R$ 1.830,40');
      expect(norm(first.querySelector('.commitment__breakdown')?.textContent)).toBe('Nubank R$ 1.430,40 · Inter R$ 400,00');
      expect(norm(rows()[1].querySelector('.commitment__month-label')?.textContent)).toBe('jan/2027');

      const bar = first.querySelector<HTMLElement>('.commitment__bar')!;
      expect(bar.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(bar.style.width).toBe('100%');
      expect(rows()[1].querySelector<HTMLElement>('.commitment__bar')!.style.width).toBe('73.75%');

      const segments = Array.from(first.querySelectorAll<HTMLElement>('.commitment__segment'));
      expect(segments.map((s) => s.style.width)).toEqual(['78.15%', '21.85%']);
      expect(segments[0].classList).toContain('commitment__color--primary');
      expect(segments[1].classList).toContain('commitment__color--accent');
    });

    it('caso de borda: cartao em months[].cards fora de cards usa a ultima cor do ciclo e o proprio name', () => {
      const commitment = commitmentFixture();
      commitment.months[0].cards.push({ creditCardId: 99, name: 'Fantasma', value: 10 });
      createLoaded({ commitment });

      const segments = Array.from(rows()[0].querySelectorAll<HTMLElement>('.commitment__segment'));
      expect(segments[2].classList).toContain('commitment__color--primary-dark');
      expect(norm(rows()[0].querySelector('.commitment__breakdown')?.textContent)).toContain('Fantasma R$ 10,00');
    });

    it('criterio 35: texto auxiliar presente; a secao nao recarrega com mes/toggle', () => {
      createLoaded();

      expect(norm(commitmentSection().textContent)).toContain(
        'Parcelas lançadas nos cartões cadastrados no app. Cartões conectados pelo Open Finance não entram aqui.'
      );
      previousMonthButton().click();
      installmentsCheckbox().click();
      render();
      expect(match('credit-card-commitment').length).toBe(0);
      expect(rows().length).toBe(2);
    });

    it('criterio 36: sem cartoes mostra convite com link para /credit-cards', () => {
      createLoaded({ commitment: commitmentFixture({ cards: [], months: [], totalValue: 0 }) });

      expect(norm(commitmentSection().textContent)).toContain('Você ainda não cadastrou cartões.');
      const link = commitmentSection().querySelector('a')!;
      expect(norm(link.textContent)).toBe('Cadastrar cartão');
      expect(link.getAttribute('href')).toBe('/credit-cards');
      expect(legendItems().length).toBe(0);
      expect(rows().length).toBe(0);
    });

    it('criterio 36: cartoes sem parcelas futuras', () => {
      createLoaded({ commitment: commitmentFixture({ months: [], totalValue: 0 }) });

      expect(norm(commitmentSection().querySelector('.empty-state')?.textContent)).toBe(
        'Nenhuma parcela futura nos seus cartões.'
      );
      expect(rows().length).toBe(0);
    });

    it('criterio 37: carregando e erro com "Tentar novamente" que refaz so credit-card-commitment', () => {
      create();
      expect(norm(commitmentSection().querySelector('.loading-state')?.textContent)).toBe('Carregando...');

      one('credit-card-commitment').flush(null, { status: 500, statusText: 'Server Error' });
      one('monthly-summary').flush(summaryFixture());
      one('spending-by-category').flush(categoriesFixture());
      one('cash-flow').flush(cashFlowFixture());
      render();

      expect(norm(commitmentSection().querySelector('[role="alert"]')?.textContent)).toBe(
        'Não foi possível carregar as próximas faturas.'
      );
      Array.from(commitmentSection().querySelectorAll('button'))
        .find((b) => norm(b.textContent) === 'Tentar novamente')!
        .click();
      render();
      expect(one('credit-card-commitment').request.urlWithParams).toBe(`${BASE}/credit-card-commitment`);
      httpMock.verify();
    });
  });

  // ---------------------------------------------------------------- H. acessibilidade

  describe('H. acessibilidade e estrutura', () => {
    it('criterio 38: um unico h1 "Relatórios" e 4 sections rotuladas pelo proprio h2', () => {
      createLoaded();

      const h1s = el.querySelectorAll('h1');
      expect(h1s.length).toBe(1);
      expect(norm(h1s[0].textContent)).toBe('Relatórios');

      const sections = Array.from(el.querySelectorAll('section'));
      expect(sections.length).toBe(4);
      for (const s of sections) {
        const id = s.getAttribute('aria-labelledby')!;
        const heading = el.querySelector(`#${id}`)!;
        expect(heading.tagName).toBe('H2');
        expect(s.contains(heading)).toBeTrue();
      }
      expect(sections.map((s) => norm(s.querySelector('h2')?.textContent))).toEqual([
        'Resumo de dezembro de 2026',
        'Gastos por categoria',
        'Fluxo de caixa',
        'Próximas faturas dos cartões'
      ]);
    });

    it('criterio 38: controles sao elementos nativos focaveis (botoes, inputs e summary)', () => {
      createLoaded();

      expect(el.querySelector('app-month-picker')).not.toBeNull();
      expect(installmentsCheckbox().tabIndex).toBe(0);
      const radios = Array.from(el.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
      expect(radios.length).toBe(4);
      expect(new Set(radios.map((r) => r.name)).size).toBe(2);
      expect(cashFlowSection().querySelector('details > summary')).not.toBeNull();
    });
  });
});
