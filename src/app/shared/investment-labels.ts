// FE-6: rotulos dos enums de investimento e formatacoes puras (testaveis sem DOM).
// Rentabilidades nunca sao calculadas aqui: so exibidas como vem da API ("—" quando null, D5).

import { formatDate, formatNumber } from '@angular/common';

import {
  InvestmentIndexer,
  InvestmentStatus,
  InvestmentTransactionType,
  InvestmentType
} from '../core/models/enums.model';
import { InvestmentResponse } from '../core/models/investment.model';
import { NetWorthResponse } from '../core/models/report.model';
import { formatBrl } from '../features/reports/report-currency';

const MINUS = '\u2212';
const DASH = '—';

export const INVESTMENT_TYPE_LABELS: Record<InvestmentType, string> = {
  [InvestmentType.RendaFixa]: 'Renda fixa',
  [InvestmentType.Fundo]: 'Fundos',
  [InvestmentType.Fii]: 'Fundos imobiliários (FII)',
  [InvestmentType.Acao]: 'Ações',
  [InvestmentType.Etf]: 'ETFs',
  [InvestmentType.Coe]: 'COE',
  [InvestmentType.Previdencia]: 'Previdência',
  [InvestmentType.Outro]: 'Outros'
};

/** Tipos na ordem do enum (chips de filtro e ordem dos grupos). */
export const INVESTMENT_TYPES: InvestmentType[] = [
  InvestmentType.RendaFixa,
  InvestmentType.Fundo,
  InvestmentType.Fii,
  InvestmentType.Acao,
  InvestmentType.Etf,
  InvestmentType.Coe,
  InvestmentType.Previdencia,
  InvestmentType.Outro
];

export const INVESTMENT_TRANSACTION_TYPE_LABELS: Record<InvestmentTransactionType, string> = {
  [InvestmentTransactionType.Aplicacao]: 'Aplicação',
  [InvestmentTransactionType.Resgate]: 'Resgate',
  [InvestmentTransactionType.Rendimento]: 'Rendimento',
  [InvestmentTransactionType.Imposto]: 'Imposto',
  [InvestmentTransactionType.Outro]: 'Outro'
};

export const INVESTMENT_INDEXER_LABELS: Record<InvestmentIndexer, string> = {
  [InvestmentIndexer.PreFixado]: 'Prefixado',
  [InvestmentIndexer.Cdi]: 'CDI',
  [InvestmentIndexer.Selic]: 'Selic',
  [InvestmentIndexer.Ipca]: 'IPCA',
  [InvestmentIndexer.Igpm]: 'IGP-M',
  [InvestmentIndexer.Outro]: 'Outro indexador'
};

export type IndexerFields = Partial<Pick<InvestmentResponse, 'indexer' | 'indexerPercentage' | 'fixedRate'>>;
export type ReturnFields = Partial<
  Pick<InvestmentResponse, 'monthlyReturn' | 'yearToDateReturn' | 'last12MonthsReturn'>
>;

export interface MaturityInfo {
  text: string;
  kind: 'soon' | 'overdue' | null;
}

export interface ProfitView {
  text: string;
  sign: 'positive' | 'negative' | null;
}

/** Percentual com 2 casas e U+2212 nos negativos ("0,95", "−0,40"). */
function percent2(value: number, locale: string): string {
  const formatted = formatNumber(Math.abs(value), locale, '1.2-2');
  return value < 0 ? `${MINUS}${formatted}` : formatted;
}

/** Criterio 39: "110% CDI", "IPCA + 6,12% a.a.", "Pré 12,50% a.a.", "Selic", "10,00% a.a." ou null. */
export function formatIndexer(investment: IndexerFields, locale = 'pt-BR'): string | null {
  const { indexer, indexerPercentage, fixedRate } = investment;
  const rate = fixedRate != null ? `${formatNumber(fixedRate, locale, '1.2-2')}% a.a.` : null;

  if (indexer == null) return rate;
  if (indexer === InvestmentIndexer.PreFixado) {
    return rate ? `Pré ${rate}` : INVESTMENT_INDEXER_LABELS[indexer];
  }
  const label = INVESTMENT_INDEXER_LABELS[indexer];
  if (rate) return `${label} + ${rate}`;
  if (indexerPercentage != null) return `${formatNumber(indexerPercentage, locale, '1.0-2')}% ${label}`;
  return label;
}

/** D8: "yyyy-MM-dd" como data LOCAL (new Date("yyyy-MM-dd") e UTC e erra um dia no Brasil). */
export function parseLocalDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** "dd/MM/yyyy" de uma data "yyyy-MM-dd", sem passar por fuso. */
export function formatLocalDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

const SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Diferenca em dias de calendario local (to - from). */
function daysBetween(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

/**
 * Criterio 40 (D8): destaque so para Ativo; ate 30 dias = "soon", passado = "overdue". Ajuste pos-QA
 * (QA-04): sem destaque o texto e so a data, porque o rotulo "Vencimento" ja aparece no <dt>.
 */
export function maturityInfo(
  maturityDate: string | null | undefined,
  status: InvestmentStatus,
  today: Date
): MaturityInfo | null {
  if (!maturityDate) return null;
  const plain: MaturityInfo = { text: formatLocalDate(maturityDate), kind: null };
  if (status !== InvestmentStatus.Ativo) return plain;

  const days = daysBetween(today, parseLocalDate(maturityDate));
  if (days < 0) return { text: `Vencido em ${formatLocalDate(maturityDate)}`, kind: 'overdue' };
  if (days === 0) return { text: 'Vence hoje', kind: 'soon' };
  if (days === 1) return { text: 'Vence amanhã', kind: 'soon' };
  if (days <= SOON_DAYS) return { text: `Vence em ${days} dias`, kind: 'soon' };
  return plain;
}

/** Criterio 38: "+ R$ X (+Y%)", "− R$ X (−Y%)", "R$ 0,00 (0,00%)" ou "—". */
export function formatProfit(
  amount: number | null | undefined,
  percentage: number | null | undefined,
  locale: string
): ProfitView {
  if (amount == null) return { text: DASH, sign: null };
  const sign: ProfitView['sign'] = amount > 0 ? 'positive' : amount < 0 ? 'negative' : null;
  const prefix = sign === 'positive' ? '+ ' : sign === 'negative' ? `${MINUS} ` : '';
  const change = formatChange(percentage, locale);
  const text = `${prefix}${formatBrl(Math.abs(amount), locale)}` + (change ? ` ${change.text}` : '');
  return { text, sign };
}

/** Criterio 38: "Mês 0,95% · Ano 11,20% · 12 meses 12,05%" ("—" para null, nunca 0,00%). */
export function formatReturns(investment: ReturnFields, locale: string): string {
  const value = (v: number | null | undefined) => (v == null ? DASH : `${percent2(v, locale)}%`);
  return (
    `Mês ${value(investment.monthlyReturn)} · ` +
    `Ano ${value(investment.yearToDateReturn)} · ` +
    `12 meses ${value(investment.last12MonthsReturn)}`
  );
}

export interface StaleNotice {
  text: string;
  /** "Ver conexoes" so quando ha conexoes precisando de atencao. */
  showLink: boolean;
}

const STALE_AFTER_DAYS = 7;

/** D9 (criterios 20 e 58): conexoes com problema ou dado mais antigo que 7 dias. Futuro nao conta. */
export function staleNotice(
  netWorth: Pick<NetWorthResponse, 'staleConnectionCount' | 'oldestUpdatedAt'>,
  now: Date,
  locale: string
): StaleNotice | null {
  const count = netWorth.staleConnectionCount;
  if (count > 0) {
    const subject = count === 1 ? '1 conexão precisa' : `${count} conexões precisam`;
    return { text: `${subject} de atenção, então alguns valores podem estar desatualizados.`, showLink: true };
  }
  if (!netWorth.oldestUpdatedAt) return null;
  // Dias de calendario local (20/12 -> 29/12 = 9 dias; 22/12 -> 29/12 = 7, sem aviso).
  const oldest = new Date(netWorth.oldestUpdatedAt);
  if (daysBetween(oldest, now) <= STALE_AFTER_DAYS) return null;
  return {
    text: `Alguns valores não são atualizados desde ${formatDate(oldest, 'dd/MM/yyyy', locale)}.`,
    showLink: false
  };
}

// --- FE-7 (docs/specs/fe-7-preco-medio.md): preco medio e cotacao. A UI nao calcula (D3). ---

const QUOTE_TYPES: ReadonlySet<InvestmentType> = new Set([InvestmentType.Fii, InvestmentType.Acao, InvestmentType.Etf]);

/** Criterio 7 (D1): renda variavel mostra Quantidade/Preco medio/Cotacao atual na linha. */
export function hasQuoteBlock(type: InvestmentType): boolean {
  return QUOTE_TYPES.has(type);
}

/** Unidade de cotas: so exatamente 1 e singular (criterio 48 do FE-6). */
export function quotaUnit(quantity: number): string {
  return quantity === 1 ? 'cota' : 'cotas';
}

/** Criterio 8 (D5): FII com "cota/cotas"; Acao e ETF so o numero; null -> "—". */
export function formatQuantity(type: InvestmentType, quantity: number | null | undefined, locale: string): string {
  if (quantity == null) return DASH;
  const formatted = formatNumber(quantity, locale, '1.0-6');
  return type === InvestmentType.Fii ? `${formatted} ${quotaUnit(quantity)}` : formatted;
}

/** Criterio 9 (D4): "(+11,45%)", "(−3,20%)", "(0,00%)"; null -> nada exibido. */
export function formatChange(percentage: number | null | undefined, locale: string): ProfitView | null {
  if (percentage == null) return null;
  const sign: ProfitView['sign'] = percentage > 0 ? 'positive' : percentage < 0 ? 'negative' : null;
  const prefix = sign === 'positive' ? '+' : '';
  return { text: `(${prefix}${percent2(percentage, locale)}%)`, sign };
}

/** D10 (criterios 21 e 58). */
export function nonBrlNotice(count: number): string | null {
  if (count <= 0) return null;
  return count === 1
    ? '1 item em outra moeda não entra nos totais.'
    : `${count} itens em outra moeda não entram nos totais.`;
}
