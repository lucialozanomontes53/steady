import {
  Component,
  DestroyRef,
  ElementRef,
  Injectable,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

/** Ancho del botón de la papelera (px): lo que se queda abierta la fila. */
const ACTION_WIDTH = 76;
/** Aire entre el contenido de la fila y la papelera cuando está abierta. */
const GAP = 16;
/** Cuánto se desplaza la fila abierta. */
const OPEN_OFFSET = ACTION_WIDTH + GAP;
/** Movimiento mínimo (px) para decidir si el gesto es horizontal o de scroll. */
const SLOP = 8;

/**
 * Coordina las filas deslizables: solo una abierta a la vez, y tocar fuera la cierra
 * (como en iOS).
 */
@Injectable({ providedIn: 'root' })
export class SwipeRows {
  readonly open = signal<SwipeRow | null>(null);
  private listening = false;

  setOpen(row: SwipeRow | null): void {
    this.open.set(row);
    if (row && !this.listening && typeof document !== 'undefined') {
      this.listening = true;
      document.addEventListener('pointerdown', this.onOutside, true);
      document.addEventListener('click', this.onClick, true);
    }
  }

  close(row: SwipeRow): void {
    if (this.open() === row) this.open.set(null);
  }

  /** Hasta cuándo se ignora el click del toque que ha cerrado una fila. */
  private swallowUntil = 0;

  private readonly onOutside = (event: PointerEvent): void => {
    const row = this.open();
    if (row && !row.contains(event.target as Node)) {
      this.open.set(null);
      this.swallowUntil = event.timeStamp + 600;
    }
  };

  /** Tocar fuera solo cierra la fila abierta, como en iOS: ese toque no pulsa nada. */
  private readonly onClick = (event: MouseEvent): void => {
    if (event.timeStamp < this.swallowUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.swallowUntil = 0;
  };
}

/**
 * Fila de lista que se desliza a la izquierda para mostrar la papelera.
 * Se usa sobre el propio `<li>`: `<li appSwipeRow (swipeDelete)="…" deleteLabel="…">`.
 * Funciona con el dedo y con el ratón (arrastrando); con teclado, al llegar con Tab a la
 * papelera la fila se abre sola. Mientras se edita la fila, `swipeDisabled`.
 */
@Component({
  selector: 'li[appSwipeRow]',
  host: {
    class: 'swipe-row',
    '[class.swiping]': 'dragging()',
    '[class.open]': 'isOpen()',
    '(keydown.escape)': 'rows.close(this)',
  },
  template: `
    <button
      type="button"
      class="swipe-delete"
      [attr.aria-label]="deleteLabel()"
      [disabled]="swipeDisabled()"
      (click)="swipeDelete.emit()"
      (focus)="rows.setOpen(this)"
      (blur)="onBlur($event)"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
      </svg>
    </button>
    <div
      class="swipe-content"
      [style.transform]="offset() ? 'translateX(' + offset() + 'px)' : null"
      (pointerdown)="onDown($event)"
      (pointermove)="onMove($event)"
      (pointerup)="onUp($event)"
      (pointercancel)="onUp($event)"
    >
      <ng-content />
    </div>
  `,
})
export class SwipeRow {
  readonly deleteLabel = input('Eliminar');
  readonly swipeDisabled = input(false);
  readonly swipeDelete = output<void>();

  protected readonly rows = inject(SwipeRows);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly isOpen = computed(() => this.rows.open() === this && !this.swipeDisabled());
  protected readonly dragging = signal(false);
  private readonly dragOffset = signal(0);
  protected readonly offset = computed(() =>
    this.dragging() ? this.dragOffset() : this.isOpen() ? -OPEN_OFFSET : 0,
  );

  private start: { x: number; y: number; base: number; id: number } | null = null;
  /** Tras arrastrar, el navegador lanza un click que no debe tocar nada de la fila. */
  private swallowClick = false;

  constructor() {
    // En captura, para frenar el click antes de que llegue a checks, enlaces o botones.
    const onClick = (event: MouseEvent) => this.onContentClick(event);
    this.el.addEventListener('click', onClick, true);
    inject(DestroyRef).onDestroy(() => {
      this.el.removeEventListener('click', onClick, true);
      this.rows.close(this);
    });
  }

  contains(node: Node | null): boolean {
    return !!node && this.el.contains(node);
  }

  protected onDown(event: PointerEvent): void {
    this.swallowClick = false;
    if (this.swipeDisabled() || !event.isPrimary || event.button !== 0) return;
    // En campos de texto se arrastra para seleccionar, no para borrar.
    if ((event.target as Element).closest('input, textarea, select')) return;
    this.start = { x: event.clientX, y: event.clientY, base: this.offset(), id: event.pointerId };
  }

  protected onMove(event: PointerEvent): void {
    const start = this.start;
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    if (!this.dragging()) {
      if (Math.abs(dy) > SLOP && Math.abs(dy) >= Math.abs(dx)) {
        this.start = null; // es scroll vertical
        return;
      }
      if (Math.abs(dx) <= SLOP) return;
      this.dragging.set(true);
      // Con ratón, el arrastre empieza seleccionando texto: se quita la selección.
      window.getSelection()?.removeAllRanges();
      this.rows.setOpen(null);
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    }

    event.preventDefault();
    let next = start.base + dx;
    if (next > 0) next = 0;
    // Pasado el ancho del botón, cuesta más (efecto goma).
    if (next < -OPEN_OFFSET) next = -OPEN_OFFSET + (next + OPEN_OFFSET) / 3;
    this.dragOffset.set(next);
  }

  protected onUp(event: PointerEvent): void {
    if (!this.start || event.pointerId !== this.start.id) return;
    this.start = null;
    if (!this.dragging()) return;
    const open = this.dragOffset() < -ACTION_WIDTH / 2;
    this.dragging.set(false);
    this.swallowClick = true;
    this.rows.setOpen(open ? this : null);
    if (!open) this.rows.close(this);
  }

  private onContentClick(event: MouseEvent): void {
    if ((event.target as Element).closest('.swipe-delete')) return;
    if (!this.swallowClick && !this.isOpen()) return;
    event.preventDefault();
    event.stopPropagation();
    if (this.swallowClick) {
      // Es el click que el navegador lanza al soltar tras arrastrar: no cambia nada.
      this.swallowClick = false;
    } else {
      // Un toque con la fila abierta solo la cierra (no marca checks ni abre enlaces).
      this.rows.close(this);
    }
  }

  protected onBlur(event: FocusEvent): void {
    if (!this.contains(event.relatedTarget as Node | null)) this.rows.close(this);
  }
}
