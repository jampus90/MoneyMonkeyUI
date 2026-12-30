import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { of, throwError, Subject } from 'rxjs';

import { CreditCardsComponent } from './credit-cards.component';
import { CreditCardService } from '../../core/services/credit-card.service';
import { CreditCardResponse } from '../../core/models/credit-card.model';
import { BankAccountService } from '../../core/services/bank-account.service';
import { BankAccountResponse } from '../../core/models/bank-account.model';
import { BankAccountType, CardBrand } from '../../core/models/enums.model';

registerLocaleData(localePt);

describe('CreditCardsComponent', () => {
  let fixture: ComponentFixture<CreditCardsComponent>;
  let component: CreditCardsComponent;
  let creditCardServiceSpy: jasmine.SpyObj<CreditCardService>;
  let bankAccountServiceSpy: jasmine.SpyObj<BankAccountService>;

  const nubankCard: CreditCardResponse = {
    creditCardId: 1,
    name: 'Nubank',
    brand: CardBrand.Mastercard,
    lastFourDigits: '1234',
    closingDay: 10,
    dueDay: 17,
    creditLimit: 5000
  };

  const interCard: CreditCardResponse = {
    creditCardId: 2,
    name: 'Inter',
    brand: CardBrand.Visa,
    lastFourDigits: '5678',
    closingDay: 5,
    dueDay: 12
  };

  function setupWithList(response: CreditCardResponse[]) {
    creditCardServiceSpy.getAll.and.returnValue(of({ creditCardResponses: response }));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    creditCardServiceSpy = jasmine.createSpyObj('CreditCardService', ['getAll', 'create']);
    creditCardServiceSpy.getAll.and.returnValue(of({ creditCardResponses: [] }));

    bankAccountServiceSpy = jasmine.createSpyObj('BankAccountService', ['getAll']);
    bankAccountServiceSpy.getAll.and.returnValue(of({ bankAccountResponses: [], totalBalance: 0, creditCardBalance: 0 }));

    await TestBed.configureTestingModule({
      imports: [CreditCardsComponent],
      providers: [
        { provide: CreditCardService, useValue: creditCardServiceSpy },
        { provide: BankAccountService, useValue: bankAccountServiceSpy },
        { provide: LOCALE_ID, useValue: 'pt-BR' },
        provideRouter([])
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CreditCardsComponent);
    component = fixture.componentInstance;
  });

  function rowsText(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.credit-card-item')).map(
      (el) => (el as HTMLElement).textContent ?? ''
    );
  }

  function newButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.credit-cards-list__new');
  }

  function panel(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.credit-card-form');
  }

  // UX-11: o formulario e sob demanda; abre pelo botao do cabecalho.
  function openPanel(): void {
    newButton().click();
    fixture.detectChanges();
  }

  function fillRequiredFields(overrides: {
    name?: string;
    brand?: CardBrand | null;
    lastFourDigits?: string;
    closingDay?: string;
    dueDay?: string;
    creditLimit?: string;
  }): void {
    const {
      name = 'Nubank',
      brand = CardBrand.Mastercard,
      lastFourDigits = '1234',
      closingDay = '10',
      dueDay = '17',
      creditLimit = ''
    } = overrides;

    if (!panel()) {
      openPanel();
    }
    component.form.controls.name.setValue(name);
    component.form.controls.brand.setValue(brand);
    component.form.controls.lastFourDigits.setValue(lastFourDigits);
    component.form.controls.closingDay.setValue(closingDay);
    component.form.controls.dueDay.setValue(dueDay);
    component.form.controls.creditLimit.setValue(creditLimit);
  }

  function submitCreateForm(): void {
    component.onSubmit();
    fixture.detectChanges();
  }

  it('deve criar o componente', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('mostra os cartoes importados com link para a propria fatura e ignora as outras contas', () => {
    const imported: BankAccountResponse = {
      bankAccountId: 7,
      bankConnectionId: 1,
      institutionName: 'Banco X',
      name: 'Black',
      type: BankAccountType.CartaoCredito,
      number: '•••• 9437',
      balance: 10,
      currencyCode: 'BRL',
      updatedAt: '2026-12-29T00:00:00Z',
      creditLimit: 3000,
      billClosingDate: '2026-12-30',
      billDueDate: '2027-01-04'
    };
    bankAccountServiceSpy.getAll.and.returnValue(
      of({
        bankAccountResponses: [imported, { ...imported, bankAccountId: 8, name: 'Corrente', type: BankAccountType.Corrente }],
        totalBalance: 0,
        creditCardBalance: 0
      })
    );
    setupWithList([]);

    const rows = rowsText();
    expect(rows.length).toBe(1);
    expect(rows[0]).toContain('Importado · Banco X');
    expect(rows[0]).toContain('Fecha em 30/12');
    expect(fixture.nativeElement.querySelector('.credit-card-item__link').getAttribute('href')).toBe('/credit-cards/imported/7');
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeNull();
  });

  it('falha ao buscar os importados nao afeta os cartoes cadastrados', () => {
    bankAccountServiceSpy.getAll.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    setupWithList([nubankCard]);
    expect(rowsText().length).toBe(1);
    expect(fixture.nativeElement.querySelector('.list-error')).toBeNull();
  });

  // --- Listagem ---

  it('criterio 1: listagem com sucesso renderiza uma linha por CreditCardResponse com name, brand, lastFourDigits, closingDay, dueDay e creditLimit quando presente', () => {
    setupWithList([nubankCard, interCard]);

    expect(creditCardServiceSpy.getAll).toHaveBeenCalled();
    expect(component.creditCards).toEqual([nubankCard, interCard]);

    const rows = rowsText();
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain('Nubank');
    expect(rows[0]).toContain('Mastercard');
    expect(rows[0]).toContain('1234');
    expect(rows[0]).toContain('10');
    expect(rows[0]).toContain('17');
    expect(rows[0]).toContain('5.000,00');

    expect(rows[1]).toContain('Inter');
    expect(rows[1]).toContain('Visa');
    expect(rows[1]).toContain('5678');
  });

  it('UX-6 criterio 7: creditLimit e exibido via CurrencyPipe (BRL), sem o valor cru no DOM', () => {
    setupWithList([nubankCard]);

    const rows = rowsText();
    expect(rows[0]).not.toContain('5000');
    expect(rows[0]).toContain('R$');
    expect(rows[0]).toContain('5.000,00');
  });

  it('criterio 1 (caso de borda): creditLimit ausente na resposta nao e exibido na linha do cartao', () => {
    setupWithList([interCard]);

    const rows = rowsText();
    expect(rows.length).toBe(1);
    expect(rows[0]).not.toContain('Limite');
  });

  it('criterio 2: estado vazio exibe mensagem dedicada, sem linhas e sem erro', () => {
    setupWithList([]);

    expect(component.creditCards).toEqual([]);
    expect(rowsText().length).toBe(0);
    expect(component.listError).toBeNull();

    const emptyState = fixture.nativeElement.querySelector('.empty-state');
    expect(emptyState).toBeTruthy();
    expect(emptyState.textContent).toContain('Nenhum cartão cadastrado');
  });

  it('criterio 3: erro de rede ao carregar exibe mensagem de erro distinta do estado vazio', () => {
    creditCardServiceSpy.getAll.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fixture.detectChanges();

    expect(component.listError).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeFalsy();
    expect(rowsText().length).toBe(0);

    const listErrorEl = fixture.nativeElement.querySelector('.list-error');
    expect(listErrorEl).toBeTruthy();
  });

  // --- Criacao ---

  it('criterio 4: criacao com sucesso (com creditLimit) envia CreditCardRequest com brand numerico, atualiza listagem e reseta formulario', () => {
    fixture.detectChanges();
    creditCardServiceSpy.create.and.returnValue(of(nubankCard));

    fillRequiredFields({ creditLimit: '5000' });
    submitCreateForm();

    expect(creditCardServiceSpy.create).toHaveBeenCalledWith({
      name: 'Nubank',
      brand: CardBrand.Mastercard,
      lastFourDigits: '1234',
      closingDay: 10,
      dueDay: 17,
      creditLimit: 5000
    });
    const sentPayload = creditCardServiceSpy.create.calls.mostRecent().args[0];
    expect(typeof sentPayload.brand).toBe('number');
    expect(typeof sentPayload.lastFourDigits).toBe('string');

    expect(component.creditCards).toContain(nubankCard);
    expect(component.createError).toBeNull();
    expect(component.form.controls.name.value).toBe('');
    expect(component.form.controls.brand.value).toBeNull();
  });

  it('criterio 5: criacao com sucesso sem creditLimit omite a chave do payload', () => {
    fixture.detectChanges();
    creditCardServiceSpy.create.and.returnValue(of(interCard));

    fillRequiredFields({ name: 'Inter', brand: CardBrand.Visa, lastFourDigits: '5678', closingDay: '5', dueDay: '12', creditLimit: '' });
    submitCreateForm();

    expect(creditCardServiceSpy.create).toHaveBeenCalled();
    const sentPayload = creditCardServiceSpy.create.calls.mostRecent().args[0];
    expect('creditLimit' in sentPayload).toBeFalse();

    expect(component.creditCards).toContain(interCard);
    expect(component.form.controls.name.value).toBe('');
  });

  it('criterio 6: name vazio bloqueia envio e marca campo obrigatorio', () => {
    fixture.detectChanges();
    fillRequiredFields({ name: '' });

    submitCreateForm();

    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.name.hasError('required')).toBeTrue();
  });

  it('criterio 7: name acima de 50 caracteres bloqueia envio e indica excesso de limite', () => {
    fixture.detectChanges();
    fillRequiredFields({ name: 'a'.repeat(51) });

    submitCreateForm();

    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.name.hasError('maxlength')).toBeTrue();
  });

  it('criterio 8: brand nao selecionado bloqueia envio e marca campo obrigatorio', () => {
    fixture.detectChanges();
    fillRequiredFields({ brand: null });

    submitCreateForm();

    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.brand.hasError('required')).toBeTrue();
  });

  it('criterio 9: lastFourDigits vazio ou com tamanho diferente de 4 bloqueia envio', () => {
    fixture.detectChanges();

    fillRequiredFields({ lastFourDigits: '' });
    submitCreateForm();
    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.lastFourDigits.hasError('required')).toBeTrue();

    fillRequiredFields({ lastFourDigits: '123' });
    submitCreateForm();
    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.lastFourDigits.hasError('length')).toBeTrue();

    fillRequiredFields({ lastFourDigits: '12345' });
    submitCreateForm();
    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.lastFourDigits.hasError('length')).toBeTrue();
  });

  it('criterio 10: lastFourDigits com 4 caracteres mas nao numericos bloqueia envio', () => {
    fixture.detectChanges();
    fillRequiredFields({ lastFourDigits: '12a4' });

    submitCreateForm();

    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.lastFourDigits.hasError('digitsOnly')).toBeTrue();
  });

  it('criterio 11: closingDay fora do intervalo 1-28 bloqueia envio', () => {
    fixture.detectChanges();

    fillRequiredFields({ closingDay: '0' });
    submitCreateForm();
    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.closingDay.hasError('outOfRange')).toBeTrue();

    fillRequiredFields({ closingDay: '29' });
    submitCreateForm();
    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.closingDay.hasError('outOfRange')).toBeTrue();
  });

  it('criterio 12: dueDay fora do intervalo 1-28 bloqueia envio', () => {
    fixture.detectChanges();

    fillRequiredFields({ dueDay: '0' });
    submitCreateForm();
    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.dueDay.hasError('outOfRange')).toBeTrue();

    fillRequiredFields({ dueDay: '29' });
    submitCreateForm();
    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(component.form.controls.dueDay.hasError('outOfRange')).toBeTrue();
  });

  it('criterio 13: erro 400 ao criar exibe mensagem generica, mantem formulario preenchido e nao adiciona a listagem', () => {
    fixture.detectChanges();
    creditCardServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );

    fillRequiredFields({});
    submitCreateForm();

    expect(component.createError).toBeTruthy();
    expect(component.form.controls.name.value).toBe('Nubank');
    expect(component.form.controls.brand.value).toBe(CardBrand.Mastercard);
    expect(component.creditCards.length).toBe(0);
  });

  it('criterio 14: erro de rede ao criar exibe mensagem de conexao distinta do erro 400 e mantem formulario', () => {
    fixture.detectChanges();
    creditCardServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }))
    );

    fillRequiredFields({});
    submitCreateForm();
    const networkErrorMessage = component.createError;

    creditCardServiceSpy.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request' }))
    );
    submitCreateForm();
    const badRequestMessage = component.createError;

    expect(networkErrorMessage).toBeTruthy();
    expect(networkErrorMessage).not.toBe(badRequestMessage);
    expect(component.form.controls.name.value).toBe('Nubank');
    expect(component.creditCards.length).toBe(0);
  });

  // --- MVP-5: link "Ver fatura" ---

  it('MVP-5: cada item da listagem tem um link "Ver fatura" apontando para /credit-cards/:creditCardId', () => {
    setupWithList([nubankCard, interCard]);

    const links: HTMLAnchorElement[] = Array.from(fixture.nativeElement.querySelectorAll('.credit-card-item a'));
    expect(links.length).toBe(2);
    expect(links[0].textContent).toContain('Ver fatura');
    expect(links[0].getAttribute('href')).toBe('/credit-cards/1');
    expect(links[1].getAttribute('href')).toBe('/credit-cards/2');
  });

  // --- Casos de borda ---

  it('caso de borda: campo "brand" oferece exatamente os 5 valores do contrato, na ordem certa, com rotulos PT-BR', () => {
    fixture.detectChanges();
    openPanel();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#brand');
    expect(select.tagName).toBe('SELECT');
    expect(component.cardBrands).toEqual([
      CardBrand.Visa,
      CardBrand.Mastercard,
      CardBrand.Elo,
      CardBrand.Amex,
      CardBrand.Outro
    ]);

    const labels = Array.from(select.options).map((o) => o.textContent?.trim());
    expect(labels).toEqual(['Selecione', 'Visa', 'Mastercard', 'Elo', 'Amex', 'Outro']);
  });

  it('caso de borda: creditCardId e tratado como numero, nao string, no trackBy/renderizacao', () => {
    setupWithList([nubankCard]);

    expect(typeof component.creditCards[0].creditCardId).toBe('number');
  });

  it('caso de borda: brand invalido no envio (valor null) segue sendo bloqueado - nunca envia string', () => {
    fixture.detectChanges();
    fillRequiredFields({ brand: null });

    submitCreateForm();

    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
  });

  // --- UX-8: mini cartoes visuais ---

  const BRAND_CLASSES = [
    'credit-card-item--visa',
    'credit-card-item--mastercard',
    'credit-card-item--elo',
    'credit-card-item--amex',
    'credit-card-item--outro'
  ];

  function cardItems(): HTMLElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.credit-card-item'));
  }

  it('UX-8 criterio 1: mascara padronizada "•••• {lastFourDigits}" e nenhum "****" no HTML da lista', () => {
    setupWithList([{ ...nubankCard, lastFourDigits: '4242' }]);

    expect(rowsText()[0]).toContain('•••• 4242');
    const listHtml: string = fixture.nativeElement.querySelector('.credit-card-list').innerHTML;
    expect(listHtml).not.toContain('****');
  });

  it('UX-8 criterio 2: cada item recebe exatamente a classe de bandeira correspondente ao brand', () => {
    const brands = [CardBrand.Visa, CardBrand.Mastercard, CardBrand.Elo, CardBrand.Amex, CardBrand.Outro];
    setupWithList(brands.map((brand, i) => ({ ...interCard, creditCardId: i + 1, brand })));

    const items = cardItems();
    expect(items.length).toBe(5);
    items.forEach((item, i) => {
      const brandClasses = BRAND_CLASSES.filter((c) => item.classList.contains(c));
      expect(brandClasses).toEqual([BRAND_CLASSES[i]]);
    });
  });

  it('UX-8 caso de borda: brand fora de 0-4 recebe classe "--outro" e rotulo "Outro"', () => {
    setupWithList([{ ...interCard, brand: 99 as CardBrand }]);

    const item = cardItems()[0];
    expect(item.classList.contains('credit-card-item--outro')).toBeTrue();
    expect(item.textContent).toContain('Outro');
  });

  it('UX-8 criterio 3 / UX-11 criterio 26: cor de fundo pela bandeira (Visa azul) e nome em branco', () => {
    setupWithList([
      { ...interCard, creditCardId: 1, brand: CardBrand.Visa },
      { ...interCard, creditCardId: 2, brand: CardBrand.Mastercard }
    ]);

    const [visa, mastercard] = cardItems();
    expect(getComputedStyle(visa).backgroundColor).toBe('rgb(31, 58, 147)');
    expect(getComputedStyle(mastercard).backgroundColor).toBe('rgb(114, 47, 26)');
    const name: HTMLElement = visa.querySelector('.credit-card-item__name')!;
    expect(getComputedStyle(name).color).toBe('rgb(255, 255, 255)');
  });

  it('UX-8 criterio 4: conteudo do mini cartao', () => {
    setupWithList([
      {
        creditCardId: 3,
        name: 'Cartão Principal',
        brand: CardBrand.Mastercard,
        lastFourDigits: '4321',
        closingDay: 20,
        dueDay: 5,
        creditLimit: 8000
      }
    ]);

    // CurrencyPipe pt-BR separa "R$" do numero com espaco nao separavel (U+00A0).
    const text = rowsText()[0].replace(/\u00a0/g, ' ');
    expect(text).toContain('Cartão Principal');
    expect(text).toContain('Mastercard');
    expect(text).toContain('•••• 4321');
    expect(text).toContain('Fecha dia 20');
    expect(text).toContain('Vence dia 5');
    expect(text).toContain('R$ 8.000,00');
  });

  it('UX-8 criterio 6: link "Ver fatura" com href e aria-label', () => {
    setupWithList([{ ...nubankCard, creditCardId: 7, name: 'Nubank' }]);

    const link: HTMLAnchorElement = cardItems()[0].querySelector('a')!;
    expect(link.textContent).toContain('Ver fatura');
    expect(link.getAttribute('href')!.endsWith('/credit-cards/7')).toBeTrue();
    expect(link.getAttribute('aria-label')).toBe('Ver fatura do cartão Nubank');
  });

  it('UX-8 criterio 7: .credit-card-list e um grid com auto-fill de minmax(260px, 1fr) e gap 1rem', () => {
    setupWithList([nubankCard, interCard]);

    const list: HTMLElement = fixture.nativeElement.querySelector('.credit-card-list');
    const style = getComputedStyle(list);
    expect(style.display).toBe('grid');
    expect(style.rowGap).toBe('16px');
    expect(style.columnGap).toBe('16px');
  });

  it('UX-8 criterio 8: estado carregando exibe .loading-state e erro tem role="alert"', () => {
    const pending = new Subject<{ creditCardResponses: CreditCardResponse[] }>();
    creditCardServiceSpy.getAll.and.returnValue(pending.asObservable());
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();

    pending.error(new HttpErrorResponse({ status: 0 }));
    fixture.detectChanges();
    const error: HTMLElement = fixture.nativeElement.querySelector('.list-error');
    expect(error.getAttribute('role')).toBe('alert');
  });

  // --- UX-8: "Selecione" desabilitada ---

  function brandSelect(): HTMLSelectElement {
    return fixture.nativeElement.querySelector('#brand');
  }

  it('UX-8 criterio 9: opcao "Selecione" e disabled e fica selecionada enquanto brand e null', async () => {
    fixture.detectChanges();
    openPanel();
    await fixture.whenStable();

    const select = brandSelect();
    const placeholder = select.options[0];
    expect(placeholder.textContent?.trim()).toBe('Selecione');
    expect(placeholder.disabled).toBeTrue();
    expect(component.form.controls.brand.value).toBeNull();
    expect(select.selectedIndex).toBe(0);
  });

  it('UX-8 criterio 10: submit sem bandeira nao chama POST e exibe "Bandeira é obrigatória"', () => {
    fixture.detectChanges();
    fillRequiredFields({ brand: null });

    submitCreateForm();

    expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Bandeira é obrigatória');
  });

  it('UX-8 criterio 11 / UX-11 criterio 12: apos criar com sucesso, ao reabrir, o select exibe "Selecione"', async () => {
    fixture.detectChanges();
    creditCardServiceSpy.create.and.returnValue(of(nubankCard));
    fillRequiredFields({});
    fixture.detectChanges();
    expect(brandSelect().selectedIndex).not.toBe(0);

    submitCreateForm();
    openPanel();
    await fixture.whenStable();

    expect(component.form.controls.brand.value).toBeNull();
    expect(brandSelect().selectedIndex).toBe(0);
    expect(brandSelect().options[brandSelect().selectedIndex].textContent?.trim()).toBe('Selecione');
  });

  // --- UX-11: formulario sob demanda (painel inline) ---

  describe('UX-11', () => {
    function nameInput(): HTMLInputElement {
      return fixture.nativeElement.querySelector('#name');
    }

    function typeInto(input: HTMLInputElement, value: string): void {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    function clickSubmit(): void {
      (fixture.nativeElement.querySelector('.credit-card-form__submit') as HTMLButtonElement).click();
      fixture.detectChanges();
    }

    function expectPanelRightAfterHeader(): void {
      const form = panel();
      expect(form).toBeTruthy();
      expect(form!.previousElementSibling?.classList).toContain('credit-cards-list__header');
      expect(document.activeElement).toBe(nameInput());
    }

    it('criterio 8: formulario fechado por padrao e botao do cabecalho com atributos de acessibilidade', () => {
      setupWithList([nubankCard]);

      expect(panel()).toBeNull();
      const button = fixture.nativeElement.querySelector(
        '.credit-cards-list__header .credit-cards-list__new'
      ) as HTMLButtonElement;
      expect(button).toBeTruthy();
      expect(button.getAttribute('type')).toBe('button');
      expect(button.textContent?.trim()).toBe('+ Novo cartão');
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.getAttribute('aria-controls')).toBe('credit-card-form');
    });

    it('criterio 9: clicar no botao abre o painel logo apos o cabecalho e foca #name', () => {
      setupWithList([nubankCard]);

      openPanel();

      const form = panel()!;
      expect(form.id).toBe('credit-card-form');
      expect(form.closest('.credit-cards-list')).toBeTruthy();
      expectPanelRightAfterHeader();
      expect(newButton().disabled).toBeFalse();
      expect(newButton().getAttribute('aria-expanded')).toBe('true');
      expect(form.querySelector('h2')?.textContent?.trim()).toBe('Novo cartão');
    });

    it('criterio 10: clicar de novo com o painel aberto nao reseta e foca #name', () => {
      setupWithList([]);
      openPanel();
      typeInto(nameInput(), 'Nubank');
      newButton().focus();

      openPanel();

      expect(fixture.nativeElement.querySelectorAll('.credit-card-form').length).toBe(1);
      expect(nameInput().value).toBe('Nubank');
      expect(document.activeElement).toBe(nameInput());
    });

    it('criterio 11: Cancelar fecha sem POST, devolve o foco ao botao e reabre com valores iniciais', async () => {
      setupWithList([]);
      fillRequiredFields({ creditLimit: '5000' });
      component.createError = 'erro anterior';
      fixture.detectChanges();

      const cancel = fixture.nativeElement.querySelector('.credit-card-form__cancel') as HTMLButtonElement;
      expect(cancel.getAttribute('type')).toBe('button');
      cancel.click();
      fixture.detectChanges();

      expect(panel()).toBeNull();
      expect(creditCardServiceSpy.create).not.toHaveBeenCalled();
      expect(component.createError).toBeNull();
      expect(document.activeElement).toBe(newButton());

      openPanel();
      await fixture.whenStable();
      expect(component.form.getRawValue()).toEqual({
        name: '',
        brand: null,
        lastFourDigits: '',
        closingDay: '',
        dueDay: '',
        creditLimit: ''
      });
      expect(nameInput().value).toBe('');
      expect(brandSelect().selectedIndex).toBe(0);
      expect(brandSelect().options[0].textContent?.trim()).toBe('Selecione');
    });

    it('criterio 12: sucesso adiciona no topo, fecha o painel e foca o botao', () => {
      setupWithList([nubankCard]);
      creditCardServiceSpy.create.and.returnValue(of(interCard));

      fillRequiredFields({ name: 'Inter', brand: CardBrand.Visa, lastFourDigits: '5678', closingDay: '5', dueDay: '12' });
      clickSubmit();

      expect(creditCardServiceSpy.create).toHaveBeenCalled();
      expect(rowsText()[0]).toContain('Inter');
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(newButton());
    });

    for (const status of [400, 0]) {
      it(`criterio 13: erro ${status} mantem o painel aberto com dados e alerta, sem foco no botao`, () => {
        setupWithList([]);
        creditCardServiceSpy.create.and.returnValue(throwError(() => new HttpErrorResponse({ status })));

        fillRequiredFields({});
        fixture.detectChanges();
        nameInput().focus();
        clickSubmit();

        expect(panel()).toBeTruthy();
        expect(nameInput().value).toBe('Nubank');
        expect(panel()!.querySelector('[role="alert"]')?.textContent?.trim()).toBe(component.createError!);
        expect(document.activeElement).not.toBe(newButton());
      });
    }

    it('criterio 14: painel disponivel com a lista carregando', () => {
      creditCardServiceSpy.getAll.and.returnValue(new Subject<{ creditCardResponses: CreditCardResponse[] }>());
      fixture.detectChanges();

      openPanel();

      expect(fixture.nativeElement.querySelector('.loading-state')).toBeTruthy();
      expectPanelRightAfterHeader();
    });

    it('criterio 14: painel disponivel com a lista vazia', () => {
      setupWithList([]);

      openPanel();

      expect(fixture.nativeElement.querySelector('.empty-state')).toBeTruthy();
      expectPanelRightAfterHeader();
    });

    it('criterio 14: painel disponivel com erro na lista', () => {
      creditCardServiceSpy.getAll.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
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

      const page = fixture.nativeElement.querySelector('.credit-cards-page') as HTMLElement;
      const sections = Array.from(page.children).filter((el) => el.tagName === 'SECTION');
      expect(sections.length).toBe(1);
      expect(sections[0].classList).toContain('credit-cards-list');
    });
  });
});
