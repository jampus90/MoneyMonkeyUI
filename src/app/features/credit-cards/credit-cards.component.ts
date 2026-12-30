// Tela de cartoes de credito: listagem (GET /api/creditcard) e criacao (POST /api/creditcard),
// conforme docs/specs/mvp-4-cartoes-credito.md. Autenticacao ja e tratada pelo
// auth.interceptor.ts entregue no MVP-1.

import { Component, OnInit, inject, ChangeDetectionStrategy, ElementRef, ViewChild } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe } from '@angular/common';

import { CreditCardService } from '../../core/services/credit-card.service';
import { CreditCardRequest, CreditCardResponse } from '../../core/models/credit-card.model';
import { BankAccountService } from '../../core/services/bank-account.service';
import { BankAccountResponse } from '../../core/models/bank-account.model';
import { BankAccountType, CardBrand } from '../../core/models/enums.model';

const LOAD_ERROR_MESSAGE = 'Não foi possível carregar os cartões de crédito. Tente novamente.';
const CREATE_BAD_REQUEST_MESSAGE = 'Não foi possível salvar o cartão. Verifique os dados informados.';
const CREATE_CONNECTION_ERROR_MESSAGE = 'Erro de conexão. Tente novamente.';

const CARD_BRANDS: CardBrand[] = [
  CardBrand.Visa,
  CardBrand.Mastercard,
  CardBrand.Elo,
  CardBrand.Amex,
  CardBrand.Outro
];

const CARD_BRAND_LABELS: Record<CardBrand, string> = {
  [CardBrand.Visa]: 'Visa',
  [CardBrand.Mastercard]: 'Mastercard',
  [CardBrand.Elo]: 'Elo',
  [CardBrand.Amex]: 'Amex',
  [CardBrand.Outro]: 'Outro'
};

// Classe modificadora do mini cartao por bandeira (UX-8, abordagem 1). Bandeira fora do
// contrato cai em "--outro" (caso de borda).
const CARD_BRAND_CLASSES: Record<CardBrand, string> = {
  [CardBrand.Visa]: 'credit-card-item--visa',
  [CardBrand.Mastercard]: 'credit-card-item--mastercard',
  [CardBrand.Elo]: 'credit-card-item--elo',
  [CardBrand.Amex]: 'credit-card-item--amex',
  [CardBrand.Outro]: 'credit-card-item--outro'
};

const MIN_DAY = 1;
const MAX_DAY = 28;
const LAST_FOUR_DIGITS_LENGTH = 4;

// Valida que lastFourDigits tem exatamente 4 caracteres (criterio 9) e, quando esse
// tamanho e atingido, que contem somente digitos (criterio 10 - regra adicional do
// frontend, ver spec). Controle vazio e responsabilidade do Validators.required.
function lastFourDigitsValidator(control: AbstractControl): ValidationErrors | null {
  const raw: string = control.value;
  if (!raw) {
    return null;
  }
  if (raw.length !== LAST_FOUR_DIGITS_LENGTH) {
    return { length: true };
  }
  if (!/^\d{4}$/.test(raw)) {
    return { digitsOnly: true };
  }
  return null;
}

// Valida closingDay/dueDay entre 1 e 28 (criterios 11 e 12). Controle vazio e
// responsabilidade do Validators.required.
function dayRangeValidator(control: AbstractControl): ValidationErrors | null {
  const raw = control.value;
  if (raw === null || raw === '') {
    return null;
  }
  const num = Number(raw);
  if (isNaN(num)) {
    return { notANumber: true };
  }
  if (num < MIN_DAY || num > MAX_DAY) {
    return { outOfRange: true };
  }
  return null;
}

@Component({
  selector: 'app-credit-cards',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, DatePipe],
  templateUrl: './credit-cards.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './credit-cards.component.scss'
})
export class CreditCardsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly creditCardService = inject(CreditCardService);
  private readonly bankAccountService = inject(BankAccountService);

  readonly cardBrands = CARD_BRANDS;
  readonly cardBrandLabels = CARD_BRAND_LABELS;

  creditCards: CreditCardResponse[] = [];
  // Cartoes importados pelo Open Finance: somente leitura, com fatura propria.
  importedCards: BankAccountResponse[] = [];
  isLoadingList = true;
  listError: string | null = null;

  createError: string | null = null;

  // UX-11: formulario de criacao sob demanda, em painel inline (fechado por padrao).
  isFormOpen = false;

  @ViewChild('newCreditCardButton', { static: true })
  private newCreditCardButton!: ElementRef<HTMLButtonElement>;

  private nameInputRef?: ElementRef<HTMLInputElement>;

  // Foca o nome sempre que o input passa a existir, ou seja, quando o painel abre.
  @ViewChild('creditCardNameInput')
  set creditCardNameInput(input: ElementRef<HTMLInputElement> | undefined) {
    this.nameInputRef = input;
    input?.nativeElement.focus();
  }

  readonly form = this.fb.group({
    name: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(50)]),
    brand: this.fb.control<CardBrand | null>(null, Validators.required),
    lastFourDigits: this.fb.nonNullable.control('', [Validators.required, lastFourDigitsValidator]),
    closingDay: this.fb.nonNullable.control('', [Validators.required, dayRangeValidator]),
    dueDay: this.fb.nonNullable.control('', [Validators.required, dayRangeValidator]),
    creditLimit: this.fb.nonNullable.control('')
  });

  ngOnInit(): void {
    this.loadCreditCards();
    this.loadImportedCards();
  }

  // Falha silenciosa: os cartoes cadastrados continuam disponiveis.
  private loadImportedCards(): void {
    this.bankAccountService.getAll().subscribe({
      next: ({ bankAccountResponses }) =>
        (this.importedCards = bankAccountResponses.filter((a) => a.type === BankAccountType.CartaoCredito)),
      error: () => undefined
    });
  }

  loadCreditCards(): void {
    this.isLoadingList = true;
    this.listError = null;

    this.creditCardService.getAll().subscribe({
      next: (response) => {
        this.creditCards = response.creditCardResponses;
        this.isLoadingList = false;
      },
      error: () => {
        this.listError = LOAD_ERROR_MESSAGE;
        this.isLoadingList = false;
      }
    });
  }

  // Com o painel ja aberto, nao reseta: apenas devolve o foco ao primeiro campo.
  openForm(): void {
    if (this.isFormOpen) {
      this.nameInputRef?.nativeElement.focus();
      return;
    }
    this.isFormOpen = true;
  }

  // Cancelar ou sucesso: fecha, reseta, limpa o erro e devolve o foco ao botao do cabecalho.
  closeForm(): void {
    this.isFormOpen = false;
    this.createError = null;
    this.form.reset({ name: '', brand: null, lastFourDigits: '', closingDay: '', dueDay: '', creditLimit: '' });
    this.newCreditCardButton.nativeElement.focus();
  }

  brandLabel(creditCard: CreditCardResponse): string {
    return this.cardBrandLabels[creditCard.brand] ?? this.cardBrandLabels[CardBrand.Outro];
  }

  brandClass(creditCard: CreditCardResponse): string {
    return CARD_BRAND_CLASSES[creditCard.brand] ?? CARD_BRAND_CLASSES[CardBrand.Outro];
  }

  onSubmit(): void {
    this.createError = null;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.buildRequest();

    this.creditCardService.create(payload).subscribe({
      next: (response) => {
        this.creditCards = [response, ...this.creditCards];
        this.closeForm();
      },
      error: (err: HttpErrorResponse) => {
        this.createError = err.status === 400 ? CREATE_BAD_REQUEST_MESSAGE : CREATE_CONNECTION_ERROR_MESSAGE;
      }
    });
  }

  private buildRequest(): CreditCardRequest {
    const raw = this.form.getRawValue();

    const request: CreditCardRequest = {
      name: raw.name,
      brand: raw.brand as CardBrand,
      lastFourDigits: raw.lastFourDigits,
      closingDay: Number(raw.closingDay),
      dueDay: Number(raw.dueDay)
    };

    if (raw.creditLimit) {
      request.creditLimit = Number(raw.creditLimit);
    }

    return request;
  }
}
