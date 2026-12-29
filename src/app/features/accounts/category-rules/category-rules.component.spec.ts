import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';

import { CategoryRulesComponent } from './category-rules.component';
import { environment } from '../../../../environments/environment';
import { TransactionType } from '../../../core/models/enums.model';
import { CategoryRuleResponse, CategoryRuleResponseList } from '../../../core/models/open-finance.model';
import { CategoryResponseList } from '../../../core/models/category.model';

const RULES_URL = `${environment.apiBaseUrl}/api/open-finance/category-rules`;
const CATEGORY_URL = `${environment.apiBaseUrl}/api/category`;
const norm = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

function rule(overrides: Partial<CategoryRuleResponse>): CategoryRuleResponse {
  return {
    categoryRuleId: 1,
    pattern: null,
    externalCategory: null,
    categoryId: 3,
    createdAt: '2026-12-28T10:00:00Z',
    ...overrides
  };
}

const RULES: CategoryRuleResponseList = {
  categoryRuleResponses: [
    rule({ categoryRuleId: 1, pattern: 'ifood', categoryId: 3 }),
    rule({ categoryRuleId: 2, externalCategory: 'Groceries', categoryId: 5 }),
    rule({ categoryRuleId: 3, pattern: 'uber', externalCategory: 'Taxi and ride-hailing', categoryId: 4 })
  ]
};

const CATEGORIES: CategoryResponseList = {
  categoryResponses: [
    { categoryId: 3, name: 'Alimentação', type: TransactionType.Saida },
    { categoryId: 4, name: 'Transporte', type: TransactionType.Saida },
    { categoryId: 5, name: 'Mercado', type: TransactionType.Saida },
    { categoryId: 6, name: 'Salário', type: TransactionType.Entrada }
  ]
};

describe('CategoryRulesComponent (FE-3, secao F)', () => {
  let fixture: ComponentFixture<CategoryRulesComponent>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CategoryRulesComponent],
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  const el = (): HTMLElement => fixture.nativeElement;
  const q = (s: string) => el().querySelector(s) as HTMLElement | null;
  const qa = (s: string) => Array.from(el().querySelectorAll(s)) as HTMLElement[];
  const button = (root: HTMLElement, text: string) =>
    Array.from(root.querySelectorAll('button')).find((b) => norm(b.textContent) === text) as HTMLButtonElement | undefined;
  const newRuleButton = () => button(el(), '+ Nova regra')!;
  const input = (id: string) => q(`#${id}`) as HTMLInputElement;
  const select = () => q('#rule-category') as HTMLSelectElement;
  const type = (id: string, value: string) => {
    const i = input(id);
    i.value = value;
    i.dispatchEvent(new Event('input'));
  };
  const chooseCategory = (index: number) => {
    select().selectedIndex = index;
    select().dispatchEvent(new Event('change'));
  };
  const submit = () => {
    (q('#category-rule-form form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };
  const httpError = (req: TestRequest, status: number) =>
    status === 0 ? req.error(new ProgressEvent('error')) : req.flush({ message: 'x' }, { status, statusText: 'Error' });

  function create(rules: CategoryRuleResponseList = RULES, categories: CategoryResponseList | 'error' = CATEGORIES): void {
    fixture = TestBed.createComponent(CategoryRulesComponent);
    fixture.detectChanges();
    httpMock.expectOne({ method: 'GET', url: RULES_URL }).flush(rules);
    const catReq = httpMock.expectOne({ method: 'GET', url: CATEGORY_URL });
    if (categories === 'error') httpError(catReq, 500);
    else catReq.flush(categories);
    fixture.detectChanges();
  }

  function openForm(): void {
    newRuleButton().click();
    fixture.detectChanges();
  }

  it('criterio 34: textos das regras na ordem recebida', () => {
    create();
    expect(qa('.rule__text').map((r) => norm(r.textContent))).toEqual([
      'Descrição contém “ifood” → Alimentação',
      'Categoria do banco é “Groceries” → Mercado',
      'Descrição contém “uber” e categoria do banco é “Taxi and ride-hailing” → Transporte'
    ]);
  });

  it('criterio 34: categoryId sem categoria correspondente -> "Categoria não encontrada"', () => {
    create({ categoryRuleResponses: [rule({ pattern: 'x', categoryId: 99 })] });
    expect(norm(q('.rule__text')?.textContent)).toBe('Descrição contém “x” → Categoria não encontrada');
  });

  it('criterio 35: texto explicativo sobre o alcance das regras', () => {
    create();
    expect(norm(el().textContent)).toContain(
      'As regras valem só para transações importadas a partir de agora. Elas não mudam transações que já estão no app.'
    );
  });

  it('criterio 36: "+ Nova regra" abre o painel com os campos e foca "Descrição contém"', () => {
    create();
    const btn = newRuleButton();
    expect(btn.getAttribute('type')).toBe('button');
    expect(btn.getAttribute('aria-controls')).toBe('category-rule-form');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(q('#category-rule-form')).toBeNull();

    openForm();
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    const panel = q('#category-rule-form')!;
    expect(norm(panel.querySelector('label[for="rule-pattern"]')?.textContent)).toBe('Descrição contém');
    expect(input('rule-pattern').getAttribute('maxlength')).toBe('100');
    expect(norm(panel.querySelector('label[for="rule-external-category"]')?.textContent)).toBe('Categoria do banco');
    expect(input('rule-external-category').getAttribute('maxlength')).toBe('100');
    expect(norm(panel.textContent)).toContain('Ex.: Groceries, Eating out — como o banco classifica a transação.');
    expect(norm(panel.querySelector('label[for="rule-category"]')?.textContent)).toBe('Categoria');
    expect(Array.from(select().options).map((o) => norm(o.textContent))).toEqual([
      'Selecione',
      'Alimentação (Saída)',
      'Transporte (Saída)',
      'Mercado (Saída)',
      'Salário (Entrada)'
    ]);
    expect(button(panel, 'Cancelar')).toBeDefined();
    expect(button(panel, 'Salvar regra')?.getAttribute('type')).toBe('submit');
    expect(document.activeElement).toBe(input('rule-pattern'));
  });

  it('criterio 36: Cancelar fecha o painel e devolve o foco', () => {
    create();
    openForm();
    button(q('#category-rule-form')!, 'Cancelar')!.click();
    fixture.detectChanges();
    expect(q('#category-rule-form')).toBeNull();
    expect(document.activeElement).toBe(newRuleButton());
  });

  it('criterio 37: sem criterio (vazio ou so espacos) nao envia e mostra a mensagem', () => {
    create();
    openForm();
    type('rule-pattern', '   ');
    chooseCategory(1);
    submit();
    httpMock.expectNone({ method: 'POST', url: RULES_URL });
    expect(norm(q('#category-rule-form')?.textContent)).toContain('Informe um trecho da descrição ou uma categoria do banco.');
  });

  it('criterio 37: sem categoria -> "Categoria é obrigatória"', () => {
    create();
    openForm();
    type('rule-pattern', 'ifood');
    submit();
    httpMock.expectNone({ method: 'POST', url: RULES_URL });
    expect(norm(q('#category-rule-form')?.textContent)).toContain('Categoria é obrigatória');
  });

  it('criterio 37: mais de 100 caracteres -> "Máximo de 100 caracteres" no campo', () => {
    create();
    openForm();
    type('rule-external-category', 'a'.repeat(101));
    chooseCategory(1);
    submit();
    httpMock.expectNone({ method: 'POST', url: RULES_URL });
    const field = input('rule-external-category').closest('.field') as HTMLElement;
    expect(norm(field.textContent)).toContain('Máximo de 100 caracteres');
  });

  it('criterio 38: envia corpo aparado sem campo vazio; sucesso vai pro fim, fecha e devolve o foco', () => {
    create();
    openForm();
    type('rule-pattern', '  iFood ');
    chooseCategory(1);
    submit();
    const req = httpMock.expectOne({ method: 'POST', url: RULES_URL });
    expect(req.request.body).toEqual({ pattern: 'iFood', categoryId: 3 });
    req.flush(rule({ categoryRuleId: 9, pattern: 'iFood', categoryId: 3 }));
    fixture.detectChanges();

    const texts = qa('.rule__text').map((r) => norm(r.textContent));
    expect(texts.length).toBe(4);
    expect(texts[3]).toBe('Descrição contém “iFood” → Alimentação');
    expect(q('#category-rule-form')).toBeNull();
    expect(document.activeElement).toBe(newRuleButton());

    openForm();
    expect(input('rule-pattern').value).toBe('');
    expect(select().selectedIndex).toBe(0);
  });

  it('criterio 38: envia so externalCategory quando pattern vazio', () => {
    create();
    openForm();
    type('rule-external-category', ' Groceries ');
    chooseCategory(3);
    submit();
    const req = httpMock.expectOne({ method: 'POST', url: RULES_URL });
    expect(req.request.body).toEqual({ externalCategory: 'Groceries', categoryId: 5 });
    req.flush(rule({ categoryRuleId: 9, externalCategory: 'Groceries', categoryId: 5 }));
  });

  it('criterio 38: 400 mostra alerta e mantem o painel com os valores', () => {
    create();
    openForm();
    type('rule-pattern', 'ifood');
    chooseCategory(1);
    submit();
    httpError(httpMock.expectOne({ method: 'POST', url: RULES_URL }), 400);
    fixture.detectChanges();
    expect(norm(q('#category-rule-form [role="alert"]')?.textContent)).toBe(
      'Não foi possível salvar a regra. Verifique os dados informados.'
    );
    expect(input('rule-pattern').value).toBe('ifood');
  });

  it('criterio 38: rede -> "Erro de conexão. Tente novamente."', () => {
    create();
    openForm();
    type('rule-pattern', 'ifood');
    chooseCategory(1);
    submit();
    httpError(httpMock.expectOne({ method: 'POST', url: RULES_URL }), 0);
    fixture.detectChanges();
    expect(norm(q('#category-rule-form [role="alert"]')?.textContent)).toBe('Erro de conexão. Tente novamente.');
  });

  it('criterio 39: Remover tem aria-label e remove sem confirmacao (204)', () => {
    const confirmSpy = spyOn(window, 'confirm');
    create();
    const btn = button(qa('.rule')[0], 'Remover')!;
    expect(btn.getAttribute('aria-label')).toBe('Remover regra: Descrição contém “ifood” → Alimentação');
    btn.click();
    const req = httpMock.expectOne({ method: 'DELETE', url: `${RULES_URL}/1` });
    req.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(qa('.rule').length).toBe(2);
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('criterio 39: 404 tambem remove; outro erro mantem e alerta', () => {
    create();
    button(qa('.rule')[0], 'Remover')!.click();
    httpError(httpMock.expectOne({ method: 'DELETE', url: `${RULES_URL}/1` }), 404);
    fixture.detectChanges();
    expect(qa('.rule').length).toBe(2);

    button(qa('.rule')[0], 'Remover')!.click();
    httpError(httpMock.expectOne({ method: 'DELETE', url: `${RULES_URL}/2` }), 500);
    fixture.detectChanges();
    expect(qa('.rule').length).toBe(2);
    expect(norm(qa('.rule')[0].querySelector('[role="alert"]')?.textContent)).toBe('Não foi possível remover a regra.');
  });

  it('criterio 40: vazio', () => {
    create({ categoryRuleResponses: [] });
    expect(norm(q('.empty-state')?.textContent)).toBe(
      'Nenhuma regra criada. Transações importadas sem regra ficam como “Sem categoria”.'
    );
  });

  it('criterio 40: carregando e erro com "Tentar novamente" que refaz so GET category-rules', () => {
    fixture = TestBed.createComponent(CategoryRulesComponent);
    fixture.detectChanges();
    expect(norm(q('.loading-state')?.textContent)).toBe('Carregando...');
    httpError(httpMock.expectOne({ method: 'GET', url: RULES_URL }), 500);
    httpMock.expectOne({ method: 'GET', url: CATEGORY_URL }).flush(CATEGORIES);
    fixture.detectChanges();
    expect(norm(q('[role="alert"]')?.textContent)).toBe('Não foi possível carregar as regras.');
    button(el(), 'Tentar novamente')!.click();
    fixture.detectChanges();
    httpMock.expectOne({ method: 'GET', url: RULES_URL }).flush(RULES);
    fixture.detectChanges();
    expect(qa('.rule').length).toBe(3);
  });

  it('criterio 40: falha em GET /api/category e silenciosa (fallback e select so com "Selecione")', () => {
    create(RULES, 'error');
    expect(q('[role="alert"]')).toBeNull();
    expect(norm(q('.rule__text')?.textContent)).toBe('Descrição contém “ifood” → Categoria não encontrada');
    openForm();
    expect(Array.from(select().options).map((o) => norm(o.textContent))).toEqual(['Selecione']);
  });

  // ---------------------------------------------------------------- FE-5 (QA-04, D5): foco ao remover
  describe('FE-5: foco apos remover regra', () => {
    const TWO_RULES: CategoryRuleResponseList = { categoryRuleResponses: RULES.categoryRuleResponses.slice(0, 2) };
    const removeButtons = () => qa('.rule__remove') as HTMLButtonElement[];
    const removeButtonOf = (id: number) => {
      const index = currentIds().indexOf(id);
      return removeButtons()[index];
    };
    const currentIds = () => fixture.componentInstance.rules!.map((r) => r.categoryRuleId);
    const deleteReq = (id: number) => httpMock.expectOne({ method: 'DELETE', url: `${RULES_URL}/${id}` });

    function clickRemove(id: number): void {
      const target = removeButtonOf(id);
      target.focus();
      target.click();
      fixture.detectChanges();
    }

    it('criterio 15: remover B (204) entre A, B e C foca o "Remover" de C', () => {
      create();
      clickRemove(2);
      deleteReq(2).flush(null, { status: 204, statusText: 'No Content' });
      fixture.detectChanges();

      expect(currentIds()).toEqual([1, 3]);
      expect(document.activeElement).toBe(removeButtonOf(3));
    });

    it('criterio 16: remover a ultima (204) foca a anterior; remover a unica (404) foca "+ Nova regra"', () => {
      create(TWO_RULES);
      clickRemove(2);
      deleteReq(2).flush(null, { status: 204, statusText: 'No Content' });
      fixture.detectChanges();
      expect(document.activeElement).toBe(removeButtonOf(1));

      clickRemove(1);
      httpError(deleteReq(1), 404);
      fixture.detectChanges();

      expect(q('.empty-state')).not.toBeNull();
      expect(document.activeElement).toBe(q('.rules__new'));
    });

    it('criterio 17: erro 500 mantem a regra e o foco no proprio "Remover"', () => {
      create();
      clickRemove(2);
      httpError(deleteReq(2), 500);
      fixture.detectChanges();

      expect(currentIds()).toEqual([1, 2, 3]);
      expect(document.activeElement).toBe(removeButtonOf(2));
    });

    it('caso de borda: duas remocoes em andamento; o foco e calculado com a lista apos a que terminou', () => {
      create();
      clickRemove(1);
      clickRemove(2);

      deleteReq(2).flush(null, { status: 204, statusText: 'No Content' });
      fixture.detectChanges();
      expect(currentIds()).toEqual([1, 3]);
      expect(document.activeElement).toBe(removeButtonOf(3));

      deleteReq(1).flush(null, { status: 204, statusText: 'No Content' });
      fixture.detectChanges();
      expect(currentIds()).toEqual([3]);
      expect(document.activeElement).toBe(removeButtonOf(3));
    });
  });
});
