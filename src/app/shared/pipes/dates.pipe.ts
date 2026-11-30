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
