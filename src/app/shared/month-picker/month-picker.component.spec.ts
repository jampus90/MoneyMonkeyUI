import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MonthPickerComponent } from './month-picker.component';
import { YearMonth } from '../../core/utils/month';

describe('MonthPickerComponent (FE-2 criterio 8)', () => {
  let fixture: ComponentFixture<MonthPickerComponent>;
  let emitted: YearMonth[];

  function setup(value: YearMonth, max?: YearMonth): HTMLElement {
    fixture = TestBed.createComponent(MonthPickerComponent);
    fixture.componentRef.setInput('value', value);
    if (max) {
      fixture.componentRef.setInput('max', max);
    }
    emitted = [];
    fixture.componentInstance.valueChange.subscribe((v) => emitted.push(v));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const previousButton = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button[aria-label="Mês anterior"]')!;
  const nextButton = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button[aria-label="Próximo mês"]')!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MonthPickerComponent] }).compileComponents();
  });

  it('renderiza anterior, rotulo com aria-live e proximo, nesta ordem', () => {
    const el = setup({ year: 2026, month: 12 }, { year: 2026, month: 12 });

    const children = Array.from(el.querySelectorAll('button, .month-picker__label'));
    expect(children.length).toBe(3);
    expect(children[0]).toBe(previousButton(el));
    expect(children[1].classList).toContain('month-picker__label');
    expect(children[2]).toBe(nextButton(el));

    const label = el.querySelector('.month-picker__label')!;
    expect(label.textContent?.trim()).toBe('dezembro de 2026');
    expect(label.getAttribute('aria-live')).toBe('polite');
  });

  it('no mes maximo, "Próximo mês" fica desabilitado e "Mês anterior" emite o mes anterior uma vez', () => {
    const el = setup({ year: 2026, month: 12 }, { year: 2026, month: 12 });

    expect(nextButton(el).disabled).toBeTrue();
    expect(previousButton(el).disabled).toBeFalse();

    previousButton(el).click();

    expect(emitted).toEqual([{ year: 2026, month: 11 }]);
  });

  it('abaixo do maximo, "Próximo mês" emite o mes seguinte', () => {
    const el = setup({ year: 2026, month: 11 }, { year: 2026, month: 12 });

    expect(nextButton(el).disabled).toBeFalse();
    nextButton(el).click();

    expect(emitted).toEqual([{ year: 2026, month: 12 }]);
  });

  it('sem max, "Próximo mês" nunca fica desabilitado (vira o ano)', () => {
    const el = setup({ year: 2030, month: 12 });

    expect(nextButton(el).disabled).toBeFalse();
    nextButton(el).click();

    expect(emitted).toEqual([{ year: 2031, month: 1 }]);
  });

  it('nao guarda estado: o rotulo so muda quando value muda', () => {
    const el = setup({ year: 2026, month: 12 }, { year: 2026, month: 12 });

    previousButton(el).click();
    fixture.detectChanges();
    expect(el.querySelector('.month-picker__label')?.textContent?.trim()).toBe('dezembro de 2026');

    fixture.componentRef.setInput('value', { year: 2026, month: 11 });
    fixture.detectChanges();
    expect(el.querySelector('.month-picker__label')?.textContent?.trim()).toBe('novembro de 2026');
  });
  it('FE-5 criterio 25 (QA-07): as setas tem alvo de no minimo 44x44 px', () => {
    const el = setup({ year: 2026, month: 11 }, { year: 2026, month: 12 });
    expect(el.isConnected).toBeTrue();

    for (const button of [previousButton(el), nextButton(el)]) {
      const rect = button.getBoundingClientRect();
      expect(rect.width).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeGreaterThanOrEqual(44);
    }
  });
});
