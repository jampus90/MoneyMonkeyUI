// FE-6 criterios 25-26: barras de alocacao por tipo de investimento.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';

import { AllocationBarsComponent } from './allocation-bars.component';
import { InvestmentAllocationResponse } from '../../../core/models/report.model';
import { InvestmentType } from '../../../core/models/enums.model';

registerLocaleData(localePt);

const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

function allocation(count: number): InvestmentAllocationResponse[] {
  return Array.from({ length: count }, (_, i) => ({ type: i as InvestmentType, balance: 100 * (count - i), percentage: 10 }));
}

describe('AllocationBarsComponent (FE-6)', () => {
  let fixture: ComponentFixture<AllocationBarsComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AllocationBarsComponent],
      providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }]
    });
    fixture = TestBed.createComponent(AllocationBarsComponent);
  });

  function render(items: InvestmentAllocationResponse[], limit?: number): HTMLElement {
    fixture.componentRef.setInput('allocation', items);
    if (limit !== undefined) fixture.componentRef.setInput('limit', limit);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('criterio 25: um <li> por item na ordem recebida, com rotulo, valor, % e largura = percentage', () => {
    const el = render([
      { type: InvestmentType.Previdencia, balance: 22380.4, percentage: 28.96 },
      { type: InvestmentType.RendaFixa, balance: 23642.73, percentage: 30.59 }
    ]);

    const list = el.querySelector('ul.allocation-bars')!;
    expect(list).toBeTruthy();
    const items = Array.from(list.querySelectorAll<HTMLElement>(':scope > li'));
    expect(items.length).toBe(2);

    expect(norm(items[0].querySelector('.allocation-bars__name')?.textContent)).toBe('Previdência');
    expect(norm(items[0].querySelector('.allocation-bars__value')?.textContent)).toBe('R$ 22.380,40');
    expect(norm(items[0].querySelector('.allocation-bars__percent')?.textContent)).toBe('29,0%');
    expect(norm(items[1].querySelector('.allocation-bars__name')?.textContent)).toBe('Renda fixa');

    const fill = items[0].querySelector<HTMLElement>('.allocation-bars__fill')!;
    expect(fill.style.width).toBe('28.96%');
    expect(fill.closest('[aria-hidden="true"]')).toBeTruthy();
  });

  it('criterio 25: largura limitada a 100%', () => {
    const el = render([{ type: InvestmentType.Outro, balance: 1, percentage: 100.01 }]);

    expect(el.querySelector<HTMLElement>('.allocation-bars__fill')!.style.width).toBe('100%');
  });

  it('criterio 26: limit = 3 com 5 itens mostra 3 e "e mais 2 tipos"', () => {
    const el = render(allocation(5), 3);

    expect(el.querySelectorAll('ul.allocation-bars > li').length).toBe(3);
    expect(norm(el.querySelector('.allocation-bars__more')?.textContent)).toBe('e mais 2 tipos');
  });

  it('criterio 26: singular "e mais 1 tipo"', () => {
    const el = render(allocation(4), 3);

    expect(norm(el.querySelector('.allocation-bars__more')?.textContent)).toBe('e mais 1 tipo');
  });

  it('criterio 26: sem limit mostra todos e nao tem o texto', () => {
    const el = render(allocation(5));

    expect(el.querySelectorAll('ul.allocation-bars > li').length).toBe(5);
    expect(el.querySelector('.allocation-bars__more')).toBeNull();
  });
});
