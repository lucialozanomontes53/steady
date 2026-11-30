import { SteadyData } from '../models/finance.models';

/**
 * Contrato de persistencia. El store solo conoce esta clase abstracta, así que
 * cambiar localStorage por Supabase (fase 2) es proporcionar otra implementación
 * en `app.config.ts` sin tocar componentes ni cálculos.
 *
 * Es asíncrona a propósito: localStorage responde al instante, pero una base de
 * datos remota no.
 */
export abstract class FinanceRepository {
  abstract load(): Promise<SteadyData | null>;
  abstract save(data: SteadyData): Promise<void>;
}
