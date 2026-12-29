// FE-4 (docs/specs/fe-4-transacoes-painel-insights.md, secoes B, C e D): filtros por mes,
// tipo, categoria, origem e conta; lista agrupada por dia; origem/transferencia interna;
// totais sem transferencias internas; recarga apos criar. Testes no nivel HTTP
// (HttpTestingController) para validar os query params reais.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Router, provideRouter } from '@angular/router';

import { TransactionsComponent } from './transactions.component';
import { environment } from '../../../environments/environment';
import { TransactionResponse } from '../../core/models/transaction.model';
import { CategoryResponse } from '../../core/models/category.model';
import { BankAccountResponse, BankAccountResponseList } from '../../core/models/bank-account.model';
import { BankAccountType, PaymentMethod, TransactionSource, TransactionType } from '../../core/models/enums.model';

registerLocaleData(localePt);

const TX_URL = `${environment.apiBaseUrl}/api/transaction`;
const CATEGORY_URL = `${environment.apiBaseUrl}/api/category`;
const ACCOUNTS_URL = `${environment.apiBaseUrl}/api/accounts`;
const DECEMBER = 'from=2026-12-01&to=2026-12-31';
const MINUS = '\u2212';

function tx(overrides: Partial<TransactionResponse> = {}): TransactionResponse {
  return {
    transactionId: 1,
    transactionName: 'Mercado',
    value: 100,
    type: TransactionType.Saida,
    source: TransactionSource.Manual,
    isInternalTransfer: false,
    ...overrides
  };
}

const CATEGORIES: CategoryResponse[] = [
  { categoryId: 3, name: 'Alimentação', type: TransactionType.Saida },
  { categoryId: 4, name: 'Salário', type: TransactionType.Entrada },
  { categoryId: 5, name: 'Transporte', type: TransactionType.Saida }
];

function account(overrides: Partial<BankAccountResponse> = {}): BankAccountResponse {
  return {
    bankAccountId: 9,
    bankConnectionId: 1,
    institutionName: 'Banco Aurora (fictício)',
    name: 'Conta Corrente',
    type: BankAccountType.Corrente,
    balance: 4832.17,
    currencyCode: 'BRL',
    updatedAt: '2026-12-15T09:00:00Z',
    ...overrides
  };
}

const ACCOUNTS: BankAccountResponseList = {
  bankAccountResponses: [
    account(),
    account({ bankAccountId: 10, institutionName: 'Banco Horizonte (fictício)', name: 'Poupança', type: BankAccountType.Poupanca })
  ],
  totalBalance: 15082.17,
  creditCardBalance: 0
};

describe('TransactionsComponent (FE-4)', () => {
  let fixture: ComponentFixture<TransactionsComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'pt-BR' }
      ]
    }).compileComponents();

    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    httpMock = TestBed.inject(HttpTestingController);

    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 11, 15, 10, 0));

    fixture = TestBed.createComponent(TransactionsComponent);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    httpMock.verify();
  });

  // --- helpers ---

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function q<T extends HTMLElement = HTMLElement>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function qa(selector: string): HTMLElement[] {
    return Array.from(root().querySelectorAll<HTMLElement>(selector));
  }

  function norm(text: string | null | undefined): string {
    return (text ?? '').replace(/\s+/g, ' ').trim();
  }

  function txRequests() {
    return httpMock.match((req) => req.method === 'GET' && req.url === TX_URL);
  }

  function expectTx(params: string) {
    const req = httpMock.expectOne((r) => r.method === 'GET' && r.url === TX_URL);
    expect(req.request.urlWithParams).toBe(params ? `${TX_URL}?${params}` : TX_URL);
    return req;
  }

  function flushTx(params: string, list: TransactionResponse[]): void {
    expectTx(params).flush({ transactionResponses: list });
    fixture.detectChanges();
  }

  interface InitOptions {
    categories?: CategoryResponse[];
    accounts?: BankAccountResponseList | 'error';
  }

  function init(list: TransactionResponse[] = [], options: InitOptions = {}): void {
    fixture.detectChanges();
    httpMock.expectOne(CATEGORY_URL).flush({ categoryResponses: options.categories ?? CATEGORIES });
    const accountsReq = httpMock.expectOne(ACCOUNTS_URL);
    if (options.accounts === 'error') {
      accountsReq.flush('erro', { status: 500, statusText: 'Server Error' });
    } else {
      accountsReq.flush(options.accounts ?? ACCOUNTS);
    }
    flushTx(DECEMBER, list);
  }

  function select(id: string): HTMLSelectElement {
    return q<HTMLSelectElement>(`#${id}`)!;
  }

  function optionLabels(id: string): string[] {
    return Array.from(select(id).options).map((o) => norm(o.textContent));
  }

  function choose(id: string, label: string): void {
    const el = select(id);
    const index = Array.from(el.options).findIndex((o) => norm(o.textContent) === label);
    expect(index).withContext(`opcao "${label}" em #${id}`).toBeGreaterThanOrEqual(0);
    el.selectedIndex = index;
    el.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function search(text: string): void {
    const input = q<HTMLInputElement>('#filterSearch')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function clickButton(text: string): void {
    const button = qa('button').find((b) => norm(b.textContent) === text);
    expect(button).withContext(`botao "${text}"`).toBeTruthy();
    button!.click();
    fixture.detectChanges();
  }

  function clearButton(): HTMLButtonElement | undefined {
    return qa('button').find((b) => norm(b.textContent) === 'Limpar filtros') as HTMLButtonElement | undefined;
  }

  function itemNames(): string[] {
    return qa('.transaction-item__name').map((el) => norm(el.textContent));
  }

  function previousMonth(): void {
    q<HTMLButtonElement>('app-month-picker button[aria-label="Mês anterior"]')!.click();
    fixture.detectChanges();
  }

  function nextMonth(): void {
    q<HTMLButtonElement>('app-month-picker button[aria-label="Próximo mês"]')!.click();
    fixture.detectChanges();
  }

  // ===================== B. Carregamento e filtros =====================

  it('criterio 4: abre no mes atual com from/to, GET /api/category e GET /api/accounts; seletor em "dezembro de 2026"', () => {
    fixture.detectChanges();

    httpMock.expectOne(CATEGORY_URL).flush({ categoryResponses: [] });
    httpMock.expectOne(ACCOUNTS_URL).flush(ACCOUNTS);
    flushTx(DECEMBER, []);

    expect(norm(q('app-month-picker')?.textContent)).toContain('dezembro de 2026');
  });

  it('criterio 5: barra de filtros entre o cabecalho e a lista, na ordem e com rotulos visiveis', () => {
    init([tx()]);

    const bar = q('.transactions-filters')!;
    expect(bar).toBeTruthy();
    const header = q('.transactions-list__header')!;
    const list = q('.transaction-days')!;
    expect(header.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bar.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const searchInput = q<HTMLInputElement>('#filterSearch')!;
    expect(searchInput.type).toBe('search');
    expect(searchInput.placeholder).toBe('Buscar por nome…');

    const controls = Array.from(bar.querySelectorAll<HTMLElement>('input, select, app-month-picker'));
    expect(controls.map((c) => c.id || c.tagName.toLowerCase())).toEqual([
      'filterSearch',
      'filterType',
      'filterCategory',
      'filterSource',
      'filterAccount',
      'app-month-picker'
    ]);

    const labels: Record<string, string> = {
      filterSearch: 'Buscar por nome',
      filterType: 'Tipo',
      filterCategory: 'Categoria',
      filterSource: 'Origem',
      filterAccount: 'Conta'
    };
    for (const [id, text] of Object.entries(labels)) {
      expect(norm(bar.querySelector(`label[for="${id}"]`)?.textContent)).withContext(id).toBe(text);
    }

    expect(optionLabels('filterType')).toEqual(['Todos', 'Entrada', 'Saída']);
    expect(optionLabels('filterSource')).toEqual(['Todas', 'Manual', 'Banco']);
  });

  it('criterio 6: mes anterior e proximo (virada de ano) mantendo os demais filtros', () => {
    init();

    choose('filterType', 'Saída');
    flushTx(`${DECEMBER}&type=1`, []);

    previousMonth();
    flushTx('from=2026-11-01&to=2026-11-30&type=1', []);
    expect(norm(q('app-month-picker')?.textContent)).toContain('novembro de 2026');

    nextMonth();
    flushTx(`${DECEMBER}&type=1`, []);
    nextMonth();
    flushTx('from=2027-01-01&to=2027-01-31&type=1', []);
  });

  it('criterio 7: tipo Saida -> type=1, Entrada -> type=0, Todos -> sem type', () => {
    init();

    choose('filterType', 'Saída');
    flushTx(`${DECEMBER}&type=1`, []);
    choose('filterType', 'Entrada');
    flushTx(`${DECEMBER}&type=0`, []);
    choose('filterType', 'Todos');
    flushTx(DECEMBER, []);
  });

  it('criterio 7: com tipo escolhido, Categoria so mostra categorias do tipo; categoria do outro tipo volta a Todas na mesma requisicao', () => {
    init();

    choose('filterCategory', 'Alimentação (Saída)');
    flushTx(`${DECEMBER}&categoryId=3`, []);

    choose('filterType', 'Entrada');
    flushTx(`${DECEMBER}&type=0`, []);

    expect(optionLabels('filterCategory')).toEqual(['Todas', 'Salário (Entrada)']);
    expect(select('filterCategory').selectedIndex).toBe(0);
  });

  it('criterio 7: categoria do mesmo tipo e mantida ao escolher o tipo', () => {
    init();

    choose('filterCategory', 'Alimentação (Saída)');
    flushTx(`${DECEMBER}&categoryId=3`, []);

    choose('filterType', 'Saída');
    flushTx(`${DECEMBER}&type=1&categoryId=3`, []);
  });

  it('criterio 8: categoria -> categoryId numerico; rotulo "Nome (Entrada|Saída)"', () => {
    init();

    expect(optionLabels('filterCategory')).toEqual([
      'Todas',
      'Alimentação (Saída)',
      'Salário (Entrada)',
      'Transporte (Saída)'
    ]);
    choose('filterCategory', 'Transporte (Saída)');
    flushTx(`${DECEMBER}&categoryId=5`, []);
  });

  it('criterio 9: Origem Manual -> source=0 e Conta desabilitada voltando a Todas; Banco -> source=1; Todas -> sem source', () => {
    init();

    choose('filterAccount', 'Banco Aurora (fictício) · Conta Corrente');
    flushTx(`${DECEMBER}&source=1&bankAccountId=9`, []);

    choose('filterSource', 'Manual');
    flushTx(`${DECEMBER}&source=0`, []);
    expect(select('filterAccount').disabled).toBeTrue();
    expect(select('filterAccount').selectedIndex).toBe(0);

    choose('filterSource', 'Banco');
    flushTx(`${DECEMBER}&source=1`, []);
    expect(select('filterAccount').disabled).toBeFalse();

    choose('filterSource', 'Todas');
    flushTx(DECEMBER, []);
  });

  it('criterio 10: Conta lista "institutionName · name"; escolher conta envia bankAccountId e muda Origem para Banco', () => {
    init();

    expect(optionLabels('filterAccount')).toEqual([
      'Todas',
      'Banco Aurora (fictício) · Conta Corrente',
      'Banco Horizonte (fictício) · Poupança'
    ]);

    choose('filterAccount', 'Banco Horizonte (fictício) · Poupança');
    flushTx(`${DECEMBER}&source=1&bankAccountId=10`, []);
    expect(norm(select('filterSource').selectedOptions[0].textContent)).toBe('Banco');
  });

  it('criterio 10: sem contas, o filtro Conta nao e renderizado', () => {
    init([tx()], { accounts: { bankAccountResponses: [], totalBalance: 0, creditCardBalance: 0 } });

    expect(q('#filterAccount')).toBeNull();
    expect(q('label[for="filterAccount"]')).toBeNull();
    expect(itemNames()).toEqual(['Mercado']);
  });

  it('criterio 10: erro em GET /api/accounts e silencioso e o filtro Conta nao e renderizado', () => {
    init([tx()], { accounts: 'error' });

    expect(q('#filterAccount')).toBeNull();
    expect(q('[role="alert"]')).toBeNull();
    expect(itemNames()).toEqual(['Mercado']);
  });

  it('criterio 11: busca so no cliente, sem acento e sem diferenciar maiusculas', () => {
    init([
      tx({ transactionId: 1, transactionName: 'Supermercado Pão de Açúcar' }),
      tx({ transactionId: 2, transactionName: 'MERCADO livre' }),
      tx({ transactionId: 3, transactionName: 'Farmácia' })
    ]);

    search('  mercado ');
    expect(txRequests().length).toBe(0);
    expect(itemNames()).toEqual(['Supermercado Pão de Açúcar', 'MERCADO livre']);

    search('farmacia');
    expect(itemNames()).toEqual(['Farmácia']);

    search('   ');
    expect(itemNames().length).toBe(3);
    expect(txRequests().length).toBe(0);
  });

  it('criterio 12: Limpar filtros aparece com filtro ativo, volta tudo ao padrao mantendo o mes e some', () => {
    init();
    expect(clearButton()).toBeUndefined();

    previousMonth();
    flushTx('from=2026-11-01&to=2026-11-30', []);
    expect(clearButton()).toBeUndefined();

    choose('filterType', 'Saída');
    flushTx('from=2026-11-01&to=2026-11-30&type=1', []);
    choose('filterCategory', 'Alimentação (Saída)');
    flushTx('from=2026-11-01&to=2026-11-30&type=1&categoryId=3', []);
    choose('filterAccount', 'Banco Aurora (fictício) · Conta Corrente');
    flushTx('from=2026-11-01&to=2026-11-30&type=1&categoryId=3&source=1&bankAccountId=9', []);
    search('uber');

    expect(clearButton()).toBeTruthy();
    clickButton('Limpar filtros');

    flushTx('from=2026-11-01&to=2026-11-30', []);
    expect(clearButton()).toBeUndefined();
    expect(select('filterType').selectedIndex).toBe(0);
    expect(select('filterCategory').selectedIndex).toBe(0);
    expect(select('filterSource').selectedIndex).toBe(0);
    expect(select('filterAccount').selectedIndex).toBe(0);
    expect(q<HTMLInputElement>('#filterSearch')!.value).toBe('');
    expect(norm(q('app-month-picker')?.textContent)).toContain('novembro de 2026');
  });

  it('criterio 12: so a busca preenchida ja mostra o botao', () => {
    init();
    search('x');
    expect(clearButton()).toBeTruthy();
  });

  it('criterio 13 (D10): resposta atrasada de dezembro e descartada depois de ir para novembro', () => {
    fixture.detectChanges();
    httpMock.expectOne(CATEGORY_URL).flush({ categoryResponses: [] });
    httpMock.expectOne(ACCOUNTS_URL).flush(ACCOUNTS);
    const december = expectTx(DECEMBER);

    previousMonth();
    const november = expectTx('from=2026-11-01&to=2026-11-30');
    november.flush({ transactionResponses: [tx({ transactionName: 'Novembro' })] });
    fixture.detectChanges();
    expect(itemNames()).toEqual(['Novembro']);

    if (!december.cancelled) {
      december.flush({ transactionResponses: [tx({ transactionName: 'Dezembro' })] });
    }
    fixture.detectChanges();
    expect(itemNames()).toEqual(['Novembro']);
  });

  // ===================== C. Lista agrupada por dia =====================

  it('criterio 14: um grupo por dia em ordem decrescente, cabecalho com data local e grupo final "Sem data"', () => {
    init([
      tx({ transactionId: 1, transactionName: 'Antigo', transactionDate: '2026-12-14' }),
      tx({ transactionId: 2, transactionName: 'Sem data' }),
      tx({ transactionId: 3, transactionName: 'A', transactionDate: '2026-12-15' }),
      tx({ transactionId: 4, transactionName: 'B', transactionDate: '2026-12-15' })
    ]);

    const days = qa('.transaction-day');
    expect(days.length).toBe(3);
    const titles = days.map((d) => d.querySelector('h3, [role="heading"]'));
    expect(titles.every((t) => t != null)).toBeTrue();
    expect(titles.map((t) => norm(t!.textContent))).toEqual([
      'terça-feira, 15 de dezembro',
      'segunda-feira, 14 de dezembro',
      'Sem data'
    ]);
    expect(Array.from(days[0].querySelectorAll('.transaction-item__name')).map((e) => norm(e.textContent))).toEqual([
      'A',
      'B'
    ]);
  });

  it('criterio 14: 1 de dezembro nao vira 30 de novembro (data local, nao UTC)', () => {
    init([tx({ transactionDate: '2026-12-01' })]);

    expect(norm(q('.transaction-day h3')?.textContent)).toBe('terça-feira, 1 de dezembro');
  });

  it('criterio 15: resultado do dia sem transferencias internas, com aria-label', () => {
    init([
      tx({ transactionId: 1, type: TransactionType.Entrada, value: 150, transactionDate: '2026-12-15' }),
      tx({ transactionId: 2, type: TransactionType.Saida, value: 50, transactionDate: '2026-12-15' }),
      tx({ transactionId: 3, type: TransactionType.Saida, value: 999, transactionDate: '2026-12-15', isInternalTransfer: true }),
      tx({ transactionId: 4, type: TransactionType.Saida, value: 50, transactionDate: '2026-12-14' }),
      tx({ transactionId: 5, type: TransactionType.Saida, value: 80, transactionDate: '2026-12-13', isInternalTransfer: true }),
      tx({ transactionId: 6, type: TransactionType.Entrada, value: 10 })
    ]);

    const totals = qa('.transaction-day__total');
    expect(totals.map((t) => norm(t.textContent))).toEqual([
      '+ R$ 100,00',
      `${MINUS} R$ 50,00`,
      'R$ 0,00',
      '+ R$ 10,00'
    ]);
    expect(totals[0].getAttribute('aria-label')?.replace(/\s+/g, ' ')).toBe('Resultado do dia: + R$ 100,00');
    expect(totals[1].getAttribute('aria-label')?.replace(/\s+/g, ' ')).toBe(`Resultado do dia: ${MINUS} R$ 50,00`);
  });

  it('criterio 16: meta "categoria · forma de pagamento", sem separador sobrando e sem data no item', () => {
    init([
      tx({ transactionId: 1, transactionName: 'Ambos', categoryId: 3, paymentMethod: PaymentMethod.Pix, transactionDate: '2026-12-15' }),
      tx({ transactionId: 2, transactionName: 'So categoria', categoryId: 3, transactionDate: '2026-12-15' }),
      tx({ transactionId: 3, transactionName: 'So pagamento', paymentMethod: PaymentMethod.CartaoCredito, transactionDate: '2026-12-15' }),
      tx({ transactionId: 4, transactionName: 'Nenhum', transactionDate: '2026-12-15' })
    ]);

    const items = qa('.transaction-item');
    const meta = items.map((i) => i.querySelector('.transaction-item__meta'));
    expect(norm(meta[0]?.textContent)).toBe('Alimentação · Pix');
    expect(norm(meta[1]?.textContent)).toBe('Alimentação');
    expect(norm(meta[2]?.textContent)).toBe('Cartão de crédito');
    expect(meta[3]).toBeNull();
    items.forEach((i) => {
      expect(i.textContent).not.toContain('15/12');
      expect(i.textContent).not.toContain('2026-12-15');
    });
  });

  it('criterio 17: badge de origem so em importadas, com nome da conta ou "Banco"', () => {
    init([
      tx({ transactionId: 1, transactionName: 'Importada', source: TransactionSource.OpenFinance, bankAccountId: 9 }),
      tx({ transactionId: 2, transactionName: 'Sem conta', source: TransactionSource.OpenFinance }),
      tx({ transactionId: 3, transactionName: 'Conta removida', source: TransactionSource.OpenFinance, bankAccountId: 77 }),
      tx({ transactionId: 4, transactionName: 'Manual', source: TransactionSource.Manual })
    ]);

    const items = qa('.transaction-item');
    const badges = items.map((i) => i.querySelector<HTMLElement>('.transaction-item__source'));
    expect(norm(badges[0]?.textContent)).toBe('Banco · Conta Corrente');
    expect(badges[0]?.getAttribute('title')).toBe('Banco Aurora (fictício) · Conta Corrente');
    expect(norm(badges[1]?.textContent)).toBe('Banco');
    expect(norm(badges[2]?.textContent)).toBe('Banco');
    expect(badges[3]).toBeNull();
  });

  it('criterio 18: transferencia interna atenuada, com badge e dica, valor com sinal', () => {
    init([tx({ transactionName: 'Pagamento de fatura', value: 300, isInternalTransfer: true })]);

    const item = q('.transaction-item')!;
    expect(item.classList).toContain('transaction-item--internal');
    const badge = item.querySelector<HTMLElement>('.transaction-item__internal')!;
    expect(norm(badge.textContent)).toBe('Transferência interna');
    expect(badge.getAttribute('title')).toBe('Não entra nos totais nem nos relatórios');
    expect(norm(item.querySelector('.transaction-item__value')?.textContent)).toBe(`${MINUS} R$ 300,00`);
  });

  it('criterio 19: totais das visiveis sem transferencias internas, texto auxiliar e contagem', () => {
    init([
      tx({ transactionId: 1, transactionName: 'Salário', type: TransactionType.Entrada, value: 1000 }),
      tx({ transactionId: 2, transactionName: 'Mercado', type: TransactionType.Saida, value: 200 }),
      tx({ transactionId: 3, transactionName: 'Fatura', type: TransactionType.Saida, value: 500, isInternalTransfer: true }),
      tx({ transactionId: 4, transactionName: 'Uber', type: TransactionType.Saida, value: 50 })
    ]);

    expect(norm(q('.transactions-summary__value--income')?.textContent)).toBe('+ R$ 1.000,00');
    expect(norm(q('.transactions-summary__value--expense')?.textContent)).toBe(`${MINUS} R$ 250,00`);
    expect(norm(q('.transactions-summary__value--result')?.textContent)).toBe('+ R$ 750,00');
    expect(norm(q('.transactions-summary')?.textContent)).toContain('Resultado');
    expect(norm(q('.transactions-summary__hint')?.textContent)).toBe(
      'em dezembro de 2026 · transferências internas não entram'
    );
    expect(norm(q('.transactions-summary__count')?.textContent)).toBe('4 transações');

    search('uber');
    expect(norm(q('.transactions-summary__value--income')?.textContent)).toBe('+ R$ 0,00');
    expect(norm(q('.transactions-summary__value--expense')?.textContent)).toBe(`${MINUS} R$ 50,00`);
    expect(norm(q('.transactions-summary__value--result')?.textContent)).toBe(`${MINUS} R$ 50,00`);
    expect(norm(q('.transactions-summary__count')?.textContent)).toBe('1 transação');
  });

  it('criterio 20: vazio sem filtros mostra o mes; filtros e seletor continuam na tela', () => {
    init([]);

    expect(norm(q('.empty-state')?.textContent)).toBe('Nenhuma transação em dezembro de 2026.');
    expect(q('.transactions-filters')).toBeTruthy();
    expect(q('app-month-picker')).toBeTruthy();
  });

  it('criterio 20: vazio com filtro (API ou busca) mostra mensagem de filtros e o botao Limpar filtros', () => {
    init([tx({ transactionName: 'Mercado' })]);

    search('zzz');
    expect(norm(q('.empty-state')?.textContent)).toBe('Nenhuma transação encontrada com esses filtros.');
    expect(clearButton()).toBeTruthy();

    search('');
    choose('filterType', 'Entrada');
    flushTx(`${DECEMBER}&type=0`, []);
    expect(norm(q('.empty-state')?.textContent)).toBe('Nenhuma transação encontrada com esses filtros.');
    expect(clearButton()).toBeTruthy();
    expect(q('.transactions-filters')).toBeTruthy();
  });

  it('criterio 21: primeira carga mostra Carregando; recarga mantem a lista com aria-busy', () => {
    fixture.detectChanges();
    httpMock.expectOne(CATEGORY_URL).flush({ categoryResponses: CATEGORIES });
    httpMock.expectOne(ACCOUNTS_URL).flush(ACCOUNTS);
    expect(norm(q('.loading-state')?.textContent)).toBe('Carregando...');
    flushTx(DECEMBER, [tx({ transactionName: 'Primeira' })]);
    expect(q('.loading-state')).toBeNull();

    choose('filterType', 'Saída');
    const pending = expectTx(`${DECEMBER}&type=1`);
    expect(q('.loading-state')).toBeNull();
    expect(itemNames()).toEqual(['Primeira']);
    expect(q('.transaction-days')?.getAttribute('aria-busy')).toBe('true');

    pending.flush({ transactionResponses: [tx({ transactionName: 'Segunda' })] });
    fixture.detectChanges();
    expect(itemNames()).toEqual(['Segunda']);
    expect(q('.transaction-days')?.getAttribute('aria-busy') ?? 'false').toBe('false');
  });

  it('criterio 22: erro 500 mostra alerta e "Tentar novamente" refaz com os mesmos filtros', () => {
    init();
    choose('filterType', 'Saída');
    expectTx(`${DECEMBER}&type=1`).flush('erro', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const alert = q('[role="alert"]')!;
    expect(norm(alert.textContent)).toBe('Não foi possível carregar as transações. Tente novamente.');
    expect(select('filterType').disabled).toBeFalse();

    clickButton('Tentar novamente');
    flushTx(`${DECEMBER}&type=1`, [tx({ transactionName: 'Ok' })]);
    expect(q('[role="alert"]')).toBeNull();
    expect(itemNames()).toEqual(['Ok']);
  });

  it('criterio 22: erro 400 cai no mesmo alerta', () => {
    fixture.detectChanges();
    httpMock.expectOne(CATEGORY_URL).flush({ categoryResponses: [] });
    httpMock.expectOne(ACCOUNTS_URL).flush(ACCOUNTS);
    expectTx(DECEMBER).flush({ message: 'from > to' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(norm(q('[role="alert"]')?.textContent)).toBe('Não foi possível carregar as transações. Tente novamente.');
  });

  // ===================== D. Formulario =====================

  function openForm(): void {
    q<HTMLButtonElement>('.transactions-list__new')!.click();
    fixture.detectChanges();
  }

  function fillRequired(): void {
    const set = (id: string, value: string, event = 'input') => {
      const el = q<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
      el.value = value;
      el.dispatchEvent(new Event(event));
    };
    set('transactionName', 'Fatura Nubank');
    set('value', '300');
    const type = select('type');
    type.selectedIndex = 2; // Saída
    type.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function submit(): void {
    q<HTMLButtonElement>('.transaction-form__submit')!.click();
    fixture.detectChanges();
  }

  it('criterio 23: checkbox "Transferência entre minhas contas" depois de Data, com ajuda, desmarcado e resetado ao fechar', () => {
    init();
    openForm();

    const checkbox = q<HTMLInputElement>('#isInternalTransfer')!;
    expect(checkbox.type).toBe('checkbox');
    expect(checkbox.checked).toBeFalse();
    expect(norm(q('label[for="isInternalTransfer"]')?.textContent)).toBe('Transferência entre minhas contas');
    expect(norm(q('.transaction-form')?.textContent)).toContain(
      'Marque em pagamentos de fatura ou transferências entre contas suas. Não entra nos relatórios.'
    );
    const date = q('#transactionDate')!;
    expect(date.compareDocumentPosition(checkbox) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    checkbox.click();
    fixture.detectChanges();
    q<HTMLButtonElement>('.transaction-form__cancel')!.click();
    fixture.detectChanges();
    openForm();
    expect(q<HTMLInputElement>('#isInternalTransfer')!.checked).toBeFalse();
  });

  it('criterio 24: marcado envia isInternalTransfer: true; desmarcado nao envia a chave', () => {
    init();
    openForm();
    fillRequired();
    q<HTMLInputElement>('#isInternalTransfer')!.click();
    fixture.detectChanges();
    submit();

    const marked = httpMock.expectOne((r) => r.method === 'POST' && r.url === TX_URL);
    expect(marked.request.body).toEqual({ transactionName: 'Fatura Nubank', value: 300, type: TransactionType.Saida, isInternalTransfer: true });
    marked.flush(tx({ isInternalTransfer: true }));
    fixture.detectChanges();
    flushTx(DECEMBER, []);

    openForm();
    fillRequired();
    submit();
    const unmarked = httpMock.expectOne((r) => r.method === 'POST' && r.url === TX_URL);
    expect(unmarked.request.body).toEqual({ transactionName: 'Fatura Nubank', value: 300, type: TransactionType.Saida });
    expect('isInternalTransfer' in unmarked.request.body).toBeFalse();
    unmarked.flush(tx());
    fixture.detectChanges();
    flushTx(DECEMBER, []);
  });

  it('criterio 25 (D4): apos 200 o painel fecha, o foco volta ao botao e a lista e recarregada com os filtros atuais', () => {
    init([tx({ transactionName: 'Antiga' })]);
    choose('filterType', 'Saída');
    flushTx(`${DECEMBER}&type=1`, [tx({ transactionName: 'Antiga' })]);

    openForm();
    fillRequired();
    submit();
    httpMock.expectOne((r) => r.method === 'POST' && r.url === TX_URL).flush(tx({ transactionId: 50, transactionName: 'Criada local' }));
    fixture.detectChanges();

    expect(q('.transaction-form')).toBeNull();
    expect(document.activeElement).toBe(q('.transactions-list__new'));
    expect(itemNames()).not.toContain('Criada local');

    flushTx(`${DECEMBER}&type=1`, [tx({ transactionName: 'Antiga' }), tx({ transactionId: 51, transactionName: 'Da API' })]);
    expect(itemNames()).toEqual(['Antiga', 'Da API']);
  });

  it('criterio 25: erro 400 ao criar mantem o painel e nao recarrega', () => {
    init();
    openForm();
    fillRequired();
    submit();
    httpMock
      .expectOne((r) => r.method === 'POST' && r.url === TX_URL)
      .flush({ message: 'x' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(q('.transaction-form')).toBeTruthy();
    expect(txRequests().length).toBe(0);
  });

  // ===================== J. Acessibilidade =====================

  it('criterio 39: grupos de dia sao lista com cabecalho e badges tem texto', () => {
    init([tx({ source: TransactionSource.OpenFinance, bankAccountId: 9, isInternalTransfer: true, transactionDate: '2026-12-15' })]);

    const days = q('.transaction-days')!;
    expect(days.tagName).toBe('UL');
    expect(days.querySelector(':scope > li.transaction-day h3')).toBeTruthy();
    expect(norm(q('.transaction-item__source')?.textContent)).not.toBe('');
    expect(norm(q('.transaction-item__internal')?.textContent)).not.toBe('');
  });

  // ---------------------------------------------------------------- FE-5
  it('FE-5 criterio 14 (QA-04): "Limpar filtros" leva o foco para a busca, mesmo durante o carregamento', () => {
    init();
    choose('filterType', 'Saída');
    flushTx('from=2026-12-01&to=2026-12-31&type=1', []);
    const clear = qa('button').find((b) => norm(b.textContent) === 'Limpar filtros') as HTMLButtonElement;
    clear.focus();

    clickButton('Limpar filtros');

    expect(norm(root().textContent)).toContain('Carregando...');
    expect(document.activeElement).toBe(q('#filterSearch'));
    flushTx('from=2026-12-01&to=2026-12-31', []);
    expect(document.activeElement).toBe(q('#filterSearch'));
  });

  it('FE-5 criterio 35 (D10): resumo diz que nao inclui faturas de cartao, sem mudar o texto do FE-4', () => {
    init([tx({ transactionId: 1, transactionName: 'Mercado', type: TransactionType.Saida, value: 200 })]);

    const aside = q('.transactions-summary__aside')!;
    expect(norm(aside.querySelector('.transactions-summary__scope')?.textContent)).toBe('Não inclui faturas de cartão');
    expect(norm(q('.transactions-summary__hint')?.textContent)).toBe(
      'em dezembro de 2026 · transferências internas não entram'
    );
  });
});
