import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError, Subject } from 'rxjs';

import { CategoriesComponent } from './categories.component';
import { CategoryService } from '../../core/services/category.service';
import { CategoryResponse } from '../../core/models/category.model';
import { TransactionType } from '../../core/models/enums.model';

describe('CategoriesComponent', () => {
  let fixture: ComponentFixture<CategoriesComponent>;
  let component: CategoriesComponent;
  let categoryServiceSpy: jasmine.SpyObj<CategoryService>;

  const salaryCategory: CategoryResponse = {
    categoryId: 1,
    name: 'Salário',
    type: TransactionType.Entrada
  };

  const marketCategory: CategoryResponse = {
    categoryId: 2,
    name: 'Mercado',
    type: TransactionType.Saida
  };

  function setupWithList(response: CategoryResponse[]) {
    categoryServiceSpy.getAll.and.returnValue(of({ categoryResponses: response }));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    categoryServiceSpy = jasmine.createSpyObj('CategoryService', ['getAll', 'create']);
    categoryServiceSpy.getAll.and.returnValue(of({ categoryResponses: [] }));

    await TestBed.configureTestingModule({
      imports: [CategoriesComponent],
      providers: [{ provide: CategoryService, useValue: categoryServiceSpy }]
    }).compileComponents();

    fixture = TestBed.createComponent(CategoriesComponent);
    component = fixture.componentInstance;
  });

  function rowsText(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.category-item')).map(
      (el) => (el as HTMLElement).textContent ?? ''
    );
  }

  function newButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.categories-list__new');
  }

  function panel(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.category-form');
  }

  // UX-11: o formulario e sob demanda; abre pelo botao do cabecalho.
  function openPanel(): void {
    newButton().click();
    fixture.detectChanges();
  }

  function fillRequiredFields(name: string, type: TransactionType | null): void {
    if (!panel()) {
      openPanel();
    }
    component.form.controls.name.setValue(name);
    component.form.controls.type.setValue(type);
  }

  function submitCreateForm(): void {
    component.onSubmit();
    fixture.detectChanges();
  }

  it('deve criar o componente', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  // --- Listagem ---

  it('criterio 1: listagem com sucesso renderiza uma linha por CategoryResponse com nome e indicacao de tipo', () => {
    setupWithList([salaryCategory, marketCategory]);

    expect(categoryServiceSpy.getAll).toHaveBeenCalled();
    expect(component.categories).toEqual([salaryCategory, marketCategory]);

    const rows = rowsText();
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain('Salário');
    expect(rows[0]).toContain('Entrada');
    expect(rows[1]).toContain('Mercado');
    expect(rows[1]).toContain('Saída');
  });

  it('criterio 2: estado vazio exibe mensagem dedicada, sem linhas e sem erro', () => {
    setupWithList([]);

    expect(component.categories).toEqual([]);
    expect(rowsText().length).toBe(0);
    expect(component.listError).toBeNull();

    const emptyState = fixture.nativeElement.querySelector('.empty-state');
    expect(emptyState).toBeTruthy();
    expect(emptyState.textContent).toContain('Nenhuma categoria cadastrada');
  });

  it('criterio 3: erro de rede ao carregar exibe mensagem de erro distinta do estado vazio', () => {
    categoryServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fixture.detectChanges();

    expect(component.listError).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeFalsy();
    expect(rowsText().length).toBe(0);

    const listErrorEl = fixture.nativeElement.querySelector('.list-error');
    expect(listErrorEl).toBeTruthy();
  });

  // --- UX-1: Loading state ---

  it('UX-1 criterio 1: exibe indicador de carregamento enquanto isLoadingList=true e lista vazia', () => {
    const subject = new Subject<{ categoryResponses: CategoryResponse[] }>();
    categoryServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();

    expect(component.isLoadingList).toBeTrue();
    expect(component.categories.length).toBe(0);

    const loadingEl = fixture.nativeElement.querySelector('.loading-state');
    expect(loadingEl).toBeTruthy();
    expect(loadingEl.textContent).toContain('Carregando');
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.list-error')).toBeFalsy();
    expect(rowsText().length).toBe(0);
  });

  it('UX-1 criterio 2: indicador de carregamento desaparece quando a lista carrega com itens', () => {
    const subject = new Subject<{ categoryResponses: CategoryResponse[] }>();
    categoryServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();

    subject.next({ categoryResponses: [salaryCategory, marketCategory] });
    subject.complete();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state')).toBeFalsy();
    expect(rowsText().length).toBe(2);
  });

  it('UX-1 criterio 3: indicador de carregamento desaparece quando a lista carrega vazia (estado vazio real)', () => {
    const subject = new Subject<{ categoryResponses: CategoryResponse[] }>();
    categoryServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();

    subject.next({ categoryResponses: [] });
    subject.complete();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state')).toBeFalsy();
    const emptyState = fixture.nativeElement.querySelector('.empty-state');
    expect(emptyState).toBeTruthy();
  });

  it('UX-1 criterio 4: indicador de carregamento desaparece quando ocorre erro ao carregar', () => {
    const subject = new Subject<{ categoryResponses: CategoryResponse[] }>();
    categoryServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();

    subject.error(new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.list-error')).toBeTruthy();
  });

  it('UX-1 caso de borda: ordem de precedencia - loading tem prioridade sobre erro no template, mesmo que ambos estejam truthy simultaneamente', () => {
    // Este cenario nao ocorre na implementacao atual de loadCategories() (isLoadingList e listError
    // nunca sao truthy ao mesmo tempo), mas a spec exige que a ordem de checagem no template coloque
    // isLoadingList antes de listError para ser a prova de futuras mudancas no componente.
    fixture.detectChanges();

    component.isLoadingList = true;
    component.listError = 'Erro forcado para teste de precedencia';
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.list-error')).toBeFalsy();
  });

  // --- Criacao ---

  it('criterio 4: criacao com sucesso envia CategoryRequest com type numerico, atualiza listagem e reseta formulario', () => {
    fixture.detectChanges();
    categoryServiceSpy.create.and.returnValue(of(salaryCategory));

    fillRequiredFields('Salário', TransactionType.Entrada);
    submitCreateForm();

    expect(categoryServiceSpy.create).toHaveBeenCalledWith({
      name: 'Salário',
      type: TransactionType.Entrada
    });
    const sentPayload = categoryServiceSpy.create.calls.mostRecent().args[0];
    expect(typeof sentPayload.type).toBe('number');

    expect(component.categories).toContain(salaryCategory);
    expect(component.createError).toBeNull();
    expect(component.form.controls.name.value).toBe('');
    expect(component.form.controls.type.value).toBeNull();
  });

  it('criterio 5: name vazio bloqueia envio e marca campo obrigatorio', () => {
    fixture.detectChanges();
    fillRequiredFields('', TransactionType.Entrada);

    submitCreateForm();

    expect(categoryServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.name.hasError('required')).toBeTrue();
  });

  it('criterio 6: name acima de 50 caracteres bloqueia envio e indica excesso de limite', () => {
    fixture.detectChanges();
    const longName = 'a'.repeat(51);
    fillRequiredFields(longName, TransactionType.Entrada);

    submitCreateForm();

    expect(categoryServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.name.hasError('maxlength')).toBeTrue();
  });

  it('criterio 7: type nao selecionado bloqueia envio e marca campo obrigatorio', () => {
    fixture.detectChanges();
    fillRequiredFields('Salário', null);

    submitCreateForm();

    expect(categoryServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.type.hasError('required')).toBeTrue();
  });

  it('criterio 8: erro 400 ao criar exibe mensagem generica, mantem formulario preenchido e nao adiciona a listagem', () => {
    fixture.detectChanges();
    categoryServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );

    fillRequiredFields('Salário', TransactionType.Entrada);
    submitCreateForm();

    expect(component.createError).toBeTruthy();
    expect(component.form.controls.name.value).toBe('Salário');
    expect(component.form.controls.type.value).toBe(TransactionType.Entrada);
    expect(component.categories.length).toBe(0);
  });

  it('criterio 9: erro de rede ao criar exibe mensagem de conexao distinta do erro 400 e mantem formulario', () => {
    fixture.detectChanges();
    categoryServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fillRequiredFields('Salário', TransactionType.Entrada);
    submitCreateForm();
    const networkErrorMessage = component.createError;

    categoryServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );
    submitCreateForm();
    const badRequestMessage = component.createError;

    expect(networkErrorMessage).toBeTruthy();
    expect(networkErrorMessage).not.toBe(badRequestMessage);
    expect(component.form.controls.name.value).toBe('Salário');
    expect(component.categories.length).toBe(0);
  });

  it('caso de borda: campo "type" oferece exatamente os valores do contrato (Entrada=0, Saida=1), na ordem certa', () => {
    fixture.detectChanges();
    openPanel();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#type');
    expect(select.tagName).toBe('SELECT');
    expect(component.transactionTypes).toEqual([TransactionType.Entrada, TransactionType.Saida]);

    const labels = Array.from(select.options).map((o) => o.textContent?.trim());
    expect(labels).toEqual(['Selecione', 'Entrada', 'Saída']);
  });

  it('caso de borda: categoryId e tratado como numero, nao string, no trackBy/renderizacao', () => {
    setupWithList([salaryCategory]);

    expect(typeof component.categories[0].categoryId).toBe('number');
  });
  // --- UX-9: Polimento geral ---

  it('UX-9 criterio 18: opcao "Selecione" do #type esta desabilitada e selecionada enquanto o controle vale null', () => {
    fixture.detectChanges();
    openPanel();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#type');
    const placeholder = select.options[0];
    expect(placeholder.textContent?.trim()).toBe('Selecione');
    expect(placeholder.disabled).toBeTrue();
    expect(component.form.controls.type.value).toBeNull();
    expect(select.selectedIndex).toBe(0);
  });

  it('UX-9 criterio 19: submeter sem tipo nao faz POST e exibe "Tipo é obrigatório"', () => {
    fixture.detectChanges();
    fillRequiredFields('Mercado', null);

    submitCreateForm();

    expect(categoryServiceSpy.create).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Tipo é obrigatório');
  });

  it('UX-9 criterio 21: tipo da categoria e exibido como pill com cores por tipo', () => {
    setupWithList([salaryCategory, marketCategory]);

    const pills: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.category-item__type'));
    expect(pills.length).toBe(2);

    expect(pills[0].textContent?.trim()).toBe('Entrada');
    expect(pills[0].classList).toContain('category-item__type--positive');
    expect(pills[1].textContent?.trim()).toBe('Saída');
    expect(pills[1].classList).toContain('category-item__type--negative');

    for (const pill of pills) {
      const style = getComputedStyle(pill);
      expect(style.display).toBe('inline-block');
      expect(style.fontSize).toBe('14px'); // UX-11 criterio 28 (substitui os 12px do UX-9)
      expect(style.fontWeight).toBe('600');
      expect(parseFloat(style.borderTopLeftRadius)).toBeGreaterThanOrEqual(999);
    }

    expect(getComputedStyle(pills[0]).backgroundColor).toBe('rgb(220, 235, 200)');
    expect(getComputedStyle(pills[1]).backgroundColor).toBe('rgb(246, 225, 218)');
  });

  it('UX-9 criterio 22: divisorias entre categorias, exceto apos a ultima', () => {
    setupWithList([salaryCategory, marketCategory, { categoryId: 3, name: 'Lazer', type: TransactionType.Saida }]);

    const items: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.category-item'));
    expect(items.length).toBe(3);
    expect(getComputedStyle(items[0]).borderBottomStyle).toBe('solid');
    expect(getComputedStyle(items[1]).borderBottomStyle).toBe('solid');
    expect(getComputedStyle(items[2]).borderBottomStyle).toBe('none');
  });

  // --- UX-11: formulario sob demanda (painel inline) ---

  describe('UX-11', () => {
    function nameInput(): HTMLInputElement {
      return fixture.nativeElement.querySelector('#name');
    }

    function typeSelect(): HTMLSelectElement {
      return fixture.nativeElement.querySelector('#type');
    }

    function typeInto(input: HTMLInputElement, value: string): void {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    function expectPanelRightAfterHeader(): void {
      const form = panel();
      expect(form).toBeTruthy();
      expect(form!.previousElementSibling?.classList).toContain('categories-list__header');
      expect(document.activeElement).toBe(nameInput());
    }

    it('criterio 1: formulario fechado por padrao e botao do cabecalho com atributos de acessibilidade', () => {
      setupWithList([salaryCategory]);

      expect(panel()).toBeNull();
      const button = fixture.nativeElement.querySelector('.categories-list__header .categories-list__new') as HTMLButtonElement;
      expect(button).toBeTruthy();
      expect(button.getAttribute('type')).toBe('button');
      expect(button.textContent?.trim()).toBe('+ Nova categoria');
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.getAttribute('aria-controls')).toBe('category-form');
    });

    it('criterio 2: clicar no botao abre o painel logo apos o cabecalho e foca #name', () => {
      setupWithList([salaryCategory]);

      openPanel();

      const form = panel()!;
      expect(form.id).toBe('category-form');
      expect(form.closest('.categories-list')).toBeTruthy();
      expectPanelRightAfterHeader();
      expect(newButton()).toBeTruthy();
      expect(newButton().disabled).toBeFalse();
      expect(newButton().getAttribute('aria-expanded')).toBe('true');
      expect(form.querySelector('h2')?.textContent?.trim()).toBe('Nova categoria');
    });

    it('criterio 3: clicar de novo com o painel aberto nao reseta e foca #name', () => {
      setupWithList([]);
      openPanel();
      typeInto(nameInput(), 'Rascunho');
      newButton().focus();

      openPanel();

      expect(fixture.nativeElement.querySelectorAll('.category-form').length).toBe(1);
      expect(nameInput().value).toBe('Rascunho');
      expect(component.form.controls.name.value).toBe('Rascunho');
      expect(document.activeElement).toBe(nameInput());
    });

    it('criterio 4: Cancelar fecha sem POST, devolve o foco ao botao e reabre com valores iniciais', () => {
      setupWithList([]);
      openPanel();
      typeInto(nameInput(), 'Mercado');
      component.form.controls.type.setValue(TransactionType.Saida);
      component.createError = 'erro anterior';
      fixture.detectChanges();

      const cancel = fixture.nativeElement.querySelector('.category-form__cancel') as HTMLButtonElement;
      expect(cancel.getAttribute('type')).toBe('button');
      cancel.click();
      fixture.detectChanges();

      expect(panel()).toBeNull();
      expect(categoryServiceSpy.create).not.toHaveBeenCalled();
      expect(component.createError).toBeNull();
      expect(document.activeElement).toBe(newButton());
      expect(newButton().getAttribute('aria-expanded')).toBe('false');

      openPanel();
      expect(nameInput().value).toBe('');
      expect(component.form.controls.type.value).toBeNull();
      expect(typeSelect().selectedIndex).toBe(0);
      expect(typeSelect().options[typeSelect().selectedIndex].textContent?.trim()).toBe('Selecione');
    });

    it('criterio 5: sucesso adiciona no topo, fecha o painel e foca o botao', () => {
      setupWithList([salaryCategory]);
      categoryServiceSpy.create.and.returnValue(of(marketCategory));

      fillRequiredFields('Mercado', TransactionType.Saida);
      (fixture.nativeElement.querySelector('.category-form__submit') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(categoryServiceSpy.create).toHaveBeenCalledWith({ name: 'Mercado', type: TransactionType.Saida });
      expect(rowsText()[0]).toContain('Mercado');
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(newButton());
    });

    for (const status of [400, 0]) {
      it(`criterio 6: erro ${status} mantem o painel aberto com dados e alerta, sem foco no botao`, () => {
        setupWithList([]);
        categoryServiceSpy.create.and.returnValue(throwError(() => new HttpErrorResponse({ status })));

        fillRequiredFields('Mercado', TransactionType.Saida);
        nameInput().focus();
        (fixture.nativeElement.querySelector('.category-form__submit') as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(panel()).toBeTruthy();
        expect(nameInput().value).toBe('Mercado');
        expect(panel()!.querySelector('[role="alert"]')?.textContent?.trim()).toBe(component.createError!);
        expect(document.activeElement).not.toBe(newButton());
      });
    }

    it('criterio 7: painel disponivel com a lista carregando', () => {
      categoryServiceSpy.getAll.and.returnValue(new Subject<{ categoryResponses: CategoryResponse[] }>());
      fixture.detectChanges();

      openPanel();

      expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();
      expectPanelRightAfterHeader();
    });

    it('criterio 7: painel disponivel com a lista vazia', () => {
      setupWithList([]);

      openPanel();

      expect(fixture.nativeElement.querySelector('.empty-state')).toBeTruthy();
      expectPanelRightAfterHeader();
    });

    it('criterio 7: painel disponivel com erro na lista', () => {
      categoryServiceSpy.getAll.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
      fixture.detectChanges();

      openPanel();

      expect(fixture.nativeElement.querySelector('.list-error')).toBeTruthy();
      expectPanelRightAfterHeader();
    });

    it('criterio 22: estilo do painel inline (superficie, borda, raio 12px, sem sombra, sem .card)', () => {
      setupWithList([]);
      openPanel();

      const style = getComputedStyle(panel()!);
      expect(style.backgroundColor).toBe('rgb(255, 255, 255)');
      expect(style.borderTopStyle).toBe('solid');
      expect(style.borderTopLeftRadius).toBe('12px');
      expect(style.boxShadow).toBe('none');
      expect(panel()!.classList).not.toContain('card');
    });

    it('criterio 23: a pagina tem exatamente um section filho com o painel aberto', () => {
      setupWithList([]);
      openPanel();

      const page = fixture.nativeElement.querySelector('.categories-page') as HTMLElement;
      const sections = Array.from(page.children).filter((el) => el.tagName === 'SECTION');
      expect(sections.length).toBe(1);
      expect(sections[0].classList).toContain('categories-list');
    });

    it('criterio 28: pills de tipo maiores, mantendo peso, formato e cores', () => {
      setupWithList([salaryCategory, marketCategory]);

      const pills: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.category-item__type'));
      for (const pill of pills) {
        const style = getComputedStyle(pill);
        expect(style.fontSize).toBe('14px');
        expect(style.paddingTop).toBe('6px');
        expect(style.paddingLeft).toBe('14px');
        expect(style.fontWeight).toBe('600');
        expect(style.display).toBe('inline-block');
        expect(parseFloat(style.borderTopLeftRadius)).toBeGreaterThanOrEqual(999);
      }
      expect(getComputedStyle(pills[0]).color).toBe('rgb(75, 107, 48)');
      expect(getComputedStyle(pills[0]).backgroundColor).toBe('rgb(220, 235, 200)');
      expect(getComputedStyle(pills[1]).color).toBe('rgb(96, 25, 50)');
      expect(getComputedStyle(pills[1]).backgroundColor).toBe('rgb(246, 225, 218)');
    });
  });
});
