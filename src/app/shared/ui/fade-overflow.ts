import { DestroyRef, Directive, ElementRef, afterNextRender, inject, signal } from '@angular/core';

/**
 * Marca el elemento con la clase `overflowing` cuando su texto no cabe en una línea,
 * para desvanecer el final con CSS (sin puntos suspensivos). Se recalcula al cambiar
 * el tamaño (rotar el móvil, redimensionar la ventana).
 */
@Directive({
  selector: '[appFadeOverflow]',
  host: { '[class.overflowing]': 'overflowing()' },
})
export class FadeOverflow {
  protected readonly overflowing = signal(false);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    const check = () => this.overflowing.set(el.scrollWidth > el.clientWidth + 1);
    afterNextRender(() => {
      check();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(check);
      observer.observe(el);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
