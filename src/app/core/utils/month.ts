// FE-2: utilitario de mes (ano/mes local do navegador) e rotulos em pt-BR, compartilhado com
// FE-3/FE-4. Rotulos vem de listas fixas (nao de Intl, que devolve "dez." com ponto e varia
// por navegador).

/** Tipo so do frontend: month = 1-12. */
export interface YearMonth {
  year: number;
  month: number;
}

const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro'
];

const MONTH_ABBREVIATIONS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Mes/ano locais (D1: nunca o default UTC da API). */
export function currentYearMonth(): YearMonth {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function addMonths(value: YearMonth, delta: number): YearMonth {
  const index = value.year * 12 + (value.month - 1) + delta;
  return { year: Math.floor(index / 12), month: (((index % 12) + 12) % 12) + 1 };
}

export function compareYearMonth(a: YearMonth, b: YearMonth): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

export function firstDayOfMonth(value: YearMonth): string {
  return `${yearMonthPrefix(value)}-01`;
}

export function lastDayOfMonth(value: YearMonth): string {
  // Dia 0 do mes seguinte = ultimo dia deste mes (month ja e 1-based).
  const lastDay = new Date(value.year, value.month, 0).getDate();
  return `${yearMonthPrefix(value)}-${pad2(lastDay)}`;
}

/** "dezembro de 2026" */
export function monthLabel(value: YearMonth): string {
  return `${MONTH_NAMES[value.month - 1]} de ${value.year}`;
}

/** "dez/2026" */
export function shortMonthLabel(value: YearMonth): string {
  return `${monthAbbreviation(value)}/${value.year}`;
}

/** "dez" */
export function monthAbbreviation(value: YearMonth): string {
  return MONTH_ABBREVIATIONS[value.month - 1];
}

/** "▲ 4,2%" / "▼ 11,1%" / "= 0,0%" / null */
export function formatChangePercent(value: number | null | undefined): string | null {
  if (value == null) {
    return null;
  }
  return `${changeArrow(value)} ${formatAbsolutePercent(value)}`;
}

/** "Queda de 11,1% em relação a nov/2026" / "Aumento de ..." / "Sem variação ..." / null */
export function changePercentAriaLabel(value: number | null | undefined, previous: YearMonth): string | null {
  if (value == null) {
    return null;
  }
  const reference = `em relação a ${shortMonthLabel(previous)}`;
  if (value === 0) {
    return `Sem variação ${reference}`;
  }
  return `${value > 0 ? 'Aumento' : 'Queda'} de ${formatAbsolutePercent(value)} ${reference}`;
}

function changeArrow(value: number): string {
  if (value > 0) {
    return '▲';
  }
  return value < 0 ? '▼' : '=';
}

function formatAbsolutePercent(value: number): string {
  return `${Math.abs(value).toFixed(1).replace('.', ',')}%`;
}

function yearMonthPrefix(value: YearMonth): string {
  return `${value.year}-${pad2(value.month)}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}
