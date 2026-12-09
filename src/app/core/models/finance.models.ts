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

export type Periodicity = 'monthly' | 'quarterly' | 'yearly' | 'custom';

/** Unidad de una repetición personalizada («cada 3 semanas»). */
export type RepeatUnit = 'day' | 'week' | 'month' | 'year';

export const REPEAT_UNITS: readonly RepeatUnit[] = ['day', 'week', 'month', 'year'];

/**
 * Repetición personalizada, como los eventos recurrentes de un calendario: cada
 * `every` unidades a partir de `start` y, si hay `end`, hasta esa fecha (incluida).
 * En meses y años se repite el día de `start` (29-31 se ajusta a meses cortos).
 */
export interface Recurrence {
  every: number;
  unit: RepeatUnit;
  start: IsoDate;
  end: IsoDate | null;
}

/** Días de antelación con los que avisar de un cargo. 0 = el mismo día. */
export type ReminderOffset = 0 | 1 | 3 | 7;

export const REMINDER_OFFSETS: readonly ReminderOffset[] = [0, 1, 3, 7];

/** Colores para distinguir los gastos fijos (en el calendario y en el Plan). */
export type ExpenseColor =
  'sand' | 'orange' | 'red' | 'pink' | 'violet' | 'blue' | 'teal' | 'green' | 'grey';

export const EXPENSE_COLORS: readonly ExpenseColor[] = [
  'sand',
  'orange',
  'red',
  'pink',
  'violet',
  'blue',
  'teal',
  'green',
  'grey',
];

export const DEFAULT_EXPENSE_COLOR: ExpenseColor = 'sand';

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
  /** Solo con `periodicity: 'custom'`; en el resto, `null`. */
  repeat: Recurrence | null;
  active: boolean;
  /** `null` = usar el aviso por defecto de los ajustes. */
  reminderDays: ReminderOffset | null;
  /** Color de su etiqueta. Los gastos guardados antes de existir llevan `sand`. */
  color: ExpenseColor;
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

/** Categoría de un gasto puntual (no fijo) del mes. */
export type SpendCategory =
  'leisure' | 'food' | 'home' | 'transport' | 'health' | 'gifts' | 'shopping' | 'other';

export const SPEND_CATEGORIES: readonly SpendCategory[] = [
  'leisure',
  'food',
  'home',
  'transport',
  'health',
  'gifts',
  'shopping',
  'other',
];

/** Los gastos apuntados antes de existir las categorías eran de ocio. */
export const DEFAULT_SPEND_CATEGORY: SpendCategory = 'leisure';

/**
 * Gasto puntual del mes (una cena, un regalo, la farmacia...). Se resta de lo que queda
 * para gastar tras fijos y ahorro. Se llama `LeisureExpense` y vive en `leisure` por
 * compatibilidad con los datos guardados antes de tener categorías.
 */
export interface LeisureExpense {
  id: string;
  concept: string;
  amountCents: number;
  date: IsoDate;
  category: SpendCategory;
}

/** Dinero que entra aparte del sueldo (un extra, una venta, un regalo...). Suma al mes. */
export interface ExtraIncome {
  id: string;
  /** De dónde viene: "Freelance", "Vinted", "Abuela"... */
  source: string;
  amountCents: number;
  date: IsoDate;
}

/**
 * Datos del mes en curso: lo que se reinicia con "Nuevo mes". El "mes" va de día de
 * cobro a día de cobro (ver `periodRange`); `period` es el mes con el que se nombra.
 */
export interface MonthState {
  period: MonthKey;
  /** Día en que se ha cobrado el sueldo de este mes; `null` = aún no se ha marcado. */
  salaryReceivedOn: IsoDate | null;
  /** Ingresos extra del mes (se suman a lo que hay para gastar). */
  incomes: ExtraIncome[];
  leisure: LeisureExpense[];
  /**
   * Cargos del mes marcados como pagados, con clave `${expenseId}@${fecha}`
   * (ver `chargeKey`). Se vacía con "Nuevo mes" y queda guardado en el historial.
   */
  paidCharges: string[];
}

/**
 * Cargo de un mes cerrado, copiado tal cual estaba: si luego se borra o cambia el
 * gasto fijo, el historial sigue mostrando lo que hubo.
 */
export interface SnapshotCharge {
  expenseId: string;
  name: string;
  amountCents: number;
  date: IsoDate;
  paid: boolean;
}

/** Foto de un mes cerrado que guarda "Nuevo mes" (se ve en `/historial`). */
export interface MonthSnapshot {
  period: MonthKey;
  closedAt: string;
  salaryCents: number;
  fixedCents: number;
  savingsCents: number;
  leisureBudgetCents: number;
  leisureSpentCents: number;
  leisure: LeisureExpense[];
  /** Primer y último día del periodo (`null` en meses cerrados antes de guardarlo). */
  first: IsoDate | null;
  last: IsoDate | null;
  /** Día en que se cobró el sueldo, si se marcó. */
  salaryReceivedOn: IsoDate | null;
  incomes: ExtraIncome[];
  extraIncomeCents: number;
  /** Cargos del mes y si se marcaron como pagados (vacío en meses cerrados antes de guardarlo). */
  charges: SnapshotCharge[];
}

/** Un cobro (total o parcial) de dinero que me deben. */
export interface DebtPayment {
  id: string;
  amountCents: number;
  date: IsoDate;
}

/**
 * Dinero que otra persona me debe. No toca los cubos del mes: es un apunte aparte.
 * Lo pendiente se calcula siempre a partir de `payments` (nunca se guarda).
 */
export interface Receivable {
  id: string;
  person: string;
  concept: string;
  amountCents: number;
  /** Cuándo se prestó o se adelantó el dinero. */
  date: IsoDate;
  /** Fecha en la que quedasteis en que lo devolvería (opcional). */
  dueDate: IsoDate | null;
  payments: DebtPayment[];
}

/** Deuda con lo cobrado y lo pendiente ya calculados. */
export interface ReceivableView extends Receivable {
  paidCents: number;
  pendingCents: number;
  settled: boolean;
  /** Fecha del último cobro (para ordenar las ya cobradas). */
  settledOn: IsoDate | null;
  /** Días hasta la fecha límite (negativo = vencida); `null` sin fecha límite. */
  dueInDays: number | null;
}

/** Prioridad de una compra pendiente. */
export type PurchasePriority = 'high' | 'normal' | 'low';

/**
 * Algo que quiero comprar más adelante. Es una lista aparte: no toca los cubos del mes
 * salvo que, al comprarlo, se apunte como gasto de ocio.
 */
export interface PlannedPurchase {
  id: string;
  name: string;
  /** Precio aproximado. */
  priceCents: number;
  /** Enlace a la tienda (solo http/https), o `null`. */
  url: string | null;
  note: string;
  priority: PurchasePriority;
  /** Cuándo se apuntó (para ordenar). */
  addedOn: IsoDate;
  /** Fecha en que se compró; `null` = pendiente. */
  purchasedOn: IsoDate | null;
  /** Gasto de ocio creado al comprarlo (para quitarlo si se deshace). */
  leisureId: string | null;
}

/**
 * De dónde sale un movimiento de la cuenta de ahorros:
 * - `leftover`: lo que sobró del ocio al cerrar un mes y se pasó a ahorros.
 * - `setAside`: lo apartado ese mes según la regla de ahorro (% o €).
 * - `manual`: apuntado a mano (saldo inicial, meter o sacar dinero).
 */
export type SavingsMovementKind = 'leftover' | 'setAside' | 'manual';

/**
 * Movimiento de la cuenta de ahorros. El saldo es la suma de todos (nunca se guarda).
 * `amountCents` lleva signo: positivo al meter dinero, negativo al sacarlo.
 */
export interface SavingsMovement {
  id: string;
  kind: SavingsMovementKind;
  amountCents: number;
  date: IsoDate;
  /** Concepto escrito a mano (solo en `manual`). */
  note: string;
  /** Mes cerrado del que viene (en `leftover` y `setAside`); `null` en los manuales. */
  period: MonthKey | null;
  /** Al sacar dinero: a qué se destina (`null` al meter o en movimientos antiguos). */
  use: SavingsUse | null;
  /** Ingreso extra creado en el mes abierto al pasarlo a la cuenta (para deshacerlo). */
  incomeId: string | null;
  /** Compra de la lista marcada como comprada con este dinero (para deshacerlo). */
  purchaseId: string | null;
}

/**
 * Para qué se saca dinero de ahorros:
 * - `account`: vuelve a la cuenta normal; entra como ingreso extra del mes abierto.
 * - `purchase`: se gasta directamente en algo; no toca el mes.
 */
export type SavingsUse = 'account' | 'purchase';

export interface Settings {
  defaultReminderDays: ReminderOffset;
  notificationsEnabled: boolean;
  /** Al cerrar el mes, sumar también lo apartado a la cuenta de ahorros (se recuerda). */
  setAsideToSavings: boolean;
}

export const SCHEMA_VERSION = 1;

export interface SteadyData {
  schemaVersion: typeof SCHEMA_VERSION;
  salaryCents: number;
  /** Día del mes en que se cobra el sueldo (1-31); `null` = el día 1 (mes natural). */
  salaryDay: number | null;
  fixedExpenses: FixedExpense[];
  savings: SavingsRule;
  settings: Settings;
  currentMonth: MonthState;
  history: MonthSnapshot[];
  /** Dinero que me deben (no se reinicia con "Nuevo mes"). */
  receivables: Receivable[];
  /** Futuras compras (no se reinicia con "Nuevo mes"). */
  purchases: PlannedPurchase[];
  /** Movimientos de la cuenta de ahorros (no se reinicia con "Nuevo mes"). */
  savingsMovements: SavingsMovement[];
}

/** Cargo concreto de un gasto fijo en una fecha. */
export interface Charge {
  expense: FixedExpense;
  date: IsoDate;
}

/** Cargo del mes abierto con su estado de pago. */
export interface MonthCharge extends Charge {
  key: string;
  paid: boolean;
  /** Días hasta el cargo (negativo = ya pasó la fecha). */
  daysLeft: number;
  /** Sin pagar y dentro de la ventana de aviso (o con la fecha ya pasada). */
  remind: boolean;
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
