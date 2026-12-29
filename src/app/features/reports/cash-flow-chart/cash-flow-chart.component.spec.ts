import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';

import { CashFlowChartComponent } from './cash-flow-chart.component';
import { CashFlowMonthResponse, CashFlowResponse } from '../../../core/models/report.model';

registerLocaleData(localePt);

const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

function cfMonth(year: number, month: number, totalIncome: number, totalExpense: number): CashFlowMonthResponse {
  return {
    month,
    year,
    totalIncome,
    totalExpense,
    creditCardExpense: 0,
    balance: Math.round((totalIncome - totalExpense) * 100) / 100,
    accumulatedBalance: 0
  };
}

// Valores de 6 digitos (caso de borda do FE-5: "− R$ 114.420,10") em meses alternados.
function cashFlow(count: 6 | 12): CashFlowResponse {
  const months = Array.from({ length: count }, (_, index) => {
    const month = ((12 - count + index) % 12) + 1;
    return index % 2 === 0 ? cfMonth(2026, month, 8500, 122920.1) : cfMonth(2026, month, 118000.55, 3500);
  });
  months[months.length - 1] = { ...months[months.length - 1], accumulatedBalance: -114420.1 };
  return {
    fromMonth: months[0].month,
    fromYear: 2026,
    toMonth: 12,
    toYear: 2026,
    totalIncome: months.reduce((sum, m) => sum + m.totalIncome, 0),
    totalExpense: months.reduce((sum, m) => sum + m.totalExpense, 0),
    balance: -114420.1,
    months
  };
}

describe('CashFlowChartComponent (FE-5)', () => {
  let fixture: ComponentFixture<CashFlowChartComponent>;
  let host: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CashFlowChartComponent],
      providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }]
    }).compileComponents();
  });

  function create(data: CashFlowResponse, width: string): void {
    fixture = TestBed.createComponent(CashFlowChartComponent);
    host = fixture.nativeElement as HTMLElement;
    host.style.width = width;
    fixture.componentRef.setInput('cashFlow', data);
    fixture.detectChanges();
  }

  const all = <T extends Element = HTMLElement>(selector: string) => Array.from(host.querySelectorAll<T>(selector));
  const tableWrapper = () => host.querySelector<HTMLElement>('.cash-flow__table-wrapper')!;

  function expectNoHorizontalScroll(): void {
    expect(host.isConnected).toBeTrue();
    expect(host.scrollWidth).toBeLessThanOrEqual(host.clientWidth + 1);
    const scrollers = all('*').filter((node) => {
      const overflowX = getComputedStyle(node).overflowX;
      return (overflowX === 'auto' || overflowX === 'scroll') && !node.classList.contains('cash-flow__table-wrapper');
    });
    expect(scrollers.map((node) => node.className)).toEqual([]);
  }

  function expectBalancesOnOneLine(): void {
    const balances = all('.cash-flow__month-balance');
    expect(balances.length).toBeGreaterThan(0);
    for (const balance of balances) {
      const style = getComputedStyle(balance);
      expect(style.whiteSpace).toBe('nowrap');
      expect(style.overflowWrap).not.toBe('anywhere');
    }
    for (const month of all('.cash-flow__month')) {
      expect(month.scrollWidth).toBeLessThanOrEqual(month.clientWidth + 1);
    }
  }

  describe('B. fluxo de caixa responsivo (QA-02)', () => {
    it('criterios 5 e 6: 12 meses em 303px nao rolam na horizontal e os valores ficam em uma linha', () => {
      create(cashFlow(12), '303px');

      expect(all('.cash-flow__month').length).toBe(12);
      expectNoHorizontalScroll();
      expectBalancesOnOneLine();
    });

    it('criterio 7: 6 meses em 498px nao rolam na horizontal e os valores ficam em uma linha', () => {
      create(cashFlow(6), '498px');

      expect(all('.cash-flow__month').length).toBe(6);
      expectNoHorizontalScroll();
      expectBalancesOnOneLine();
    });

    it('criterio 6 (caso de borda): valor de 6 digitos aparece inteiro, sem corte', () => {
      create(cashFlow(12), '303px');

      const texts = all('.cash-flow__month').map((month) => norm(month.textContent));
      expect(texts[0]).toBe('jan \u2212 R$ 114.420,10');
      expect(texts[1]).toBe('fev + R$ 114.500,55');
    });

    it('criterio 8: eixo aria-hidden com uma abreviacao por par de barras, na ordem dos meses', () => {
      create(cashFlow(6), '498px');

      const axis = host.querySelector<HTMLElement>('.cash-flow__axis')!;
      expect(axis).not.toBeNull();
      expect(axis.getAttribute('aria-hidden')).toBe('true');
      const labels = Array.from(axis.querySelectorAll('.cash-flow__axis-label')).map((label) => norm(label.textContent));
      expect(labels).toEqual(['jul', 'ago', 'set', 'out', 'nov', 'dez']);
      expect(labels.length).toBe(all('rect.cash-flow__bar--income').length);
      const monthNames = all('.cash-flow__month').map((month) => norm(month.textContent).split(' ')[0]);
      expect(labels).toEqual(monthNames);
    });

    it('caso de borda: todos os meses zerados mostram so o empty-state (sem eixo, grade nem tabela)', () => {
      const data = cashFlow(6);
      create({ ...data, months: data.months.map((m) => cfMonth(m.year, m.month, 0, 0)) }, '498px');

      expect(host.querySelector('.empty-state')).not.toBeNull();
      expect(host.querySelector('.cash-flow__axis')).toBeNull();
      expect(host.querySelector('.cash-flow__month')).toBeNull();
      expect(host.querySelector('table')).toBeNull();
    });
  });

  describe('C. tabela do fluxo de caixa (QA-06)', () => {
    function openTable(): HTMLTableElement {
      create(cashFlow(6), '498px');
      host.querySelector<HTMLDetailsElement>('details')!.open = true;
      return host.querySelector<HTMLTableElement>('table')!;
    }

    it('criterio 10: com 6 meses em 498px a tabela cabe no wrapper e o ultimo cabecalho e "Resultado acumulado"', () => {
      const table = openTable();

      expect(table.scrollWidth).toBeLessThanOrEqual(tableWrapper().clientWidth + 1);
      const headers = Array.from(table.querySelectorAll('thead th'));
      expect(norm(headers[headers.length - 1].textContent)).toBe('Resultado acumulado');
    });

    it('criterio 11: tabela compacta (12px), cabecalhos podem quebrar e valores nao', () => {
      const table = openTable();

      expect(getComputedStyle(table).fontSize).toBe('12px');
      for (const header of Array.from(table.querySelectorAll('thead th'))) {
        expect(getComputedStyle(header).whiteSpace).not.toBe('nowrap');
      }
      for (const cell of Array.from(table.querySelectorAll('tbody td'))) {
        expect(getComputedStyle(cell).whiteSpace).toBe('nowrap');
        expect(parseFloat(getComputedStyle(cell).paddingLeft)).toBeLessThanOrEqual(6);
        expect(parseFloat(getComputedStyle(cell).paddingRight)).toBeLessThanOrEqual(6);
      }
    });

    it('criterio 12: wrapper e uma regiao rolavel acessivel por teclado', () => {
      create(cashFlow(6), '498px');

      const wrapper = tableWrapper();
      expect(wrapper.getAttribute('tabindex')).toBe('0');
      expect(wrapper.getAttribute('role')).toBe('region');
      expect(wrapper.getAttribute('aria-label')).toBe('Tabela de fluxo de caixa');
      expect(getComputedStyle(wrapper).overflowX).toBe('auto');
    });
  });
});
