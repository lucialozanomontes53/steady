import { Pipe, PipeTransform } from '@angular/core';
import { formatCents, formatRoundCents } from '../../core/utils/money';

/** Céntimos → "1.234,56 €" (o "1.235 €" con `money: 'round'`). */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(cents: number | null | undefined, mode?: 'round'): string {
    return mode === 'round' ? formatRoundCents(cents ?? 0) : formatCents(cents ?? 0);
  }
}
