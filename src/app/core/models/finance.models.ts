/**
 * Modelo de datos de Steady.
 *
 * Decisiones clave:
 * - Los importes se guardan en céntimos (enteros) para evitar errores de coma flotante.
 * - Las fechas se guardan como texto ISO local `YYYY-MM-DD` (sin hora ni zona horaria),
 *   así un cargo "el día 5" nunca se desplaza por cambios de horario.
 * - Todo cuelga de `SteadyData`, que lleva `schemaVersion` para poder migrar el formato
 *   (exportar/importar JSON, Supabase) sin romper datos antiguos.
 */

/** Fecha local en formato `YYYY-MM-DD`. */
export type IsoDate = string;

/** Mes en formato `YYYY-MM`. */
export type MonthKey = string;

export type Periodicity = 'monthly' | 'quarterly' | 'yearly';

/** Días de antelación con los que avisar de un cargo. 0 = el mismo día. */
export type ReminderOffset = 0 | 1 | 3 | 7;

export const REMINDER_OFFSETS: readonly ReminderOffset[] = [0, 1, 3, 7];

export interface FixedExpense {
  id: string;
  name: string;
  amountCents: number;
  /** Día de cobro (1-31). Si el mes es más corto, se cobra el último día. */
  chargeDay: number;
  periodicity: Periodicity;
  /**
   * Mes (1-12) de referencia para trimestrales y anuales: un cargo trimestral con
   * `anchorMonth = 2` se cobra en feb, may, ago y nov. Se ignora en los mensuales.
   */
  anchorMonth: number;
  active: boolean;
  /** `null` = usar el aviso por defecto de los ajustes. */
  reminderDays: ReminderOffset | null;
}

export type SavingsMode = 'percent' | 'amount';

/**
 * Regla de ahorro. Se guardan los dos valores para que cambiar de modo no pierda
 * lo que el usuario escribió; solo cuenta el del modo activo.
 */
export interface SavingsRule {
  mode: SavingsMode;
  percent: number;
  amountCents: number;
}

export interface LeisureExpense {
  id: string;
  concept: string;
  amountCents: number;
  date: IsoDate;
}

/** Datos del mes en curso: lo que se reinicia con "Nuevo mes". */
export interface MonthState {
  period: MonthKey;
  leisure: LeisureExpense[];
  /**
   * Cargos marcados como pagados, con clave `${expenseId}@${fecha}`.
   * Preparado para la fase de "marcar como pagado"; aún sin interfaz.
   */
  paidCharges: string[];
}

/** Foto de un mes cerrado, para el futuro historial. */
export interface MonthSnapshot {
  period: MonthKey;
  closedAt: string;
  salaryCents: number;
  fixedCents: number;
  savingsCents: number;
  leisureBudgetCents: number;
  leisureSpentCents: number;
  leisure: LeisureExpense[];
}

export interface Settings {
  defaultReminderDays: ReminderOffset;
  notificationsEnabled: boolean;
}

export const SCHEMA_VERSION = 1;

export interface SteadyData {
  schemaVersion: typeof SCHEMA_VERSION;
  salaryCents: number;
  fixedExpenses: FixedExpense[];
  savings: SavingsRule;
  settings: Settings;
  currentMonth: MonthState;
  history: MonthSnapshot[];
}

/** Cargo concreto de un gasto fijo en una fecha. */
export interface Charge {
  expense: FixedExpense;
  date: IsoDate;
}

/** Cargo próximo con su cuenta atrás ya calculada. */
export interface UpcomingCharge extends Charge {
  daysLeft: number;
  countdown: string;
  reminderDays: ReminderOffset;
  /** Está dentro de la ventana de aviso. */
  remind: boolean;
}

export type AlertLevel = 'warning' | 'info';

export interface AppAlert {
  id: string;
  level: AlertLevel;
  message: string;
}
