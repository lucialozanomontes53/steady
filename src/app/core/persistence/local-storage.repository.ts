import { Injectable } from '@angular/core';
import { SteadyData } from '../models/finance.models';
import { FinanceRepository } from './finance-repository';

export const STORAGE_KEY = 'steady.data';

/** Persistencia en el navegador. Devuelve los datos sin validar: el store los normaliza. */
@Injectable()
export class LocalStorageFinanceRepository extends FinanceRepository {
  override async load(): Promise<SteadyData | null> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SteadyData) : null;
    } catch {
      // JSON corrupto o almacenamiento bloqueado (modo privado): empezamos de cero.
      return null;
    }
  }

  override async save(data: SteadyData): Promise<void> {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Sin espacio o bloqueado: la app sigue funcionando en memoria.
    }
  }
}
