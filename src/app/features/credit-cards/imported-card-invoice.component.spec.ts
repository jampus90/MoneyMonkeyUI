import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ImportedCardInvoiceComponent } from './imported-card-invoice.component';
import { BankAccountService } from '../../core/services/bank-account.service';
import { ImportedCardInvoiceResponse } from '../../core/models/bank-account.model';
import { CardInvoiceStatus } from '../../core/models/enums.model';

registerLocaleData(localePt);

const INVOICE: ImportedCardInvoiceResponse = {
  bankAccountId: 7,
  invoiceMonth: 12,
  invoiceYear: 2026,
  status: CardInvoiceStatus.Aberta,
  closingDate: '2026-11-29',
  dueDate: '2026-12-04',
  datesEstimated: false,
  totalValue: 150,
  itemsTotal: 150,
  totalFromBank: false,
  minimumPayment: null,
  items: [
    { transactionId: 1, description: 'Mercado', purchaseDate: '2026-11-20', value: 100, isForecast: false },
    {
      transactionId: null,
      description: 'Loja',
      purchaseDate: '2026-09-10',
      installmentNumber: 3,
      installmentsCount: 10,
      value: 50,
      isForecast: true
    }
  ]
};

describe('ImportedCardInvoiceComponent', () => {
  let fixture: ComponentFixture<ImportedCardInvoiceComponent>;
  let service: jasmine.SpyObj<BankAccountService>;

  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
  const click = (selector: string) => {
    fixture.nativeElement.querySelector(selector).click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    service = jasmine.createSpyObj('BankAccountService', ['getAll', 'getCardInvoice']);
    service.getAll.and.returnValue(of({ bankAccountResponses: [], totalBalance: 0, creditCardBalance: 0 }));
    service.getCardInvoice.and.returnValue(of(INVOICE));
    TestBed.configureTestingModule({
      imports: [ImportedCardInvoiceComponent],
      providers: [
        { provide: BankAccountService, useValue: service },
        { provide: LOCALE_ID, useValue: 'pt-BR' },
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ bankAccountId: '7' }) } } }
      ]
    });
    fixture = TestBed.createComponent(ImportedCardInvoiceComponent);
  });

  it('abre a fatura aberta com datas, compras e parcela prevista', () => {
    fixture.detectChanges();

    expect(service.getCardInvoice).toHaveBeenCalledOnceWith(7, undefined, undefined);
    expect(text()).toContain('dezembro de 2026');
    expect(text()).toContain('Fatura aberta');
    expect(text()).toContain('Fecha em 29/11/2026 · Vence em 04/12/2026');
    expect(text()).not.toContain('estimadas');
    const rows = fixture.nativeElement.querySelectorAll('.installment-item');
    expect(rows[0].textContent).toContain('À vista');
    expect(rows[0].textContent).not.toContain('Prevista');
    expect(rows[1].textContent).toContain('3/10');
    expect(rows[1].textContent).toContain('Prevista');
  });

  it('navega entre meses com virada de ano', () => {
    fixture.detectChanges();
    click('.invoice-nav__next');
    expect(service.getCardInvoice.calls.mostRecent().args).toEqual([7, 1, 2027]);
    click('.invoice-nav__prev');
    expect(service.getCardInvoice.calls.mostRecent().args).toEqual([7, 11, 2026]);
  });

  it('avisa quando as datas sao estimadas e quando a soma difere do total do banco', () => {
    service.getCardInvoice.and.returnValue(
      of({ ...INVOICE, status: CardInvoiceStatus.Fechada, datesEstimated: true, totalFromBank: true, totalValue: 180 })
    );
    fixture.detectChanges();

    expect(text()).toContain('Fechou em');
    expect(text()).toContain('(datas estimadas)');
    expect(fixture.nativeElement.querySelector('.invoice__difference')).not.toBeNull();
  });

  it('nao avisa diferenca quando a soma bate com o banco', () => {
    service.getCardInvoice.and.returnValue(of({ ...INVOICE, totalFromBank: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.invoice__difference')).toBeNull();
  });

  it('mostra erro quando a fatura nao carrega', () => {
    service.getCardInvoice.and.returnValue(throwError(() => new Error('x')));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Não foi possível carregar a fatura');
  });
});
