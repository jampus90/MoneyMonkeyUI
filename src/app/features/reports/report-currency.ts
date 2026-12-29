// FE-2: formatacao de valores dos relatorios. Negativos sempre com "−" (U+2212) e valor
// absoluto, nunca "-R$" (casos de borda da spec).
import { LOCALE_ID, Pipe, PipeTransform, inject } from '@angular/core';
import { formatCurrency } from '@angular/common';

const MINUS = '\u2212';

export function formatBrl(value: number, locale: string): string {
  return formatCurrency(value, locale, 'R$', 'BRL');
}

/** "R$ 10,00" / "− R$ 10,00" (sem "+" para positivos). */
export function formatBrlWithMinus(value: number, locale: string): string {
  return value < 0 ? `${MINUS} ${formatBrl(Math.abs(value), locale)}` : formatBrl(value, locale);
}

/** "+ R$ 10,00" / "− R$ 10,00" / "R$ 0,00" (criterio 19). */
export function formatSignedBrl(value: number, locale: string): string {
  return value > 0 ? `+ ${formatBrl(value, locale)}` : formatBrlWithMinus(value, locale);
}

@Pipe({ name: 'brl', standalone: true })
export class BrlPipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);

  transform(value: number): string {
    return formatBrlWithMinus(value, this.locale);
  }
}

@Pipe({ name: 'signedBrl', standalone: true })
export class SignedBrlPipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);

  transform(value: number): string {
    return formatSignedBrl(value, this.locale);
  }
}
