import { Pipe, PipeTransform } from '@angular/core';
import { formatCents } from '../../core/utils/money';

/** Céntimos → "1.234,56 €". */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(cents: number | null | undefined): string {
    return formatCents(cents ?? 0);
  }
}
