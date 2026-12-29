import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';

import { CategoryBarsComponent } from './category-bars.component';
import { CategorySpendingResponse } from '../../../core/models/report.model';
import { TransactionType } from '../../../core/models/enums.model';

registerLocaleData(localePt);

const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

const CATEGORY_BARS_SAMPLE: CategorySpendingResponse[] = [
  { categoryId: 1, categoryName: 'Moradia', value: 2200, percentage: 35.31, transactionCount: 2 },
  { categoryId: 2, categoryName: 'Mercado', value: 1100, percentage: 17.65, transactionCount: 9 },
  { categoryId: null, categoryName: 'Sem categoria', value: 412.3, percentage: 6.62, transactionCount: 4 }
];

describe('CategoryBarsComponent (FE-2 criterio 9)', () => {
  let fixture: ComponentFixture<CategoryBarsComponent>;

  function render(categories: CategorySpendingResponse[], type: TransactionType, limit?: number): HTMLElement {
    fixture = TestBed.createComponent(CategoryBarsComponent);
    fixture.componentRef.setInput('categories', categories);
    fixture.componentRef.setInput('type', type);
    if (limit != null) {
      fixture.componentRef.setInput('limit', limit);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const fills = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('.category-bars__fill'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryBarsComponent],
      providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }]
    }).compileComponents();
  });

  it('renderiza um <li> por categoria na ordem recebida, com nome, valor BRL e percentual', () => {
    const el = render(CATEGORY_BARS_SAMPLE, TransactionType.Saida);

    const items = Array.from(el.querySelectorAll('ul.category-bars > li'));
    expect(items.length).toBe(3);
    expect(norm(items[0].textContent)).toContain('Moradia');
    expect(norm(items[0].textContent)).toContain('R$ 2.200,00');
    expect(norm(items[0].textContent)).toContain('35,3%');
    expect(norm(items[1].textContent)).toContain('Mercado');
    expect(norm(items[2].textContent)).toContain('Sem categoria');
    expect(norm(items[2].textContent)).toContain('R$ 412,30');
    expect(norm(items[2].textContent)).toContain('6,6%');
  });

  it('largura relativa a maior categoria (2 casas) e cores por tipo/sem categoria', () => {
    const el = render(CATEGORY_BARS_SAMPLE, TransactionType.Saida);

    expect(fills(el).map((f) => f.style.width)).toEqual(['100%', '50%', '18.74%']);
    expect(fills(el)[0].classList).toContain('category-bars__fill--expense');
    expect(fills(el)[1].classList).toContain('category-bars__fill--expense');
    expect(fills(el)[2].classList).toContain('category-bars__fill--uncategorized');
    expect(fills(el)[2].classList).not.toContain('category-bars__fill--expense');
  });

  it('barra decorativa: a fill ou o trilho que a contem tem aria-hidden="true"', () => {
    const el = render(CATEGORY_BARS_SAMPLE, TransactionType.Saida);

    for (const fill of fills(el)) {
      expect(fill.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });

  it('type = Entrada usa --income', () => {
    const el = render(CATEGORY_BARS_SAMPLE.slice(0, 2), TransactionType.Entrada);

    expect(fills(el).every((f) => f.classList.contains('category-bars__fill--income'))).toBeTrue();
  });

  it('limit = 2 renderiza so os 2 primeiros', () => {
    const el = render(CATEGORY_BARS_SAMPLE, TransactionType.Saida, 2);

    expect(el.querySelectorAll('ul.category-bars > li').length).toBe(2);
  });

  it('maior valor 0 -> largura 0% e texto R$ 0,00', () => {
    const el = render(
      [{ categoryId: 3, categoryName: 'Lazer', value: 0, percentage: 0, transactionCount: 1 }],
      TransactionType.Saida
    );

    expect(fills(el)[0].style.width).toBe('0%');
    expect(norm(el.textContent)).toContain('R$ 0,00');
  });
});
