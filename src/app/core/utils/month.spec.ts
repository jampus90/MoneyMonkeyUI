import {
  addMonths,
  changePercentAriaLabel,
  compareYearMonth,
  currentYearMonth,
  firstDayOfMonth,
  formatChangePercent,
  lastDayOfMonth,
  monthAbbreviation,
  monthLabel,
  shortMonthLabel
} from './month';

describe('month utils (FE-2)', () => {
  describe('criterio 6: aritmetica', () => {
    it('addMonths vira o ano nos dois sentidos', () => {
      expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
      expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
      expect(addMonths({ year: 2026, month: 12 }, -11)).toEqual({ year: 2026, month: 1 });
      expect(addMonths({ year: 2026, month: 3 }, -24)).toEqual({ year: 2024, month: 3 });
      expect(addMonths({ year: 2026, month: 5 }, 0)).toEqual({ year: 2026, month: 5 });
    });

    it('compareYearMonth retorna negativo, 0 ou positivo', () => {
      expect(compareYearMonth({ year: 2026, month: 11 }, { year: 2026, month: 12 })).toBeLessThan(0);
      expect(compareYearMonth({ year: 2026, month: 12 }, { year: 2026, month: 12 })).toBe(0);
      expect(compareYearMonth({ year: 2027, month: 1 }, { year: 2026, month: 12 })).toBeGreaterThan(0);
    });

    it('firstDayOfMonth e lastDayOfMonth (inclusive fevereiro bissexto)', () => {
      expect(firstDayOfMonth({ year: 2026, month: 3 })).toBe('2026-03-01');
      expect(lastDayOfMonth({ year: 2028, month: 2 })).toBe('2028-02-29');
      expect(lastDayOfMonth({ year: 2026, month: 2 })).toBe('2026-02-28');
      expect(lastDayOfMonth({ year: 2026, month: 4 })).toBe('2026-04-30');
      expect(lastDayOfMonth({ year: 2026, month: 12 })).toBe('2026-12-31');
    });

    describe('currentYearMonth', () => {
      beforeEach(() => jasmine.clock().install());
      afterEach(() => jasmine.clock().uninstall());

      it('usa a data local (31/12/2026 23:30 local = dezembro/2026)', () => {
        jasmine.clock().mockDate(new Date(2026, 11, 31, 23, 30));
        expect(currentYearMonth()).toEqual({ year: 2026, month: 12 });
      });
    });
  });

  describe('criterio 7: rotulos e variacao', () => {
    it('rotulos em pt-BR sem ponto', () => {
      expect(monthLabel({ year: 2026, month: 12 })).toBe('dezembro de 2026');
      expect(monthLabel({ year: 2027, month: 3 })).toBe('março de 2027');
      expect(shortMonthLabel({ year: 2026, month: 11 })).toBe('nov/2026');
      expect(monthAbbreviation({ year: 2026, month: 5 })).toBe('mai');
    });

    it('formatChangePercent', () => {
      expect(formatChangePercent(4.2)).toBe('▲ 4,2%');
      expect(formatChangePercent(-11.12)).toBe('▼ 11,1%');
      expect(formatChangePercent(0)).toBe('= 0,0%');
      expect(formatChangePercent(null)).toBeNull();
      expect(formatChangePercent(undefined)).toBeNull();
    });

    it('changePercentAriaLabel', () => {
      const previous = { year: 2026, month: 11 };
      expect(changePercentAriaLabel(-11.12, previous)).toBe('Queda de 11,1% em relação a nov/2026');
      expect(changePercentAriaLabel(4.2, previous)).toBe('Aumento de 4,2% em relação a nov/2026');
      expect(changePercentAriaLabel(0, previous)).toBe('Sem variação em relação a nov/2026');
      expect(changePercentAriaLabel(null, previous)).toBeNull();
      expect(changePercentAriaLabel(undefined, previous)).toBeNull();
    });
  });
});
