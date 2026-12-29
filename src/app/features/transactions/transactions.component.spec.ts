import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ActivatedRoute, ParamMap, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError, Subject, BehaviorSubject } from 'rxjs';

import { TransactionsComponent } from './transactions.component';
import { TransactionService } from '../../core/services/transaction.service';
import { CategoryService } from '../../core/services/category.service';
import { BankAccountService } from '../../core/services/bank-account.service';
import { TransactionResponse } from '../../core/models/transaction.model';
import { CategoryResponse, CategoryResponseList } from '../../core/models/category.model';
import { PaymentMethod, TransactionSource, TransactionType } from '../../core/models/enums.model';

registerLocaleData(localePt);

describe('TransactionsComponent', () => {
  let fixture: ComponentFixture<TransactionsComponent>;
  let component: TransactionsComponent;
  let transactionServiceSpy: jasmine.SpyObj<TransactionService>;
  let categoryServiceSpy: jasmine.SpyObj<CategoryService>;
  let bankAccountServiceSpy: jasmine.SpyObj<BankAccountService>;
  let queryParamMap$: BehaviorSubject<ParamMap>;
  let navigateSpy: jasmine.Spy;

  const salaryTx: TransactionResponse = {
    transactionId: 1,
    transactionName: 'Salário',
    value: 5000,
    type: TransactionType.Entrada,
    source: TransactionSource.Manual,
    isInternalTransfer: false
  };

  const marketTx: TransactionResponse = {
    transactionId: 2,
    transactionName: 'Mercado',
    value: 150,
    type: TransactionType.Saida,
    paymentMethod: PaymentMethod.Pix,
    categoryId: 10,
    transactionDate: '2026-08-03',
    source: TransactionSource.Manual,
    isInternalTransfer: false
  };

  // FE-4 (criterio 14): a lista agrupa por dia (data desc, "Sem data" por ultimo). Nos testes
  // que dependem da ordem [salario, mercado], o salario recebe uma data posterior a do mercado.
  const salaryTxDated: TransactionResponse = { ...salaryTx, transactionDate: '2026-08-05' };

  const alimentacaoCategory: CategoryResponse = {
    categoryId: 3,
    name: 'Alimentação',
    type: TransactionType.Saida
  };

  function setupWithList(response: TransactionResponse[]) {
    transactionServiceSpy.getAll.and.returnValue(of({ transactionResponses: response }));
    fixture.detectChanges();
  }

  function setupWithCategories(response: CategoryResponse[]) {
    categoryServiceSpy.getAll.and.returnValue(of({ categoryResponses: response }));
  }

  beforeEach(async () => {
    transactionServiceSpy = jasmine.createSpyObj('TransactionService', ['getAll', 'create']);
    transactionServiceSpy.getAll.and.returnValue(of({ transactionResponses: [] }));

    categoryServiceSpy = jasmine.createSpyObj('CategoryService', ['getAll']);
    categoryServiceSpy.getAll.and.returnValue(of({ categoryResponses: [] } as CategoryResponseList));

    // FE-4: GET /api/accounts (filtro Conta e badge de origem); falha silenciosa.
    bankAccountServiceSpy = jasmine.createSpyObj('BankAccountService', ['getAll']);
    bankAccountServiceSpy.getAll.and.returnValue(of({ bankAccountResponses: [], totalBalance: 0, creditCardBalance: 0 }));

    queryParamMap$ = new BehaviorSubject<ParamMap>(convertToParamMap({}));

    await TestBed.configureTestingModule({
      imports: [TransactionsComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParamMap$.asObservable() } },
        { provide: TransactionService, useValue: transactionServiceSpy },
        { provide: CategoryService, useValue: categoryServiceSpy },
        { provide: BankAccountService, useValue: bankAccountServiceSpy },
        { provide: LOCALE_ID, useValue: 'pt-BR' }
      ]
    }).compileComponents();

    navigateSpy = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(TransactionsComponent);
    component = fixture.componentInstance;
  });

  function rowsText(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.transaction-item')).map(
      (el) => ((el as HTMLElement).textContent ?? '').replace(/ /g, ' ')
    );
  }

  function fillRequiredFields(name: string, value: string, type: TransactionType | null): void {
    component.form.controls.transactionName.setValue(name);
    component.form.controls.value.setValue(value);
    component.form.controls.type.setValue(type);
  }

  // UX-9: o formulario de criacao fica fechado por padrao; os testes que interagem com
  // ele o abrem antes pelo botao "+ Nova transação" do cabecalho da lista.
  function openForm(): void {
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.transactions-list__new');
    button.click();
    fixture.detectChanges();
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

  it('criterio 1: listagem com sucesso renderiza uma linha por TransactionResponse com nome e valor/sinal', () => {
    setupWithList([salaryTxDated, marketTx]);

    expect(transactionServiceSpy.getAll).toHaveBeenCalled();
    expect(component.transactions).toEqual([salaryTxDated, marketTx]);

    const rows = rowsText();
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain('Salário');
    expect(rows[0]).toContain('5.000,00');
    expect(rows[0]).toContain('+');
    expect(rows[1]).toContain('Mercado');
    expect(rows[1]).toContain('150,00');
    expect(rows[1]).toContain('−');
  });

  it('criterio 2: estado vazio exibe mensagem dedicada, sem linhas e sem erro', () => {
    setupWithList([]);

    expect(component.transactions).toEqual([]);
    expect(rowsText().length).toBe(0);
    expect(component.listError).toBeNull();

    const emptyState = fixture.nativeElement.querySelector('.empty-state');
    expect(emptyState).toBeTruthy();
    // FE-4 (D1): a tela abre no mes atual; o vazio cita o mes.
    expect(emptyState.textContent).toContain('Nenhuma transação em ');
  });

  it('criterio 3: erro de rede ao carregar exibe mensagem de erro distinta do estado vazio', () => {
    transactionServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fixture.detectChanges();

    expect(component.listError).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeFalsy();
    expect(rowsText().length).toBe(0);

    const listErrorEl = fixture.nativeElement.querySelector('.list-error');
    expect(listErrorEl).toBeTruthy();
  });

  // --- UX-2: Formatacao de valores monetarios e categoria ---

  it('UX-2 criterio 1: valor de entrada e formatado como moeda BRL com sinal fora do pipe', () => {
    setupWithCategories([]);
    setupWithList([{ ...salaryTx, value: 187.4, type: TransactionType.Entrada }]);

    const rows = rowsText();
    expect(rows[0]).toContain('+');
    expect(rows[0]).toContain('R$ 187,40');
  });

  it('UX-2 criterio 2: valor de saida e formatado como moeda BRL com sinal fora do pipe e classe negativa mantida', () => {
    setupWithCategories([]);
    setupWithList([{ ...salaryTx, value: 187.4, type: TransactionType.Saida }]);

    const rows = rowsText();
    expect(rows[0]).toContain('−');
    expect(rows[0]).toContain('R$ 187,40');

    const valueEl = fixture.nativeElement.querySelector('.transaction-item__value--negative');
    expect(valueEl).toBeTruthy();
  });

  it('UX-2 criterio 3: valor com casas decimais e separador de milhar (nao o numero cru)', () => {
    setupWithCategories([]);
    setupWithList([{ ...salaryTx, value: 1234.5, type: TransactionType.Entrada }]);

    const rows = rowsText();
    expect(rows[0]).toContain('R$ 1.234,50');
    expect(rows[0]).not.toContain('1234.5');
  });

  // FE-4 (criterios 14/16): a data sai do item e vai para o cabecalho do dia.
  it('UX-2 criterio 4 (atualizado FE-4): transactionDate formatada no cabecalho do dia, nunca a string ISO crua', () => {
    setupWithCategories([]);
    setupWithList([{ ...salaryTx, transactionDate: '2026-08-03' }]);

    const header = fixture.nativeElement.querySelector('.transaction-day__title');
    expect(header.textContent.trim()).toBe('segunda-feira, 3 de agosto');
    expect(rowsText()[0]).not.toContain('2026-08-03');
    expect(rowsText()[0]).not.toContain('03/08/2026');
  });

  it('UX-2 criterio 5: transactionDate ausente nao quebra a renderizacao e nao deixa separador sobrando', () => {
    setupWithCategories([]);
    setupWithList([{ ...salaryTx }]); // sem transactionDate, sem categoryId

    const rows = rowsText();
    expect(rows[0]).not.toContain('undefined');
    expect(rows[0]).not.toContain('null');

    const metaEl = fixture.nativeElement.querySelector('.transaction-item__meta');
    expect(metaEl).toBeFalsy();
  });

  it('UX-2 criterio 6: categoryId com correspondencia exibe o nome da categoria, nunca o numero cru', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithList([{ ...salaryTx, categoryId: 3 }]);

    const rows = rowsText();
    expect(rows[0]).toContain('Alimentação');
    expect(rows[0]).not.toContain('3');
  });

  it('UX-2 criterio 7: GET /api/category e chamado uma unica vez na inicializacao, independente do numero de transacoes', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithList([{ ...salaryTx, categoryId: 3 }, { ...marketTx, categoryId: 3 }]);

    expect(categoryServiceSpy.getAll).toHaveBeenCalledTimes(1);
  });

  it('UX-2 criterio 8: categoryId ausente nao exibe nome de categoria nem fallback', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithList([{ ...salaryTx }]); // sem categoryId

    const rows = rowsText();
    expect(rows[0]).not.toContain('Alimentação');
    expect(rows[0]).not.toContain('Categoria não encontrada');
    expect(rows[0]).not.toContain('undefined');
    expect(rows[0]).not.toContain('null');
  });

  it('UX-2 criterio 9: categoryId presente mas nao encontrado no mapa exibe fallback estavel, nunca o numero cru', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithList([{ ...salaryTx, categoryId: 99 }]);

    const rows = rowsText();
    expect(rows[0]).toContain('Categoria não encontrada');
    expect(rows[0]).not.toContain('99');
  });

  it('UX-2 criterio 10: falha ao carregar GET /api/category nao bloqueia a listagem de transacoes e usa fallback estavel', () => {
    categoryServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    setupWithList([{ ...salaryTx, categoryId: 3 }]);

    expect(component.listError).toBeNull();
    const rows = rowsText();
    expect(rows.length).toBe(1);
    expect(rows[0]).not.toContain('undefined');
    expect(rows[0]).not.toContain('null');
    expect(fixture.nativeElement.querySelector('.list-error')).toBeFalsy();
  });

  // --- UX-2: casos de borda do separador ' · ' (secao "Casos de borda" da spec) ---
  // A spec exige que o separador so aparece quando AMBOS os valores (categoria e data)
  // estiverem presentes - nao deve sobrar um ' · ' solto quando so um dos dois existir.

  it('UX-2 caso de borda: apenas categoryId presente (sem transactionDate) nao deixa separador solto', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithList([{ ...salaryTx, categoryId: 3 }]); // sem transactionDate

    const metaEl = fixture.nativeElement.querySelector('.transaction-item__meta');
    expect(metaEl).toBeTruthy();
    expect((metaEl.textContent ?? '').trim()).toBe('Alimentação');
    expect(metaEl.textContent).not.toContain('·');
  });

  // FE-4 (criterio 16): meta passa a ser "{categoria} · {forma de pagamento}" (sem data).
  it('UX-2 caso de borda (atualizado FE-4): apenas transactionDate presente (sem categoria/pagamento) nao gera meta', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithList([{ ...salaryTx, transactionDate: '2026-08-03' }]); // sem categoryId

    expect(fixture.nativeElement.querySelector('.transaction-item__meta')).toBeNull();
  });

  it('UX-2 caso de borda (atualizado FE-4): categoria e forma de pagamento combinadas pelo separador " · "', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithList([{ ...salaryTx, categoryId: 3, paymentMethod: PaymentMethod.Pix, transactionDate: '2026-08-03' }]);

    const metaEl = fixture.nativeElement.querySelector('.transaction-item__meta');
    expect(metaEl).toBeTruthy();
    expect((metaEl.textContent ?? '').trim()).toBe('Alimentação · Pix');
  });

  it('UX-2 caso de borda (atualizado FE-4): fallback de categoria nao encontrada combinado com pagamento tambem usa o separador', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithList([{ ...salaryTx, categoryId: 99, paymentMethod: PaymentMethod.Boleto }]);

    const metaEl = fixture.nativeElement.querySelector('.transaction-item__meta');
    expect(metaEl).toBeTruthy();
    expect((metaEl.textContent ?? '').trim()).toBe('Categoria não encontrada · Boleto');
  });

  // --- UX-1: Loading state ---

  it('UX-1 criterio 1: exibe indicador de carregamento enquanto isLoadingList=true e lista vazia', () => {
    const subject = new Subject<{ transactionResponses: TransactionResponse[] }>();
    transactionServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();

    expect(component.isLoadingList).toBeTrue();
    expect(component.transactions.length).toBe(0);

    const loadingEl = fixture.nativeElement.querySelector('.loading-state');
    expect(loadingEl).toBeTruthy();
    expect(loadingEl.textContent).toContain('Carregando');
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.list-error')).toBeFalsy();
    expect(rowsText().length).toBe(0);
  });

  it('UX-1 criterio 2: indicador de carregamento desaparece quando a lista carrega com itens', () => {
    const subject = new Subject<{ transactionResponses: TransactionResponse[] }>();
    transactionServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();

    subject.next({ transactionResponses: [salaryTx, marketTx] });
    subject.complete();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state')).toBeFalsy();
    expect(rowsText().length).toBe(2);
  });

  it('UX-1 criterio 3: indicador de carregamento desaparece quando a lista carrega vazia (estado vazio real)', () => {
    const subject = new Subject<{ transactionResponses: TransactionResponse[] }>();
    transactionServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();

    subject.next({ transactionResponses: [] });
    subject.complete();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state')).toBeFalsy();
    const emptyState = fixture.nativeElement.querySelector('.empty-state');
    expect(emptyState).toBeTruthy();
  });

  it('UX-1 criterio 4: indicador de carregamento desaparece quando ocorre erro ao carregar', () => {
    const subject = new Subject<{ transactionResponses: TransactionResponse[] }>();
    transactionServiceSpy.getAll.and.returnValue(subject);

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();

    subject.error(new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.list-error')).toBeTruthy();
  });

  it('UX-1 caso de borda: ordem de precedencia - loading tem prioridade sobre erro no template, mesmo que ambos estejam truthy simultaneamente', () => {
    // Este cenario nao ocorre na implementacao atual de loadTransactions() (isLoadingList e listError
    // nunca sao truthy ao mesmo tempo), mas a spec exige que a ordem de checagem no template coloque
    // isLoadingList antes de listError para ser a prova de futuras mudancas no componente.
    fixture.detectChanges();

    component.isLoadingList = true;
    component.listError = 'Erro forcado para teste de precedencia';
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.list-error')).toBeFalsy();
  });

  it('caso de borda: transacao sem campos opcionais nao quebra a renderizacao (sem "undefined")', () => {
    setupWithList([salaryTx]);

    const rows = rowsText();
    expect(rows[0]).not.toContain('undefined');
  });

  // --- Criacao ---

  it('criterio 4: criacao com sucesso apenas com campos obrigatorios envia payload minimo e atualiza a listagem', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(of(salaryTx));

    fillRequiredFields('Salário', '5000', TransactionType.Entrada);
    submitCreateForm();

    expect(transactionServiceSpy.create).toHaveBeenCalledWith({
      transactionName: 'Salário',
      value: 5000,
      type: TransactionType.Entrada
    });
    // FE-4 (D4): apos criar, a lista e recarregada da API (nova GET), nao inserida localmente.
    expect(transactionServiceSpy.getAll).toHaveBeenCalledTimes(2);
    expect(component.createError).toBeNull();
    expect(component.form.controls.transactionName.value).toBe('');
  });

  it('criterio 5: criacao com sucesso incluindo campos opcionais envia payload completo', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(of(marketTx));

    fillRequiredFields('Mercado', '150', TransactionType.Saida);
    component.form.controls.paymentMethod.setValue(PaymentMethod.Pix);
    component.form.controls.transactionDate.setValue('2026-08-03');
    submitCreateForm();

    expect(transactionServiceSpy.create).toHaveBeenCalledWith({
      transactionName: 'Mercado',
      value: 150,
      type: TransactionType.Saida,
      paymentMethod: PaymentMethod.Pix,
      transactionDate: '2026-08-03'
    });
    expect(transactionServiceSpy.getAll).toHaveBeenCalledTimes(2);
  });

  it('criterio 6: transactionName vazio bloqueia envio e marca campo obrigatorio', () => {
    fixture.detectChanges();
    openForm();
    fillRequiredFields('', '100', TransactionType.Entrada);

    submitCreateForm();

    expect(transactionServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.transactionName.hasError('required')).toBeTrue();
  });

  it('criterio 7: transactionName acima de 100 caracteres bloqueia envio e indica excesso de limite', () => {
    fixture.detectChanges();
    openForm();
    const longName = 'a'.repeat(101);
    fillRequiredFields(longName, '100', TransactionType.Entrada);

    submitCreateForm();

    expect(transactionServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.transactionName.hasError('maxlength')).toBeTrue();
  });

  it('criterio 8: value ausente bloqueia envio e marca campo obrigatorio', () => {
    fixture.detectChanges();
    openForm();
    fillRequiredFields('Salário', '', TransactionType.Entrada);

    submitCreateForm();

    expect(transactionServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.value.hasError('required')).toBeTrue();
  });

  it('criterio 8: value nao numerico bloqueia envio e marca campo invalido', () => {
    fixture.detectChanges();
    openForm();
    fillRequiredFields('Salário', 'abc', TransactionType.Entrada);

    submitCreateForm();

    expect(transactionServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.value.invalid).toBeTrue();
  });

  it('criterio 9: value igual a zero bloqueia envio e indica que deve ser maior que zero', () => {
    fixture.detectChanges();
    openForm();
    fillRequiredFields('Salário', '0', TransactionType.Entrada);

    submitCreateForm();

    expect(transactionServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.value.hasError('notPositive')).toBeTrue();
  });

  it('criterio 9: value negativo bloqueia envio e indica que deve ser maior que zero', () => {
    fixture.detectChanges();
    openForm();
    fillRequiredFields('Salário', '-10', TransactionType.Entrada);

    submitCreateForm();

    expect(transactionServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.value.hasError('notPositive')).toBeTrue();
  });

  it('criterio 10: type nao selecionado bloqueia envio e marca campo obrigatorio', () => {
    fixture.detectChanges();
    openForm();
    fillRequiredFields('Salário', '100', null);

    submitCreateForm();

    expect(transactionServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.type.hasError('required')).toBeTrue();
  });

  it('criterio 11: erro 400 ao criar exibe mensagem generica, mantem formulario preenchido e nao adiciona a listagem', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );

    fillRequiredFields('Salário', '100', TransactionType.Entrada);
    submitCreateForm();

    expect(component.createError).toBeTruthy();
    expect(component.form.controls.transactionName.value).toBe('Salário');
    expect(component.form.controls.value.value).toBe('100');
    expect(component.transactions.length).toBe(0);
  });

  it('criterio 12: erro de rede ao criar exibe mensagem de conexao distinta do erro 400 e mantem formulario', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fillRequiredFields('Salário', '100', TransactionType.Entrada);
    submitCreateForm();
    const networkErrorMessage = component.createError;

    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );
    submitCreateForm();
    const badRequestMessage = component.createError;

    expect(networkErrorMessage).toBeTruthy();
    expect(networkErrorMessage).not.toBe(badRequestMessage);
    expect(component.form.controls.transactionName.value).toBe('Salário');
    expect(component.transactions.length).toBe(0);
  });

  it('caso de borda: campo "type" oferece exatamente os valores do contrato (Entrada=0, Saida=1), na ordem certa', () => {
    fixture.detectChanges();
    openForm();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#type');
    expect(select.tagName).toBe('SELECT');
    expect(component.transactionTypes).toEqual([TransactionType.Entrada, TransactionType.Saida]);

    const labels = Array.from(select.options).map((o) => o.textContent?.trim());
    expect(labels).toEqual(['Selecione', 'Entrada', 'Saída']);
  });

  it('caso de borda: campo "paymentMethod" oferece exatamente os valores do contrato, na ordem certa', () => {
    fixture.detectChanges();
    openForm();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#paymentMethod');
    expect(select.tagName).toBe('SELECT');
    expect(component.paymentMethods).toEqual([
      PaymentMethod.Pix,
      PaymentMethod.Dinheiro,
      PaymentMethod.CartaoCredito,
      PaymentMethod.CartaoDebito,
      PaymentMethod.Boleto,
      PaymentMethod.Transferencia,
      PaymentMethod.Outro
    ]);

    const labels = Array.from(select.options).map((o) => o.textContent?.trim());
    expect(labels).toEqual([
      'Não informado',
      'Pix',
      'Dinheiro',
      'Cartão de crédito',
      'Cartão de débito',
      'Boleto',
      'Transferência',
      'Outro'
    ]);
  });

  it('caso de borda: campos opcionais nao preenchidos nao sao enviados com valores inventados', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(of(salaryTx));

    fillRequiredFields('Salário', '5000', TransactionType.Entrada);
    submitCreateForm();

    const sentPayload = transactionServiceSpy.create.calls.mostRecent().args[0];
    expect(sentPayload.paymentMethod).toBeUndefined();
    expect(sentPayload.categoryId).toBeUndefined();
    expect(sentPayload.transactionDate).toBeUndefined();
    expect('paymentMethod' in sentPayload).toBeFalse();
    expect('transactionDate' in sentPayload).toBeFalse();
  });

  // --- MVP-6: Selecao de categoria na criacao de transacoes ---

  it('MVP-6 criterio 1: select de categoria exibe as opcoes de GET /api/category com ngValue numerico e opcao padrao selecionada por padrao', () => {
    setupWithCategories([
      { categoryId: 3, name: 'Roupa', type: TransactionType.Saida },
      { categoryId: 7, name: 'Mercado', type: TransactionType.Saida }
    ]);
    fixture.detectChanges();
    openForm();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#category');
    expect(select.tagName).toBe('SELECT');
    expect(select.options.length).toBe(3);
    expect(select.options[0].textContent).toContain('Nenhuma');
    expect(select.options[1].textContent).toContain('Roupa');
    expect(select.options[2].textContent).toContain('Mercado');

    expect(component.form.controls.categoryId.value).toBeNull();

    select.selectedIndex = 1;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.form.controls.categoryId.value).toBe(3);
    expect(typeof component.form.controls.categoryId.value).toBe('number');
  });

  it('MVP-6 criterio 2: nenhuma chamada adicional a GET /api/category e feita para popular o select (reaproveita a chamada de loadCategories)', () => {
    setupWithCategories([{ categoryId: 3, name: 'Roupa', type: TransactionType.Saida }]);
    fixture.detectChanges();
    openForm();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#category');
    expect(select.options.length).toBe(2);
    expect(categoryServiceSpy.getAll).toHaveBeenCalledTimes(1);
  });

  it('MVP-6 criterio 3: lista de categorias vazia exibe apenas a opcao padrao no select, sem quebrar a criacao de transacao', () => {
    setupWithCategories([]);
    fixture.detectChanges();
    openForm();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#category');
    expect(select.options.length).toBe(1);
    expect(select.options[0].textContent).toContain('Nenhuma');

    transactionServiceSpy.create.and.returnValue(of(salaryTx));
    fillRequiredFields('Salário', '5000', TransactionType.Entrada);
    submitCreateForm();

    expect(transactionServiceSpy.create).toHaveBeenCalled();
  });

  it('MVP-6 criterio 4: falha ao carregar GET /api/category exibe apenas a opcao padrao no select e nao bloqueia a criacao de transacao', () => {
    categoryServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    fixture.detectChanges();
    openForm();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#category');
    expect(select.options.length).toBe(1);
    expect(select.options[0].textContent).toContain('Nenhuma');

    transactionServiceSpy.create.and.returnValue(of(salaryTx));
    fillRequiredFields('Salário', '5000', TransactionType.Entrada);
    submitCreateForm();

    expect(transactionServiceSpy.create).toHaveBeenCalled();
    expect(component.createError).toBeNull();
  });

  it('MVP-6 criterio 5: categoria selecionada e incluida no payload como numero e o select volta ao padrao apos sucesso', () => {
    setupWithCategories([{ categoryId: 3, name: 'Roupa', type: TransactionType.Saida }]);
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(of({ ...marketTx, categoryId: 3 }));

    fillRequiredFields('Calça', '300', TransactionType.Saida);
    component.form.controls.categoryId.setValue(3);
    submitCreateForm();

    expect(transactionServiceSpy.create).toHaveBeenCalledWith({
      transactionName: 'Calça',
      value: 300,
      type: TransactionType.Saida,
      categoryId: 3
    });
    expect(component.form.controls.categoryId.value).toBeNull();
  });

  it('MVP-6 criterio 6: nenhuma categoria selecionada - categoryId e omitido do payload (nao enviado como null nem 0)', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(of(salaryTx));

    fillRequiredFields('Salário', '5000', TransactionType.Entrada);
    submitCreateForm();

    const sentPayload = transactionServiceSpy.create.calls.mostRecent().args[0];
    expect(sentPayload.categoryId).toBeUndefined();
    expect('categoryId' in sentPayload).toBeFalse();
  });

  it('MVP-6 criterio 7: erro 400 ao criar com categoria selecionada mantem o formulario preenchido (incluindo categoria) e nao adiciona a listagem', () => {
    setupWithCategories([{ categoryId: 3, name: 'Roupa', type: TransactionType.Saida }]);
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );

    fillRequiredFields('Calça', '300', TransactionType.Saida);
    component.form.controls.categoryId.setValue(3);
    submitCreateForm();

    expect(component.createError).toBeTruthy();
    expect(component.form.controls.categoryId.value).toBe(3);
    expect(component.transactions.length).toBe(0);
  });

  it('MVP-6 criterio 8: campo categoria nao possui Validators.required - submissao sem categoria selecionada e valida', () => {
    fixture.detectChanges();
    openForm();
    fillRequiredFields('Salário', '5000', TransactionType.Entrada);

    expect(component.form.controls.categoryId.hasError('required')).toBeFalse();
    expect(component.form.valid).toBeTrue();
  });

  it('MVP-6 caso de borda: rotulo da opcao de categoria inclui o type para desambiguar categorias homonimas', () => {
    setupWithCategories([
      { categoryId: 1, name: 'Roupa', type: TransactionType.Saida },
      { categoryId: 2, name: 'Roupa', type: TransactionType.Entrada }
    ]);
    fixture.detectChanges();
    openForm();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#category');
    const labels = Array.from(select.options).map((o) => o.textContent?.trim());
    expect(labels).toEqual(['Nenhuma', 'Roupa (Saída)', 'Roupa (Entrada)']);
  });

  // --- UX-9: marcador por tipo, divisorias e totais ---

  const nbsp = (text: string | null | undefined) => (text ?? '').replace(/\u00a0/g, ' ').trim();

  function summaryValue(modifier: 'income' | 'expense'): HTMLElement {
    return fixture.nativeElement.querySelector(`.transactions-summary__value--${modifier}`);
  }

  it('UX-9 criterio 2: marcador (avatar) tem modificador e cor por tipo', () => {
    setupWithList([salaryTxDated, marketTx]);

    const avatars: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.transaction-item__avatar'));
    expect(avatars[0].classList).toContain('transaction-item__avatar--entrada');
    expect(getComputedStyle(avatars[0]).backgroundColor).toBe('rgb(220, 235, 200)');
    expect(avatars[1].classList).toContain('transaction-item__avatar--saida');
    expect(getComputedStyle(avatars[1]).backgroundColor).toBe('rgb(246, 225, 218)');
  });

  it('UX-9 caso de borda: type fora de 0/1 nao recebe modificador de marcador e nao entra nos totais', () => {
    setupWithList([salaryTxDated, { ...marketTx, type: 7 as TransactionType }]);

    const avatars: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.transaction-item__avatar'));
    expect(avatars[1].classList).not.toContain('transaction-item__avatar--entrada');
    expect(avatars[1].classList).not.toContain('transaction-item__avatar--saida');
    expect(nbsp(summaryValue('income').textContent)).toBe('+ R$ 5.000,00');
    expect(nbsp(summaryValue('expense').textContent)).toBe('− R$ 0,00');
  });

  it('UX-9 criterio 3: divisorias entre transacoes, exceto apos a ultima', () => {
    // FE-4: divisorias dentro do grupo do dia (os tres no mesmo grupo).
    setupWithList([salaryTx, { ...marketTx, transactionDate: undefined }, { ...salaryTx, transactionId: 3 }]);

    const items: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.transaction-item'));
    expect(items.length).toBe(3);
    expect(getComputedStyle(items[0]).borderBottomStyle).toBe('solid');
    expect(getComputedStyle(items[1]).borderBottomStyle).toBe('solid');
    expect(getComputedStyle(items[2]).borderBottomStyle).toBe('none');
  });

  const totalsFixture: TransactionResponse[] = [
    { transactionId: 11, transactionName: 'Salário', value: 500, type: TransactionType.Entrada, source: TransactionSource.Manual, isInternalTransfer: false },
    { transactionId: 12, transactionName: 'Freela', value: 1000.5, type: TransactionType.Entrada, source: TransactionSource.Manual, isInternalTransfer: false },
    { transactionId: 13, transactionName: 'Mercado', value: 120, type: TransactionType.Saida, source: TransactionSource.Manual, isInternalTransfer: false },
    { transactionId: 14, transactionName: 'Padaria', value: 30, type: TransactionType.Saida, source: TransactionSource.Manual, isInternalTransfer: false }
  ];

  it('UX-9 criterio 4: resumo exibe total de entradas e saidas com sinal e cor de entrada', () => {
    setupWithList(totalsFixture);

    const summary: HTMLElement = fixture.nativeElement.querySelector('.transactions-summary');
    expect(summary).toBeTruthy();
    expect(summary.textContent).toContain('Entradas');
    expect(summary.textContent).toContain('Saídas');
    expect(nbsp(summaryValue('income').textContent)).toBe('+ R$ 1.500,50');
    expect(nbsp(summaryValue('expense').textContent)).toBe('− R$ 150,00');
    expect(getComputedStyle(summaryValue('income')).color).toBe('rgb(75, 107, 48)');
  });

  // FE-4 (D4): os totais passam a refletir a nova GET feita apos criar.
  it('UX-9 criterio 5 (atualizado FE-4): totais atualizam apos criar, com a lista recarregada da API', () => {
    setupWithList(totalsFixture);
    openForm();
    const uber: TransactionResponse = {
      transactionId: 15,
      transactionName: 'Uber',
      value: 50,
      type: TransactionType.Saida,
      source: TransactionSource.Manual,
      isInternalTransfer: false
    };
    transactionServiceSpy.create.and.returnValue(of(uber));
    transactionServiceSpy.getAll.and.returnValue(of({ transactionResponses: [...totalsFixture, uber] }));

    fillRequiredFields('Uber', '50', TransactionType.Saida);
    submitCreateForm();

    expect(nbsp(summaryValue('expense').textContent)).toBe('− R$ 200,00');
    expect(transactionServiceSpy.getAll).toHaveBeenCalledTimes(2);
  });

  it('UX-9 criterio 6: resumo nao existe durante o carregamento', () => {
    transactionServiceSpy.getAll.and.returnValue(new Subject<{ transactionResponses: TransactionResponse[] }>());
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.transactions-summary')).toBeNull();
  });

  it('UX-9 criterio 6: resumo nao existe em erro de carregamento', () => {
    transactionServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.transactions-summary')).toBeNull();
  });

  it('UX-9 criterio 6: resumo nao existe com lista vazia', () => {
    setupWithList([]);

    expect(fixture.nativeElement.querySelector('.transactions-summary')).toBeNull();
  });

  it('UX-9 criterio 7: so com entradas, Saídas exibe − R$ 0,00', () => {
    setupWithList([totalsFixture[0], totalsFixture[1]]);

    expect(nbsp(summaryValue('expense').textContent)).toBe('− R$ 0,00');
  });

  // --- UX-9: formulario sob demanda ---

  function newButton(): HTMLButtonElement | null {
    return fixture.nativeElement.querySelector('.transactions-list__new');
  }

  function formCard(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.transaction-form');
  }

  function clickCancel(): void {
    const cancel: HTMLButtonElement = fixture.nativeElement.querySelector('.transaction-form__cancel');
    cancel.click();
    fixture.detectChanges();
  }

  it('UX-9 criterio 8: formulario fechado por padrao, com botao "+ Nova transação" aria-expanded=false', () => {
    fixture.detectChanges();

    expect(formCard()).toBeNull();
    const button = newButton();
    expect(button).toBeTruthy();
    expect(button?.type).toBe('button');
    expect(button?.textContent?.trim()).toBe('+ Nova transação');
    expect(button?.getAttribute('aria-expanded')).toBe('false');
  });

  it('UX-9 criterio 9: clicar no botao abre o formulario (id = aria-controls) e foca #transactionName', () => {
    fixture.detectChanges();
    const controls = newButton()?.getAttribute('aria-controls');

    openForm();

    const card = formCard();
    expect(card).toBeTruthy();
    expect(controls).toBeTruthy();
    expect(card?.id).toBe(controls!);
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('#transactionName'));
  });

  it('UX-9 criterio 10: Cancelar fecha sem POST e reseta o formulario', () => {
    fixture.detectChanges();
    openForm();
    component.form.controls.transactionName.setValue('Rascunho');

    clickCancel();

    expect(formCard()).toBeNull();
    expect(transactionServiceSpy.create).not.toHaveBeenCalled();

    openForm();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#transactionName');
    expect(input.value).toBe('');
    expect(component.form.controls.transactionName.value).toBe('');
  });

  // FE-4 (D4): a lista exibida passa a ser a da nova GET (aqui, com a criada no topo).
  it('UX-9 criterio 11 (atualizado FE-4): apos criar com sucesso a lista recarregada aparece e o formulario fecha resetado', () => {
    setupWithList([marketTx]);
    openForm();
    transactionServiceSpy.create.and.returnValue(of(salaryTx));
    transactionServiceSpy.getAll.and.returnValue(of({ transactionResponses: [salaryTxDated, marketTx] }));

    fillRequiredFields('Salário', '5000', TransactionType.Entrada);
    submitCreateForm();

    expect(rowsText()[0]).toContain('Salário');
    expect(formCard()).toBeNull();
    expect(component.form.controls.transactionName.value).toBe('');
    expect(component.form.controls.type.value).toBeNull();
  });

  it('UX-9 criterio 12: erro 400 mantem o formulario aberto, preenchido e com alerta', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );

    fillRequiredFields('Salário', '100', TransactionType.Entrada);
    submitCreateForm();

    expect(formCard()).toBeTruthy();
    expect(component.form.controls.transactionName.value).toBe('Salário');
    expect(formCard()?.querySelector('[role="alert"]')?.textContent).toContain(component.createError!);
  });

  it('UX-9 criterio 12: erro de rede mantem o formulario aberto, preenchido e com alerta', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fillRequiredFields('Salário', '100', TransactionType.Entrada);
    submitCreateForm();

    expect(formCard()).toBeTruthy();
    expect(component.form.controls.value.value).toBe('100');
    expect(formCard()?.querySelector('[role="alert"]')).toBeTruthy();
  });

  it('UX-9 criterio 13: query param nova=1 abre o formulario na criacao', () => {
    queryParamMap$.next(convertToParamMap({ nova: '1' }));
    fixture.detectChanges();

    expect(formCard()).toBeTruthy();
  });

  it('UX-9 caso de borda: nova com valor diferente de 1 nao abre o formulario', () => {
    queryParamMap$.next(convertToParamMap({ nova: '0' }));
    fixture.detectChanges();

    expect(formCard()).toBeNull();
  });

  it('UX-9 criterio 14: reage a mudanca de queryParamMap na mesma rota sem recriar o componente', () => {
    fixture.detectChanges();
    expect(formCard()).toBeNull();
    const instance = fixture.componentInstance;

    queryParamMap$.next(convertToParamMap({ nova: '1' }));
    fixture.detectChanges();

    expect(formCard()).toBeTruthy();
    expect(fixture.componentInstance).toBe(instance);
  });

  const removeNovaParam = jasmine.objectContaining({
    queryParams: { nova: null },
    queryParamsHandling: 'merge',
    replaceUrl: true
  });

  it('UX-9 criterio 15: ao fechar por Cancelar remove o query param nova', () => {
    queryParamMap$.next(convertToParamMap({ nova: '1' }));
    fixture.detectChanges();

    clickCancel();

    expect(navigateSpy).toHaveBeenCalledWith([], removeNovaParam);
  });

  it('UX-9 criterio 15: ao fechar por sucesso remove o query param nova', () => {
    queryParamMap$.next(convertToParamMap({ nova: '1' }));
    fixture.detectChanges();
    transactionServiceSpy.create.and.returnValue(of(salaryTx));

    fillRequiredFields('Salário', '5000', TransactionType.Entrada);
    submitCreateForm();

    expect(navigateSpy).toHaveBeenCalledWith([], removeNovaParam);
  });

  // --- UX-9: selects ---

  it('UX-9 criterio 18: opcao "Selecione" do #type esta desabilitada e selecionada enquanto o controle vale null', () => {
    fixture.detectChanges();
    openForm();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#type');
    expect(select.options[0].textContent?.trim()).toBe('Selecione');
    expect(select.options[0].disabled).toBeTrue();
    expect(component.form.controls.type.value).toBeNull();
    expect(select.selectedIndex).toBe(0);
  });

  it('UX-9 criterio 19: submeter sem tipo nao faz POST e exibe "Tipo é obrigatório"', () => {
    fixture.detectChanges();
    openForm();
    fillRequiredFields('Salário', '100', null);

    submitCreateForm();

    expect(transactionServiceSpy.create).not.toHaveBeenCalled();
    expect(formCard()?.textContent).toContain('Tipo é obrigatório');
  });

  it('UX-9 criterio 20: opcoes "Não informado" e "Nenhuma" dos campos opcionais continuam habilitadas', () => {
    fixture.detectChanges();
    openForm();

    const payment: HTMLSelectElement = fixture.nativeElement.querySelector('#paymentMethod');
    const category: HTMLSelectElement = fixture.nativeElement.querySelector('#category');
    expect(payment.options[0].textContent?.trim()).toBe('Não informado');
    expect(payment.options[0].disabled).toBeFalse();
    expect(category.options[0].textContent?.trim()).toBe('Nenhuma');
    expect(category.options[0].disabled).toBeFalse();
  });

  // --- UX-10: painel inline e retorno de foco ---

  function nameInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector('#transactionName');
  }

  it('UX-10 criterio 1: botao do cabecalho continua presente, habilitado e aria-expanded=true com o painel aberto', () => {
    fixture.detectChanges();
    openForm();

    const button = newButton();
    expect(button).toBeTruthy();
    expect(button?.disabled).toBeFalse();
    expect(button?.textContent?.trim()).toBe('+ Nova transação');
    expect(button?.getAttribute('aria-expanded')).toBe('true');
  });

  it('UX-10 criterio 2: clicar de novo com o painel aberto nao reseta e foca #transactionName', () => {
    fixture.detectChanges();
    openForm();
    component.form.controls.transactionName.setValue('Rascunho');
    fixture.detectChanges();
    newButton()!.focus();

    openForm();

    expect(fixture.nativeElement.querySelectorAll('.transaction-form').length).toBe(1);
    expect(component.form.controls.transactionName.value).toBe('Rascunho');
    expect(nameInput().value).toBe('Rascunho');
    expect(document.activeElement).toBe(nameInput());
  });

  it('UX-10 caso de borda: nova=1 com o painel ja aberto nao reseta o formulario', () => {
    fixture.detectChanges();
    openForm();
    component.form.controls.transactionName.setValue('Rascunho');

    queryParamMap$.next(convertToParamMap({ nova: '1' }));
    fixture.detectChanges();

    expect(component.form.controls.transactionName.value).toBe('Rascunho');
  });

  it('UX-10 criterio 3: Cancelar fecha o painel e devolve o foco ao botao (aria-expanded=false)', () => {
    fixture.detectChanges();
    openForm();

    clickCancel();

    expect(formCard()).toBeNull();
    expect(document.activeElement).toBe(newButton());
    expect(newButton()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('UX-10 caso de borda: Cancelar com erro na tela limpa o erro e devolve o foco ao botao', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );
    fillRequiredFields('Salário', '100', TransactionType.Entrada);
    submitCreateForm();

    clickCancel();

    expect(component.createError).toBeNull();
    expect(document.activeElement).toBe(newButton());
  });

  it('UX-10 criterio 4 (atualizado FE-4): apos sucesso a lista e recarregada, o painel fecha e o foco volta ao botao', () => {
    setupWithList([marketTx]);
    openForm();
    transactionServiceSpy.create.and.returnValue(of(salaryTx));
    transactionServiceSpy.getAll.and.returnValue(of({ transactionResponses: [salaryTxDated, marketTx] }));

    fillRequiredFields('Salário', '5000', TransactionType.Entrada);
    submitCreateForm();

    expect(rowsText()[0]).toContain('Salário');
    expect(formCard()).toBeNull();
    expect(document.activeElement).toBe(newButton());
  });

  it('UX-10 criterio 5: erro 400 mantem o painel aberto e nao move o foco ao botao', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );

    fillRequiredFields('Salário', '100', TransactionType.Entrada);
    submitCreateForm();

    expect(formCard()).toBeTruthy();
    expect(component.form.controls.transactionName.value).toBe('Salário');
    expect(formCard()?.querySelector('[role="alert"]')).toBeTruthy();
    expect(document.activeElement).not.toBe(newButton());
  });

  it('UX-10 criterio 5: erro de rede mantem o painel aberto e nao move o foco ao botao', () => {
    fixture.detectChanges();
    openForm();
    transactionServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fillRequiredFields('Salário', '100', TransactionType.Entrada);
    submitCreateForm();

    expect(formCard()).toBeTruthy();
    expect(formCard()?.querySelector('[role="alert"]')).toBeTruthy();
    expect(document.activeElement).not.toBe(newButton());
  });

  it('UX-10 criterio 6: aberto via nova=1, Cancelar devolve o foco ao botao e remove nova da URL', () => {
    queryParamMap$.next(convertToParamMap({ nova: '1' }));
    fixture.detectChanges();

    clickCancel();

    expect(document.activeElement).toBe(newButton());
    expect(navigateSpy).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: { nova: null }, replaceUrl: true }));
  });

  function expectPanelRightAfterHeader(): void {
    const panel = formCard();
    expect(panel).toBeTruthy();
    expect(panel?.closest('.transactions-list')).toBeTruthy();
    expect(panel?.previousElementSibling?.classList.contains('transactions-list__header')).toBeTrue();
  }

  it('UX-10 criterio 7: painel dentro do card da lista, logo apos o cabecalho e antes do resumo e da lista', () => {
    setupWithList([salaryTx, marketTx]);
    openForm();

    expectPanelRightAfterHeader();
    const panel = formCard()!;
    const summary: HTMLElement = fixture.nativeElement.querySelector('.transactions-summary');
    const list: HTMLElement = fixture.nativeElement.querySelector('.transaction-list');
    expect(panel.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(panel.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('UX-10 criterio 8: painel disponivel durante o carregamento', () => {
    transactionServiceSpy.getAll.and.returnValue(new Subject());
    fixture.detectChanges();

    openForm();

    expectPanelRightAfterHeader();
    expect(document.activeElement).toBe(nameInput());
  });

  it('UX-10 criterio 8: painel disponivel com a lista vazia', () => {
    setupWithList([]);

    openForm();

    expectPanelRightAfterHeader();
    expect(document.activeElement).toBe(nameInput());
  });

  it('UX-10 criterio 8: painel disponivel com erro de carregamento', () => {
    transactionServiceSpy.getAll.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fixture.detectChanges();

    openForm();

    expectPanelRightAfterHeader();
    expect(document.activeElement).toBe(nameInput());
  });

  it('UX-10 criterio 9: um unico card (section) na pagina e o painel nao tem a classe card', () => {
    setupWithList([salaryTx]);
    openForm();

    const page: HTMLElement = fixture.nativeElement.querySelector('.transactions-page');
    const sections = Array.from(page.children).filter((el) => el.tagName === 'SECTION');
    expect(sections.length).toBe(1);
    expect(sections[0].classList.contains('transactions-list')).toBeTrue();
    expect(formCard()?.classList.contains('card')).toBeFalse();
  });

  it('UX-10 criterio 10: estilo do painel inline (fundo branco, borda solida, raio 12px, sem sombra)', () => {
    fixture.detectChanges();
    openForm();

    const style = getComputedStyle(formCard()!);
    expect(style.backgroundColor).toBe('rgb(255, 255, 255)');
    expect(style.borderTopStyle).toBe('solid');
    expect(style.borderTopLeftRadius).toBe('12px');
    expect(style.boxShadow).toBe('none');
  });

  it('UX-10 criterio 11: aria-controls do botao aponta para o id do painel', () => {
    fixture.detectChanges();
    openForm();

    expect(formCard()?.id).toBe('transaction-form');
    expect(newButton()?.getAttribute('aria-controls')).toBe('transaction-form');
  });
});
