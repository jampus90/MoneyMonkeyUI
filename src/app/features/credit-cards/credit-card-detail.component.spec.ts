import { TestBed, ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { of, throwError, Subject } from 'rxjs';

import { CreditCardDetailComponent } from './credit-card-detail.component';
import { CreditCardService } from '../../core/services/credit-card.service';
import { CategoryService } from '../../core/services/category.service';
import {
  CreditCardInstallmentResponse,
  CreditCardInvoiceResponse,
  CreditCardPurchaseRequest,
  CreditCardResponse,
  CreditCardResponseList
} from '../../core/models/credit-card.model';
import { CategoryResponse, CategoryResponseList } from '../../core/models/category.model';
import { CardBrand, TransactionType } from '../../core/models/enums.model';

registerLocaleData(localePt);

describe('CreditCardDetailComponent', () => {
  let fixture: ComponentFixture<CreditCardDetailComponent>;
  let component: CreditCardDetailComponent;
  let creditCardServiceSpy: jasmine.SpyObj<CreditCardService>;
  let categoryServiceSpy: jasmine.SpyObj<CategoryService>;

  const notebookInstallment: CreditCardInstallmentResponse = {
    creditCardInstallmentId: 10,
    description: 'Notebook',
    categoryId: 3,
    isSubscription: false,
    installmentNumber: 1,
    installmentsCount: 3,
    value: 100,
    purchaseDate: '2026-08-04'
  };

  const netflixInstallment: CreditCardInstallmentResponse = {
    creditCardInstallmentId: 11,
    description: 'Netflix',
    isSubscription: true,
    installmentNumber: 1,
    installmentsCount: 1,
    value: 39.9,
    purchaseDate: '2026-08-02'
  };

  const augustInvoice: CreditCardInvoiceResponse = {
    creditCardId: 1,
    invoiceMonth: 8,
    invoiceYear: 2026,
    dueDate: '2026-08-17',
    totalValue: 139.9,
    installments: [notebookInstallment, netflixInstallment]
  };

  const alimentacaoCategory: CategoryResponse = {
    categoryId: 3,
    name: 'Alimentação',
    type: TransactionType.Saida
  };

  const visaCard: CreditCardResponse = {
    creditCardId: 1,
    name: 'Meu Cartão',
    brand: CardBrand.Visa,
    lastFourDigits: '1234',
    closingDay: 5,
    dueDay: 15
  };

  function setupWithInvoice(invoice: CreditCardInvoiceResponse) {
    creditCardServiceSpy.getInvoice.and.returnValue(of(invoice));
    fixture.detectChanges();
  }

  function setupWithCategories(response: CategoryResponse[]) {
    categoryServiceSpy.getAll.and.returnValue(of({ categoryResponses: response } as CategoryResponseList));
  }

  beforeEach(async () => {
    creditCardServiceSpy = jasmine.createSpyObj('CreditCardService', ['getInvoice', 'createPurchase', 'getAll']);
    creditCardServiceSpy.getInvoice.and.returnValue(of({ ...augustInvoice, installments: [] }));
    creditCardServiceSpy.getAll.and.returnValue(of({ creditCardResponses: [] } as CreditCardResponseList));

    categoryServiceSpy = jasmine.createSpyObj('CategoryService', ['getAll']);
    categoryServiceSpy.getAll.and.returnValue(of({ categoryResponses: [] } as CategoryResponseList));

    await TestBed.configureTestingModule({
      imports: [CreditCardDetailComponent],
      providers: [
        { provide: CreditCardService, useValue: creditCardServiceSpy },
        { provide: CategoryService, useValue: categoryServiceSpy },
        { provide: LOCALE_ID, useValue: 'pt-BR' },
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ creditCardId: '1' }) } }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CreditCardDetailComponent);
    component = fixture.componentInstance;
  });

  function rowsText(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.installment-item')).map(
      (el) => (el as HTMLElement).textContent ?? ''
    );
  }

  function newPurchaseButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.invoice__new-purchase');
  }

  function purchasePanel(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.purchase-form');
  }

  // UX-11: o formulario e sob demanda; abre pelo botao do cabecalho.
  function openPurchasePanel(): void {
    newPurchaseButton().click();
    fixture.detectChanges();
  }

  function fillPurchaseForm(overrides: {
    description?: string;
    totalValue?: string;
    purchaseDate?: string;
    installmentsCount?: string;
    categoryId?: number | null;
    isSubscription?: boolean;
  }): void {
    const {
      description = 'Notebook',
      totalValue = '300',
      purchaseDate = '',
      installmentsCount = '',
      categoryId = null,
      isSubscription = false
    } = overrides;

    if (!purchasePanel()) {
      openPurchasePanel();
    }
    component.form.controls.description.setValue(description);
    component.form.controls.totalValue.setValue(totalValue);
    component.form.controls.purchaseDate.setValue(purchaseDate);
    component.form.controls.installmentsCount.setValue(installmentsCount);
    component.form.controls.categoryId.setValue(categoryId);
    component.form.controls.isSubscription.setValue(isSubscription);
  }

  function submitPurchaseForm(): void {
    component.onSubmit();
    fixture.detectChanges();
  }

  it('deve criar o componente e converter creditCardId da rota para number', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
    expect(component.creditCardId).toBe(1);
    expect(typeof component.creditCardId).toBe('number');
  });

  // --- Compra (POST /api/creditcard/{creditCardId}/purchases) ---

  it('criterio 1: criacao com sucesso (todos os campos) envia CreditCardPurchaseRequest completo, com isSubscription:true, reseta o formulario e recarrega a fatura com o mesmo month/year exibido', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.createPurchase.and.returnValue(of(notebookInstallment));

    fillPurchaseForm({
      description: 'Notebook',
      totalValue: '300',
      purchaseDate: '2026-08-04',
      installmentsCount: '3',
      categoryId: 3,
      isSubscription: true
    });
    submitPurchaseForm();

    const expectedRequest: CreditCardPurchaseRequest = {
      description: 'Notebook',
      totalValue: 300,
      purchaseDate: '2026-08-04',
      installmentsCount: 3,
      categoryId: 3,
      isSubscription: true
    };
    expect(creditCardServiceSpy.createPurchase).toHaveBeenCalledWith(1, expectedRequest);
    const sentRequest = creditCardServiceSpy.createPurchase.calls.mostRecent().args[1];
    expect(typeof sentRequest.totalValue).toBe('number');
    expect(typeof sentRequest.installmentsCount).toBe('number');
    expect(typeof sentRequest.categoryId).toBe('number');

    expect(component.createError).toBeNull();
    expect(component.form.controls.description.value).toBe('');

    // fatura recarregada com o mesmo month/year exibido (invoiceMonth/invoiceYear da ultima resposta)
    expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 8, 2026);
  });

  it('criterio 2: criacao com sucesso somente com campos obrigatorios omite purchaseDate/installmentsCount/categoryId do payload', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.createPurchase.and.returnValue(of(notebookInstallment));

    fillPurchaseForm({ description: 'Notebook', totalValue: '300' });
    submitPurchaseForm();

    expect(creditCardServiceSpy.createPurchase).toHaveBeenCalled();
    const sentRequest = creditCardServiceSpy.createPurchase.calls.mostRecent().args[1];
    expect('purchaseDate' in sentRequest).toBeFalse();
    expect('installmentsCount' in sentRequest).toBeFalse();
    expect('categoryId' in sentRequest).toBeFalse();
    expect(sentRequest.isSubscription).toBeFalse();

    expect(component.form.controls.description.value).toBe('');
  });

  it('criterio 3: isSubscription e sempre enviado explicitamente (false quando o usuario nao interage com o campo)', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.createPurchase.and.returnValue(of(notebookInstallment));

    fillPurchaseForm({ description: 'Notebook', totalValue: '300' });
    submitPurchaseForm();

    const sentRequest = creditCardServiceSpy.createPurchase.calls.mostRecent().args[1];
    expect('isSubscription' in sentRequest).toBeTrue();
    expect(sentRequest.isSubscription).toBe(false);
  });

  it('criterio 4: description vazia bloqueia envio e marca campo obrigatorio', () => {
    fixture.detectChanges();
    fillPurchaseForm({ description: '' });

    submitPurchaseForm();

    expect(creditCardServiceSpy.createPurchase).not.toHaveBeenCalled();
    expect(component.form.controls.description.hasError('required')).toBeTrue();
  });

  it('criterio 5: description acima de 100 caracteres bloqueia envio', () => {
    fixture.detectChanges();
    fillPurchaseForm({ description: 'a'.repeat(101) });

    submitPurchaseForm();

    expect(creditCardServiceSpy.createPurchase).not.toHaveBeenCalled();
    expect(component.form.controls.description.hasError('maxlength')).toBeTrue();
  });

  it('criterio 6: totalValue ausente, zero ou negativo bloqueia envio', () => {
    fixture.detectChanges();

    fillPurchaseForm({ totalValue: '' });
    submitPurchaseForm();
    expect(creditCardServiceSpy.createPurchase).not.toHaveBeenCalled();
    expect(component.form.controls.totalValue.hasError('required')).toBeTrue();

    fillPurchaseForm({ totalValue: '0' });
    submitPurchaseForm();
    expect(creditCardServiceSpy.createPurchase).not.toHaveBeenCalled();
    expect(component.form.controls.totalValue.hasError('notPositive')).toBeTrue();

    fillPurchaseForm({ totalValue: '-10' });
    submitPurchaseForm();
    expect(creditCardServiceSpy.createPurchase).not.toHaveBeenCalled();
    expect(component.form.controls.totalValue.hasError('notPositive')).toBeTrue();
  });

  it('criterio 7: installmentsCount fora do intervalo 1-48 bloqueia envio', () => {
    fixture.detectChanges();

    fillPurchaseForm({ installmentsCount: '0' });
    submitPurchaseForm();
    expect(creditCardServiceSpy.createPurchase).not.toHaveBeenCalled();
    expect(component.form.controls.installmentsCount.hasError('outOfRange')).toBeTrue();

    fillPurchaseForm({ installmentsCount: '49' });
    submitPurchaseForm();
    expect(creditCardServiceSpy.createPurchase).not.toHaveBeenCalled();
    expect(component.form.controls.installmentsCount.hasError('outOfRange')).toBeTrue();
  });

  it('criterio 8: erro 400 ao criar exibe mensagem generica, mantem formulario preenchido e nao recarrega a fatura', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.getInvoice.calls.reset();
    creditCardServiceSpy.createPurchase.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );

    fillPurchaseForm({ description: 'Notebook', totalValue: '300' });
    submitPurchaseForm();

    expect(component.createError).toBeTruthy();
    expect(component.form.controls.description.value).toBe('Notebook');
    expect(creditCardServiceSpy.getInvoice).not.toHaveBeenCalled();
  });

  it('criterio 9: erro de rede ao criar exibe mensagem de conexao distinta do erro 400 e mantem formulario', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.createPurchase.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fillPurchaseForm({ description: 'Notebook', totalValue: '300' });
    submitPurchaseForm();
    const networkErrorMessage = component.createError;

    creditCardServiceSpy.createPurchase.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );
    submitPurchaseForm();
    const badRequestMessage = component.createError;

    expect(networkErrorMessage).toBeTruthy();
    expect(networkErrorMessage).not.toBe(badRequestMessage);
    expect(component.form.controls.description.value).toBe('Notebook');
  });

  it('criterio 10: resposta unica do POST nao e usada como retrato completo da compra - a lista exibida vem apenas do proximo GET da fatura', () => {
    setupWithInvoice({ ...augustInvoice, installments: [] });
    creditCardServiceSpy.createPurchase.and.returnValue(of(notebookInstallment));
    creditCardServiceSpy.getInvoice.and.returnValue(of(augustInvoice));

    fillPurchaseForm({ description: 'Notebook', totalValue: '1200', installmentsCount: '12' });
    submitPurchaseForm();

    expect(component.invoice).toEqual(augustInvoice);
    expect(component.invoice?.installments.length).toBe(2);
  });

  // --- Fatura (GET /api/creditcard/{creditCardId}/fatura) ---

  it('criterio 11: carregamento inicial com sucesso e parcelas envia GET sem month/year e exibe cabecalho + uma linha por parcela', () => {
    setupWithInvoice(augustInvoice);

    expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, undefined, undefined);

    const rows = rowsText();
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain('Notebook');
    expect(rows[0]).toContain('1/3');
    expect(rows[1]).toContain('Netflix');
    expect(rows[1]).toContain('1/1');

    const header = fixture.nativeElement.textContent as string;
    expect(header).toContain('139,90');
    expect(header).toContain('17/08/2026');
  });

  it('criterio 11 (caso de borda): indicacao de isSubscription exibida apenas na parcela com isSubscription true', () => {
    setupWithInvoice(augustInvoice);

    const rows = rowsText();
    expect(rows[0]).not.toContain('Assinatura');
    expect(rows[1]).toContain('Assinatura');
  });

  it('criterio 12: fatura sem parcelas exibe estado vazio, sem linhas e sem erro, mantendo cabecalho', () => {
    setupWithInvoice({ ...augustInvoice, installments: [] });

    expect(component.invoiceError).toBeNull();
    expect(rowsText().length).toBe(0);

    const emptyState = fixture.nativeElement.querySelector('.invoice-empty');
    expect(emptyState).toBeTruthy();

    const header = fixture.nativeElement.textContent as string;
    expect(header).toContain('17/08/2026');
  });

  it('criterio 13: erro de rede ao carregar a fatura exibe mensagem de erro distinta do estado vazio, sem renderizar fatura parcial', () => {
    creditCardServiceSpy.getInvoice.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fixture.detectChanges();

    expect(component.invoiceError).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.invoice-empty')).toBeFalsy();
    expect(rowsText().length).toBe(0);

    const errorEl = fixture.nativeElement.querySelector('.invoice-error');
    expect(errorEl).toBeTruthy();
  });

  it('criterio 14: navegacao para o mes anterior envia month/year do mes anterior, com rollover de ano quando invoiceMonth e janeiro', () => {
    setupWithInvoice({ ...augustInvoice, invoiceMonth: 1, invoiceYear: 2026 });
    creditCardServiceSpy.getInvoice.and.returnValue(of({ ...augustInvoice, invoiceMonth: 12, invoiceYear: 2025 }));

    component.previousMonth();
    fixture.detectChanges();

    expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 12, 2025);
    expect(component.invoice?.invoiceMonth).toBe(12);
    expect(component.invoice?.invoiceYear).toBe(2025);
  });

  it('criterio 14 (sem rollover): navegacao para o mes anterior em mes diferente de janeiro', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.getInvoice.and.returnValue(of({ ...augustInvoice, invoiceMonth: 7 }));

    component.previousMonth();

    expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 7, 2026);
  });

  it('criterio 15: navegacao para o proximo mes envia month/year do proximo mes, com rollover de ano quando invoiceMonth e dezembro', () => {
    setupWithInvoice({ ...augustInvoice, invoiceMonth: 12, invoiceYear: 2026 });
    creditCardServiceSpy.getInvoice.and.returnValue(of({ ...augustInvoice, invoiceMonth: 1, invoiceYear: 2027 }));

    component.nextMonth();
    fixture.detectChanges();

    expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 1, 2027);
    expect(component.invoice?.invoiceMonth).toBe(1);
    expect(component.invoice?.invoiceYear).toBe(2027);
  });

  it('criterio 15 (sem rollover): navegacao para o proximo mes em mes diferente de dezembro', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.getInvoice.and.returnValue(of({ ...augustInvoice, invoiceMonth: 9 }));

    component.nextMonth();

    expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 9, 2026);
  });

  it('criterio 15 (caso de borda): se a navegacao falhar, a fatura anterior continua como referencia para a proxima tentativa', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.getInvoice.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    component.nextMonth();
    fixture.detectChanges();

    expect(component.invoiceError).toBeTruthy();

    creditCardServiceSpy.getInvoice.and.returnValue(of({ ...augustInvoice, invoiceMonth: 9 }));
    component.nextMonth();

    expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 9, 2026);
  });

  it('criterio 16: erro 401 ao carregar a fatura e tratado como erro generico (mesma mensagem de erro de carregamento)', () => {
    creditCardServiceSpy.getInvoice.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))
    );

    fixture.detectChanges();
    const message401 = component.invoiceError;

    creditCardServiceSpy.getInvoice.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    component.loadInvoice();
    const messageNetwork = component.invoiceError;

    expect(message401).toBeTruthy();
    expect(message401).toBe(messageNetwork);
  });

  it('criterio 16: erro 401 ao criar compra e tratado como erro generico (mesma mensagem de erro de conexao)', () => {
    setupWithInvoice(augustInvoice);
    creditCardServiceSpy.createPurchase.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))
    );

    fillPurchaseForm({ description: 'Notebook', totalValue: '300' });
    submitPurchaseForm();
    const message401 = component.createError;

    creditCardServiceSpy.createPurchase.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    submitPurchaseForm();
    const messageNetwork = component.createError;

    expect(message401).toBeTruthy();
    expect(message401).toBe(messageNetwork);
  });

  // --- categoryId opcional (select de categoria) ---

  it('caso de borda: select de categoria oferece "Nenhuma" como opcao padrao (null) e demais opcoes com categoryId numerico', () => {
    setupWithCategories([alimentacaoCategory]);
    setupWithInvoice({ ...augustInvoice, installments: [] });
    openPurchasePanel();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#purchase-category');
    expect(select).toBeTruthy();
    const options = Array.from(select.options).map((o) => o.textContent?.trim());
    expect(options[0]).toContain('Nenhuma');

    expect(component.categories).toEqual([alimentacaoCategory]);
  });

  // --- UX-6: identificacao do cartao + link de volta (achado #2) ---

  it('UX-6 criterio 1: cartao encontrado exibe nome, bandeira e ultimos 4 digitos no titulo', () => {
    creditCardServiceSpy.getAll.and.returnValue(of({ creditCardResponses: [visaCard] } as CreditCardResponseList));
    setupWithInvoice(augustInvoice);

    expect(creditCardServiceSpy.getAll).toHaveBeenCalled();
    expect(component.creditCard).toEqual(visaCard);

    const title = fixture.nativeElement.querySelector('.invoice__title').textContent as string;
    expect(title).toContain('Meu Cartão');
    expect(title).toContain('Visa');
    expect(title).toContain('1234');
  });

  it('UX-6 criterio 2: cartao nao encontrado na lista exibe titulo generico "Fatura", sem bloquear a fatura', () => {
    creditCardServiceSpy.getAll.and.returnValue(
      of({ creditCardResponses: [{ ...visaCard, creditCardId: 999 }] } as CreditCardResponseList)
    );
    setupWithInvoice(augustInvoice);

    expect(component.creditCard).toBeNull();
    const title = (fixture.nativeElement.querySelector('.invoice__title').textContent as string).trim();
    expect(title).toBe('Fatura');
    expect(rowsText().length).toBe(2);
  });

  it('UX-6 criterio 3: falha ao carregar a lista de cartoes cai no fallback "Fatura", sem bloquear fatura/formulario', () => {
    creditCardServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    setupWithInvoice(augustInvoice);

    expect(component.creditCard).toBeNull();
    const title = (fixture.nativeElement.querySelector('.invoice__title').textContent as string).trim();
    expect(title).toBe('Fatura');
    expect(component.invoiceError).toBeNull();
    expect(rowsText().length).toBe(2);
  });

  it('UX-6 criterio 4: link de volta para /credit-cards esta sempre presente no DOM, independente do estado', () => {
    creditCardServiceSpy.getInvoice.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    fixture.detectChanges();

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a[routerLink="/credit-cards"]');
    expect(link).toBeTruthy();
    expect(link.textContent).toContain('cartões');
  });

  // --- UX-6: CurrencyPipe/DatePipe (achado #3) ---

  it('UX-6 criterio 5: total e vencimento da fatura sao exibidos via currency/date pipe, nunca crus', () => {
    setupWithInvoice(augustInvoice);

    const summaryText = fixture.nativeElement.querySelector('.invoice__summary').textContent as string;
    expect(summaryText).not.toContain('139.9');
    expect(summaryText).not.toContain('2026-08-17');
    expect(summaryText).toContain('139,90');
    expect(summaryText).toContain('17/08/2026');
  });

  it('UX-6 criterio 6: valor e data de cada parcela sao exibidos via currency/date pipe', () => {
    setupWithInvoice(augustInvoice);

    const rows = rowsText();
    expect(rows[0]).not.toContain('2026-08-04');
    expect(rows[0]).toContain('04/08/2026');
    expect(rows[0]).toContain('R$');
    expect(rows[0]).toContain('100,00');

    expect(rows[1]).not.toContain('2026-08-02');
    expect(rows[1]).toContain('02/08/2026');
    expect(rows[1]).toContain('39,90');
  });


  // --- UX-6: hierarquia tabular das parcelas (achado #4) ---

  it('UX-6 criterio 9 / UX-8 criterio 22: cabecalho de colunas precede a lista, com os 4 rotulos na nova ordem (Valor por ultimo)', () => {
    setupWithInvoice(augustInvoice);

    const header = fixture.nativeElement.querySelector('.installment-list__header');
    expect(header).toBeTruthy();

    const labels = Array.from(header.querySelectorAll('span') as NodeListOf<HTMLElement>).map((s) => s.textContent?.trim());
    expect(labels).toEqual(['Descrição', 'Parcela', 'Data', 'Valor']);

    const list = fixture.nativeElement.querySelector('.installment-list');
    expect(header.nextElementSibling).toBe(list);
  });

  it('UX-6 criterio 10: cabecalho de colunas fica oculto na viewport padrao dos testes (< 960px)', () => {
    setupWithInvoice(augustInvoice);

    const header: HTMLElement = fixture.nativeElement.querySelector('.installment-list__header');
    expect(getComputedStyle(header).display).toBe('none');
  });

  it('UX-6 criterio 11: valor da parcela (.installment-item__value) tem font-weight 700', () => {
    setupWithInvoice(augustInvoice);

    const valueEl: HTMLElement = fixture.nativeElement.querySelector('.installment-item__value');
    expect(getComputedStyle(valueEl).fontWeight).toBe('700');
  });

  it('UX-6 criterio 13: estado vazio nao renderiza cabecalho nem lista de parcelas', () => {
    setupWithInvoice({ ...augustInvoice, installments: [] });

    expect(fixture.nativeElement.querySelector('.installment-list__header')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.installment-list')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.invoice-empty')).toBeTruthy();
  });

  // --- UX-6: achado #5 agrupado ---

  it('UX-6 criterio 14: .invoice__nav tem flex-wrap: wrap', () => {
    fixture.detectChanges();

    const nav: HTMLElement = fixture.nativeElement.querySelector('.invoice__nav');
    expect(getComputedStyle(nav).flexWrap).toBe('wrap');
  });

  // --- UX-8: resumo da fatura com hierarquia ---

  function el(selector: string): HTMLElement {
    return fixture.nativeElement.querySelector(selector);
  }

  function fontSizePx(selector: string): number {
    return parseFloat(getComputedStyle(el(selector)).fontSize);
  }

  it('UX-8 criterio 12: .invoice__month exibe "Dezembro de 2026" entre os botoes dentro de .invoice__nav, sem "Mês/Ano:"', () => {
    setupWithInvoice({ ...augustInvoice, invoiceMonth: 12, invoiceYear: 2026 });

    const nav = el('.invoice__nav');
    const month = el('.invoice__month');
    expect(month.textContent?.trim()).toBe('Dezembro de 2026');
    expect(month.parentElement).toBe(nav);

    const navChildren = Array.from(nav.children);
    const prev = nav.querySelector('.invoice-nav__prev')!;
    const next = nav.querySelector('.invoice-nav__next')!;
    expect(prev.textContent).toContain('Mês anterior');
    expect(next.textContent).toContain('Próximo mês');
    expect(navChildren.indexOf(prev)).toBeLessThan(navChildren.indexOf(month));
    expect(navChildren.indexOf(month)).toBeLessThan(navChildren.indexOf(next));

    expect(fixture.nativeElement.textContent).not.toContain('Mês/Ano:');
  });

  it('UX-8 criterio 13: nomes dos 12 meses por extenso', () => {
    const expected = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    setupWithInvoice({ ...augustInvoice, invoiceMonth: 1, invoiceYear: 2027 });

    expected.forEach((name, i) => {
      component.invoice = { ...augustInvoice, invoiceMonth: i + 1, invoiceYear: 2027 };
      fixture.detectChanges();
      expect(el('.invoice__month').textContent?.trim()).toBe(`${name} de 2027`);
    });
  });

  it('UX-8 caso de borda: invoiceMonth fora de 1-12 exibe fallback "{mes}/{ano}" sem erro', () => {
    setupWithInvoice({ ...augustInvoice, invoiceMonth: 13, invoiceYear: 2027 });

    expect(el('.invoice__month').textContent?.trim()).toBe('13/2027');
  });

  it('UX-8 criterio 14: Próximo mês chama getInvoice(id, 1, 2027) e atualiza o rotulo para "Janeiro de 2027"', () => {
    setupWithInvoice({ ...augustInvoice, invoiceMonth: 12, invoiceYear: 2026 });
    creditCardServiceSpy.getInvoice.and.returnValue(of({ ...augustInvoice, invoiceMonth: 1, invoiceYear: 2027 }));

    (el('.invoice-nav__next') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 1, 2027);
    expect(el('.invoice__month').textContent?.trim()).toBe('Janeiro de 2027');
  });

  it('UX-8 criterio 15: total em destaque com rotulo "Total da fatura", maior fonte da secao e peso 700', () => {
    creditCardServiceSpy.getAll.and.returnValue(of({ creditCardResponses: [visaCard] } as CreditCardResponseList));
    setupWithInvoice({ ...augustInvoice, totalValue: 1240.75 });

    const summary = el('.invoice__summary');
    const total = el('.invoice__total');
    expect(total.textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 1.240,75');
    expect(summary.textContent).toContain('Total da fatura');
    expect(summary.textContent!.indexOf('Total da fatura')).toBeLessThan(summary.textContent!.indexOf('1.240,75'));

    const totalSize = fontSizePx('.invoice__total');
    expect(totalSize).toBeGreaterThan(fontSizePx('.invoice__title'));
    expect(totalSize).toBeGreaterThan(fontSizePx('.invoice__month'));
    expect(totalSize).toBeGreaterThan(fontSizePx('.invoice__due'));
    expect(getComputedStyle(total).fontWeight).toBe('700');
  });

  it('UX-8 criterio 16: .invoice__due exibe "Vence em 10/01/2027" com fonte <= 14px', () => {
    setupWithInvoice({ ...augustInvoice, dueDate: '2027-01-10' });

    expect(el('.invoice__due').textContent?.trim()).toBe('Vence em 10/01/2027');
    expect(fontSizePx('.invoice__due')).toBeLessThanOrEqual(14);
  });

  it('UX-8 criterio 17: .invoice__title fica fora de .invoice__nav e mantem nome, bandeira e mascara', () => {
    creditCardServiceSpy.getAll.and.returnValue(of({ creditCardResponses: [visaCard] } as CreditCardResponseList));
    setupWithInvoice(augustInvoice);

    const title = el('.invoice__title');
    expect(title.closest('.invoice__nav')).toBeNull();
    expect(title.textContent).toContain('Meu Cartão');
    expect(title.textContent).toContain('Visa');
    expect(title.textContent).toContain('•••• 1234');
  });

  it('UX-8 criterio 18: sem .invoice__month e botoes desabilitados enquanto a fatura nao carregou', () => {
    const pending = new Subject<CreditCardInvoiceResponse>();
    creditCardServiceSpy.getInvoice.and.returnValue(pending.asObservable());
    fixture.detectChanges();

    expect(el('.invoice__month')).toBeNull();
    expect((el('.invoice-nav__prev') as HTMLButtonElement).disabled).toBeTrue();
    expect((el('.invoice-nav__next') as HTMLButtonElement).disabled).toBeTrue();
  });

  it('UX-8 criterio 18: sem .invoice__month e botoes desabilitados quando a fatura falha', () => {
    creditCardServiceSpy.getInvoice.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );
    fixture.detectChanges();

    expect(el('.invoice__month')).toBeNull();
    expect((el('.invoice-nav__prev') as HTMLButtonElement).disabled).toBeTrue();
    expect((el('.invoice-nav__next') as HTMLButtonElement).disabled).toBeTrue();
  });

  // --- UX-8: tabela de parcelas alinhada ---

  function installmentItems(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.installment-item'));
  }

  it('UX-8 criterio 19: badge "Assinatura" fica dentro da descricao e a linha tem exatamente 4 filhos', () => {
    setupWithInvoice(augustInvoice);

    const netflixRow = installmentItems()[1];
    const badge = netflixRow.querySelector('.installment-item__subscription')!;
    expect(badge.textContent?.trim()).toBe('Assinatura');
    expect(badge.closest('.installment-item__description')).toBeTruthy();
    expect(netflixRow.children.length).toBe(4);
  });

  it('UX-8 criterio 20: sem badge quando isSubscription e false', () => {
    setupWithInvoice(augustInvoice);

    expect(installmentItems()[0].querySelector('.installment-item__subscription')).toBeNull();
  });

  it('UX-8 criterio 21: badge com estilo de pill (inline-block, 11px, fundo #efe6cc)', () => {
    setupWithInvoice(augustInvoice);

    const style = getComputedStyle(el('.installment-item__subscription'));
    expect(style.display).toBe('inline-block');
    expect(style.fontSize).toBe('11px');
    expect(style.backgroundColor).toBe('rgb(239, 230, 204)');
  });

  it('UX-8 criterio 22: filhos de cada linha na ordem description, installments, date, value', () => {
    setupWithInvoice(augustInvoice);

    installmentItems().forEach((row) => {
      expect(Array.from(row.children).map((c) => c.className)).toEqual([
        'installment-item__description',
        'installment-item__installments',
        'installment-item__date',
        'installment-item__value'
      ]);
    });
  });

  it('UX-8 criterio 24: divisoria solida entre linhas, exceto na ultima', () => {
    setupWithInvoice({
      ...augustInvoice,
      installments: [
        notebookInstallment,
        netflixInstallment,
        { ...notebookInstallment, creditCardInstallmentId: 12 }
      ]
    });

    const rows = installmentItems();
    expect(rows.length).toBe(3);
    expect(getComputedStyle(rows[0]).borderBottomStyle).toBe('solid');
    expect(getComputedStyle(rows[1]).borderBottomStyle).toBe('solid');
    expect(getComputedStyle(rows[2]).borderBottomStyle).toBe('none');
  });

  // --- UX-11: formulario de compra sob demanda (painel inline) ---

  describe('UX-11', () => {
    const decemberInvoice: CreditCardInvoiceResponse = {
      ...augustInvoice,
      invoiceMonth: 12,
      invoiceYear: 2026,
      dueDate: '2027-01-10'
    };

    function descriptionInput(): HTMLInputElement {
      return fixture.nativeElement.querySelector('#purchase-description');
    }

    function typeInto(input: HTMLInputElement, value: string): void {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    function clickSubmit(): void {
      (fixture.nativeElement.querySelector('.purchase-form__submit') as HTMLButtonElement).click();
      fixture.detectChanges();
    }

    function expectPanelRightAfterHeader(): void {
      const form = purchasePanel();
      expect(form).toBeTruthy();
      expect(form!.previousElementSibling?.classList).toContain('invoice__header');
      expect(document.activeElement).toBe(descriptionInput());
    }

    function follows(a: Element, b: Element): boolean {
      return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    }

    it('criterio 15: fechado por padrao; .invoice__header com titulo e botao, entre o link de voltar e a navegacao', () => {
      setupWithInvoice(decemberInvoice);

      expect(purchasePanel()).toBeNull();
      const header = el('.invoice__header');
      expect(header).toBeTruthy();
      expect(header.querySelector('h1.invoice__title')).toBeTruthy();

      const button = header.querySelector('.invoice__new-purchase') as HTMLButtonElement;
      expect(button).toBeTruthy();
      expect(button.getAttribute('type')).toBe('button');
      expect(button.textContent?.trim()).toBe('+ Nova compra');
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.getAttribute('aria-controls')).toBe('purchase-form');

      expect(follows(el('.invoice__back-link'), header)).toBeTrue();
      expect(follows(header, el('.invoice__nav'))).toBeTrue();
      expect(el('.invoice__title').closest('.invoice__nav')).toBeNull();
    });

    it('criterio 16: clicar no botao abre o painel entre .invoice__header e .invoice__nav e foca a descricao', () => {
      setupWithInvoice(decemberInvoice);

      openPurchasePanel();

      const form = purchasePanel()!;
      expect(form.id).toBe('purchase-form');
      expect(form.closest('.invoice')).toBeTruthy();
      expectPanelRightAfterHeader();
      expect(follows(form, el('.invoice__nav'))).toBeTrue();
      expect(newPurchaseButton().disabled).toBeFalse();
      expect(newPurchaseButton().getAttribute('aria-expanded')).toBe('true');
      expect(form.querySelector('h2')?.textContent?.trim()).toBe('Nova compra');
    });

    it('criterio 17: clicar de novo com o painel aberto nao reseta e foca a descricao', () => {
      setupWithInvoice(decemberInvoice);
      openPurchasePanel();
      typeInto(descriptionInput(), 'Mercado');
      newPurchaseButton().focus();

      openPurchasePanel();

      expect(fixture.nativeElement.querySelectorAll('.purchase-form').length).toBe(1);
      expect(descriptionInput().value).toBe('Mercado');
      expect(document.activeElement).toBe(descriptionInput());
    });

    it('criterio 18: Cancelar fecha sem POST, devolve o foco ao botao e reabre com valores iniciais', () => {
      setupWithInvoice(decemberInvoice);
      fillPurchaseForm({ installmentsCount: '3', categoryId: 3, isSubscription: true, purchaseDate: '2026-12-01' });
      component.createError = 'erro anterior';
      fixture.detectChanges();

      const cancel = fixture.nativeElement.querySelector('.purchase-form__cancel') as HTMLButtonElement;
      expect(cancel.getAttribute('type')).toBe('button');
      cancel.click();
      fixture.detectChanges();

      expect(purchasePanel()).toBeNull();
      expect(creditCardServiceSpy.createPurchase).not.toHaveBeenCalled();
      expect(component.createError).toBeNull();
      expect(document.activeElement).toBe(newPurchaseButton());

      openPurchasePanel();
      expect(component.form.getRawValue()).toEqual({
        description: '',
        totalValue: '',
        purchaseDate: '',
        installmentsCount: '',
        categoryId: null,
        isSubscription: false
      });
      expect(descriptionInput().value).toBe('');
    });

    it('criterio 19: sucesso recarrega a fatura exibida, fecha o painel e foca o botao', () => {
      setupWithInvoice(decemberInvoice);
      creditCardServiceSpy.getInvoice.calls.reset();
      creditCardServiceSpy.createPurchase.and.returnValue(of(notebookInstallment));

      fillPurchaseForm({});
      clickSubmit();

      expect(creditCardServiceSpy.createPurchase).toHaveBeenCalled();
      expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 12, 2026);
      expect(purchasePanel()).toBeNull();
      expect(document.activeElement).toBe(newPurchaseButton());
    });

    for (const status of [400, 0]) {
      it(`criterio 20: erro ${status} mantem o painel aberto com dados e alerta, sem foco no botao`, () => {
        setupWithInvoice(decemberInvoice);
        creditCardServiceSpy.createPurchase.and.returnValue(throwError(() => new HttpErrorResponse({ status })));

        fillPurchaseForm({ description: 'Mercado' });
        fixture.detectChanges();
        descriptionInput().focus();
        clickSubmit();

        expect(purchasePanel()).toBeTruthy();
        expect(descriptionInput().value).toBe('Mercado');
        expect(purchasePanel()!.querySelector('[role="alert"]')?.textContent?.trim()).toBe(component.createError!);
        expect(document.activeElement).not.toBe(newPurchaseButton());
      });
    }

    it('criterio 21: painel disponivel com a fatura carregando', () => {
      creditCardServiceSpy.getInvoice.and.returnValue(new Subject<CreditCardInvoiceResponse>());
      fixture.detectChanges();

      openPurchasePanel();

      expect(el('.loading-state')).toBeTruthy();
      expectPanelRightAfterHeader();
    });

    it('criterio 21: painel disponivel com erro na fatura', () => {
      creditCardServiceSpy.getInvoice.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
      fixture.detectChanges();

      openPurchasePanel();

      expect(el('.invoice-error')).toBeTruthy();
      expectPanelRightAfterHeader();
    });

    it('caso de borda: navegar de mes com o painel aberto nao fecha nem reseta o painel', () => {
      setupWithInvoice(decemberInvoice);
      openPurchasePanel();
      typeInto(descriptionInput(), 'Mercado');

      (el('.invoice-nav__next') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(creditCardServiceSpy.getInvoice).toHaveBeenCalledWith(1, 1, 2027);
      expect(purchasePanel()).toBeTruthy();
      expect(descriptionInput().value).toBe('Mercado');
    });

    it('criterio 22: estilo do painel inline (superficie, borda, raio 12px, sem sombra, sem .card)', () => {
      setupWithInvoice(decemberInvoice);
      openPurchasePanel();

      const style = getComputedStyle(purchasePanel()!);
      expect(style.backgroundColor).toBe('rgb(255, 255, 255)');
      expect(style.borderTopStyle).toBe('solid');
      expect(style.borderTopLeftRadius).toBe('12px');
      expect(style.boxShadow).toBe('none');
      expect(purchasePanel()!.classList).not.toContain('card');
    });

    it('criterio 23: a pagina tem exatamente um section filho com o painel aberto', () => {
      setupWithInvoice(decemberInvoice);
      openPurchasePanel();

      const page = el('.credit-card-detail-page');
      const sections = Array.from(page.children).filter((child) => child.tagName === 'SECTION');
      expect(sections.length).toBe(1);
      expect(sections[0].classList).toContain('invoice');
    });
  });
});
