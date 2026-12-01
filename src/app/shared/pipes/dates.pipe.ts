import { Pipe, PipeTransform } from '@angular/core';
import { formatMonth, formatShortDate } from '../../core/utils/date.utils';

/** "2026-11" → "noviembre de 2026". */
@Pipe({ name: 'monthLabel' })
export class MonthLabelPipe implements PipeTransform {
  transform(key: string): string {
    return formatMonth(key);
  }
}

/** "2026-11-30" → "lun, 30 nov". */
@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  transform(iso: string): string {
    return formatShortDate(iso);
  }
}

/** "2026-11-30" → "30/11/2026" (vacío si no hay fecha). */
@Pipe({ name: 'dmy' })
export class DmyPipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    if (!iso) return '';
    const [year, month, day] = iso.split('-');
    return `${day}/${month}/${year}`;
  }
}
