// FE-6 (docs/specs/fe-6-investimentos-patrimonio.md): rotulos e funcoes puras (criterios 38-40).
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';

import { InvestmentIndexer, InvestmentStatus, InvestmentTransactionType, InvestmentType } from '../core/models/enums.model';
import {
  INVESTMENT_INDEXER_LABELS,
  INVESTMENT_TRANSACTION_TYPE_LABELS,
  INVESTMENT_TYPE_LABELS,
  IndexerFields,
  formatChange,
  formatIndexer,
  formatProfit,
  formatQuantity,
  hasQuoteBlock,
  formatReturns,
  maturityInfo,
  nonBrlNotice,
  parseLocalDate,
  staleNotice
} from './investment-labels';

registerLocaleData(localePt);

const MINUS = '\u2212';
const nb = (text: string | null) => (text ?? '').replace(/\u00a0/g, ' ');

describe('investment-labels (FE-6)', () => {
  it('rotulos dos tipos, movimentacoes e indexadores', () => {
    expect(INVESTMENT_TYPE_LABELS[InvestmentType.RendaFixa]).toBe('Renda fixa');
    expect(INVESTMENT_TYPE_LABELS[InvestmentType.Fundo]).toBe('Fundos');
    expect(INVESTMENT_TYPE_LABELS[InvestmentType.Fii]).toBe('Fundos imobiliários (FII)');
    expect(INVESTMENT_TYPE_LABELS[InvestmentType.Acao]).toBe('Ações');
    expect(INVESTMENT_TYPE_LABELS[InvestmentType.Etf]).toBe('ETFs');
    expect(INVESTMENT_TYPE_LABELS[InvestmentType.Coe]).toBe('COE');
    expect(INVESTMENT_TYPE_LABELS[InvestmentType.Previdencia]).toBe('Previdência');
    expect(INVESTMENT_TYPE_LABELS[InvestmentType.Outro]).toBe('Outros');

    expect(INVESTMENT_TRANSACTION_TYPE_LABELS[InvestmentTransactionType.Aplicacao]).toBe('Aplicação');
    expect(INVESTMENT_TRANSACTION_TYPE_LABELS[InvestmentTransactionType.Resgate]).toBe('Resgate');
    expect(INVESTMENT_TRANSACTION_TYPE_LABELS[InvestmentTransactionType.Rendimento]).toBe('Rendimento');
    expect(INVESTMENT_TRANSACTION_TYPE_LABELS[InvestmentTransactionType.Imposto]).toBe('Imposto');
    expect(INVESTMENT_TRANSACTION_TYPE_LABELS[InvestmentTransactionType.Outro]).toBe('Outro');

    expect(INVESTMENT_INDEXER_LABELS[InvestmentIndexer.PreFixado]).toBe('Prefixado');
    expect(INVESTMENT_INDEXER_LABELS[InvestmentIndexer.Cdi]).toBe('CDI');
    expect(INVESTMENT_INDEXER_LABELS[InvestmentIndexer.Selic]).toBe('Selic');
    expect(INVESTMENT_INDEXER_LABELS[InvestmentIndexer.Ipca]).toBe('IPCA');
    expect(INVESTMENT_INDEXER_LABELS[InvestmentIndexer.Igpm]).toBe('IGP-M');
    expect(INVESTMENT_INDEXER_LABELS[InvestmentIndexer.Outro]).toBe('Outro indexador');
  });

  describe('criterio 39: formatIndexer', () => {
    const f = (indexer: InvestmentIndexer | null, indexerPercentage: number | null, fixedRate: number | null) =>
      formatIndexer({ indexer, indexerPercentage, fixedRate } as IndexerFields);

    it('percentual do indexador', () => {
      expect(f(InvestmentIndexer.Cdi, 110, null)).toBe('110% CDI');
      expect(f(InvestmentIndexer.Cdi, 95.5, null)).toBe('95,5% CDI');
    });

    it('indexador + taxa fixa (vale mesmo com percentual presente)', () => {
      expect(f(InvestmentIndexer.Ipca, null, 6.12)).toBe('IPCA + 6,12% a.a.');
      expect(f(InvestmentIndexer.Ipca, 100, 6.12)).toBe('IPCA + 6,12% a.a.');
    });

    it('prefixado', () => {
      expect(f(InvestmentIndexer.PreFixado, null, 12.5)).toBe('Pré 12,50% a.a.');
      expect(f(InvestmentIndexer.PreFixado, null, null)).toBe('Prefixado');
    });

    it('so o rotulo quando nao ha percentual nem taxa', () => {
      expect(f(InvestmentIndexer.Selic, null, null)).toBe('Selic');
      expect(f(InvestmentIndexer.Outro, null, null)).toBe('Outro indexador');
    });

    it('sem indexador', () => {
      expect(f(null, null, 10)).toBe('10,00% a.a.');
      expect(f(null, null, null)).toBeNull();
      expect(formatIndexer({})).toBeNull();
    });
  });

  describe('criterio 40: maturityInfo (hoje = 29/12/2026)', () => {
    const today = new Date(2026, 11, 29, 10, 0);
    const ativo = InvestmentStatus.Ativo;

    it('vence hoje, amanha e em ate 30 dias com destaque "soon"', () => {
      expect(maturityInfo('2026-12-29', ativo, today)).toEqual({ text: 'Vence hoje', kind: 'soon' });
      expect(maturityInfo('2026-12-30', ativo, today)).toEqual({ text: 'Vence amanhã', kind: 'soon' });
      expect(maturityInfo('2027-01-28', ativo, today)).toEqual({ text: 'Vence em 30 dias', kind: 'soon' });
    });

    it('mais de 30 dias: data sem destaque', () => {
      // Ajuste pos-QA (QA-04): sem destaque o valor e so a data (o rotulo "Vencimento" ja esta no <dt>).
      expect(maturityInfo('2027-01-29', ativo, today)).toEqual({ text: '29/01/2027', kind: null });
    });

    it('vencido com status Ativo', () => {
      expect(maturityInfo('2026-12-28', ativo, today)).toEqual({ text: 'Vencido em 28/12/2026', kind: 'overdue' });
    });

    it('Encerrado: sempre a data sem destaque', () => {
      for (const date of ['2026-12-28', '2026-12-29', '2026-12-30', '2030-01-01']) {
        const [y, m, d] = date.split('-');
        expect(maturityInfo(date, InvestmentStatus.Encerrado, today)).toEqual({
          text: `${d}/${m}/${y}`,
          kind: null
        });
      }
    });

    it('data "yyyy-MM-dd" e local: 2026-12-29 nao vira 28/12 no fuso do navegador', () => {
      const parsed = parseLocalDate('2026-12-29');
      expect(parsed.getFullYear()).toBe(2026);
      expect(parsed.getMonth()).toBe(11);
      expect(parsed.getDate()).toBe(29);
      expect(maturityInfo('2026-12-29', InvestmentStatus.Encerrado, new Date())).toEqual({
        text: '29/12/2026',
        kind: null
      });
      // Hoje no fim do dia local continua "hoje".
      expect(maturityInfo('2026-12-29', ativo, new Date(2026, 11, 29, 23, 59))?.text).toBe('Vence hoje');
    });

    it('sem data: null', () => {
      expect(maturityInfo(null, ativo, today)).toBeNull();
      expect(maturityInfo(undefined, ativo, today)).toBeNull();
    });
  });

  describe('criterio 38: lucro e rentabilidade', () => {
    it('formatProfit por sinal', () => {
      const positive = formatProfit(1432.18, 10.23, 'pt-BR');
      expect(nb(positive.text)).toBe('+ R$ 1.432,18 (+10,23%)');
      expect(positive.sign).toBe('positive');
      const negative = formatProfit(-250.5, -3.1, 'pt-BR');
      expect(nb(negative.text)).toBe(`${MINUS} R$ 250,50 (${MINUS}3,10%)`);
      expect(negative.sign).toBe('negative');
      const zero = formatProfit(0, 0, 'pt-BR');
      expect(nb(zero.text)).toBe('R$ 0,00 (0,00%)');
      expect(zero.sign).toBeNull();
      expect(formatProfit(null, null, 'pt-BR')).toEqual({ text: '—', sign: null });
    });

    it('formatProfit sem percentual mostra so o valor', () => {
      expect(nb(formatProfit(100, null, 'pt-BR').text)).toBe('+ R$ 100,00');
    });

    it('formatReturns com null como "—" e negativo com U+2212', () => {
      expect(formatReturns({ monthlyReturn: 0.95, yearToDateReturn: 11.2, last12MonthsReturn: 12.05 }, 'pt-BR')).toBe(
        'Mês 0,95% · Ano 11,20% · 12 meses 12,05%'
      );
      expect(formatReturns({ monthlyReturn: null, yearToDateReturn: 6.93, last12MonthsReturn: null }, 'pt-BR')).toBe(
        'Mês — · Ano 6,93% · 12 meses —'
      );
      expect(formatReturns({}, 'pt-BR')).toBe('Mês — · Ano — · 12 meses —');
      expect(formatReturns({ monthlyReturn: -0.4, yearToDateReturn: 0, last12MonthsReturn: null }, 'pt-BR')).toBe(
        `Mês ${MINUS}0,40% · Ano 0,00% · 12 meses —`
      );
    });
  });

  describe('criterios 20/21/58: avisos de desatualizacao e de outra moeda', () => {
    const now = new Date(2026, 11, 29, 10, 0);

    it('staleConnectionCount > 0: texto com contagem e link', () => {
      expect(staleNotice({ staleConnectionCount: 1, oldestUpdatedAt: null }, now, 'pt-BR')).toEqual({
        text: '1 conexão precisa de atenção, então alguns valores podem estar desatualizados.',
        showLink: true
      });
      expect(staleNotice({ staleConnectionCount: 2, oldestUpdatedAt: null }, now, 'pt-BR')?.text).toBe(
        '2 conexões precisam de atenção, então alguns valores podem estar desatualizados.'
      );
    });

    it('oldestUpdatedAt com mais de 7 dias: data local; ate 7 dias, null ou futuro: nada', () => {
      expect(staleNotice({ staleConnectionCount: 0, oldestUpdatedAt: '2026-12-20T12:00:00Z' }, now, 'pt-BR')).toEqual({
        text: 'Alguns valores não são atualizados desde 20/12/2026.',
        showLink: false
      });
      expect(staleNotice({ staleConnectionCount: 0, oldestUpdatedAt: '2026-12-22T12:00:00Z' }, now, 'pt-BR')).toBeNull();
      expect(staleNotice({ staleConnectionCount: 0, oldestUpdatedAt: null }, now, 'pt-BR')).toBeNull();
      expect(staleNotice({ staleConnectionCount: 0, oldestUpdatedAt: '2027-02-01T00:00:00Z' }, now, 'pt-BR')).toBeNull();
    });

    it('nonBrlNotice', () => {
      expect(nonBrlNotice(0)).toBeNull();
      expect(nonBrlNotice(1)).toBe('1 item em outra moeda não entra nos totais.');
      expect(nonBrlNotice(3)).toBe('3 itens em outra moeda não entram nos totais.');
    });
  });

  // FE-7 (docs/specs/fe-7-preco-medio.md), criterios 7 a 9.
  describe('FE-7 criterio 7: hasQuoteBlock', () => {
    it('true so para FII, Acao e ETF (8 membros do enum)', () => {
      expect(hasQuoteBlock(InvestmentType.RendaFixa)).toBeFalse();
      expect(hasQuoteBlock(InvestmentType.Fundo)).toBeFalse();
      expect(hasQuoteBlock(InvestmentType.Fii)).toBeTrue();
      expect(hasQuoteBlock(InvestmentType.Acao)).toBeTrue();
      expect(hasQuoteBlock(InvestmentType.Etf)).toBeTrue();
      expect(hasQuoteBlock(InvestmentType.Coe)).toBeFalse();
      expect(hasQuoteBlock(InvestmentType.Previdencia)).toBeFalse();
      expect(hasQuoteBlock(InvestmentType.Outro)).toBeFalse();
    });
  });

  describe('FE-7 criterio 8: formatQuantity', () => {
    it('FII com "cota/cotas" (so exatamente 1 e singular)', () => {
      expect(nb(formatQuantity(InvestmentType.Fii, 30, 'pt-BR'))).toBe('30 cotas');
      expect(nb(formatQuantity(InvestmentType.Fii, 1, 'pt-BR'))).toBe('1 cota');
      expect(nb(formatQuantity(InvestmentType.Fii, 0.5, 'pt-BR'))).toBe('0,5 cotas');
    });

    it('Acao e ETF so com o numero (1.0-6)', () => {
      expect(formatQuantity(InvestmentType.Acao, 200, 'pt-BR')).toBe('200');
      expect(formatQuantity(InvestmentType.Acao, 1500, 'pt-BR')).toBe('1.500');
      expect(formatQuantity(InvestmentType.Etf, 0.25, 'pt-BR')).toBe('0,25');
      expect(formatQuantity(InvestmentType.Acao, 1234567.123456, 'pt-BR')).toBe('1.234.567,123456');
    });

    it('null/undefined: "—" em qualquer tipo', () => {
      expect(formatQuantity(InvestmentType.Fii, null, 'pt-BR')).toBe('—');
      expect(formatQuantity(InvestmentType.Acao, undefined, 'pt-BR')).toBe('—');
      expect(formatQuantity(InvestmentType.Etf, null, 'pt-BR')).toBe('—');
    });
  });

  describe('FE-7 criterio 9: formatChange', () => {
    it('positivo, negativo (U+2212) e zero', () => {
      expect(formatChange(11.45, 'pt-BR')).toEqual({ text: '(+11,45%)', sign: 'positive' });
      expect(formatChange(-3.2, 'pt-BR')).toEqual({ text: `(${MINUS}3,20%)`, sign: 'negative' });
      expect(formatChange(0, 'pt-BR')).toEqual({ text: '(0,00%)', sign: null });
    });

    it('null/undefined: nada e exibido', () => {
      expect(formatChange(null, 'pt-BR')).toBeNull();
      expect(formatChange(undefined, 'pt-BR')).toBeNull();
    });
  });
});
