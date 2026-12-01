import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwipeRow } from './swipe-row';

@Component({
  imports: [SwipeRow],
  template: `
    <ul class="list">
      <li appSwipeRow deleteLabel="Eliminar café" (swipeDelete)="deleted.set(true)">
        <input type="checkbox" aria-label="Pagado" (change)="toggled.set(true)" />
        Café
      </li>
    </ul>
  `,
})
class Host {
  readonly deleted = signal(false);
  readonly toggled = signal(false);
}

function pointer(el: Element, type: string, x: number, y = 0): void {
  el.dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      isPrimary: true,
      pointerId: 1,
      bubbles: true,
    }),
  );
}

describe('SwipeRow (deslizar para borrar)', () => {
  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const row = root.querySelector('li')!;
    const content = root.querySelector('.swipe-content')!;
    const trash = root.querySelector<HTMLButtonElement>('.swipe-delete')!;
    return { fixture, row, content, trash };
  }

  it('al deslizar a la izquierda se queda abierta con la papelera', async () => {
    const { fixture, row, content } = await setup();
    pointer(content, 'pointerdown', 200);
    pointer(content, 'pointermove', 150);
    pointer(content, 'pointermove', 100);
    pointer(content, 'pointerup', 100);
    // Con ratón, el navegador lanza un click al soltar: no debe cerrarla.
    content.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(row.classList).toContain('open');
  });

  it('un deslizamiento corto vuelve a cerrarla', async () => {
    const { fixture, row, content } = await setup();
    pointer(content, 'pointerdown', 200);
    pointer(content, 'pointermove', 180);
    pointer(content, 'pointerup', 180);
    await fixture.whenStable();
    expect(row.classList).not.toContain('open');
  });

  it('un gesto vertical (scroll) no abre la fila', async () => {
    const { fixture, row, content } = await setup();
    pointer(content, 'pointerdown', 200, 0);
    pointer(content, 'pointermove', 190, 40);
    pointer(content, 'pointermove', 100, 40);
    pointer(content, 'pointerup', 100, 40);
    await fixture.whenStable();
    expect(row.classList).not.toContain('open');
  });

  it('la papelera borra y tiene nombre accesible', async () => {
    const { fixture, trash } = await setup();
    expect(trash.getAttribute('aria-label')).toBe('Eliminar café');
    trash.click();
    expect(fixture.componentInstance.deleted()).toBe(true);
  });

  it('con la fila abierta, tocarla la cierra sin marcar el check', async () => {
    const { fixture, row, content } = await setup();
    pointer(content, 'pointerdown', 200);
    pointer(content, 'pointermove', 100);
    pointer(content, 'pointerup', 100);
    await fixture.whenStable();
    const check = row.querySelector('input')!;
    pointer(check, 'pointerdown', 20);
    pointer(check, 'pointerup', 20);
    check.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.toggled()).toBe(false);
    expect(row.classList).not.toContain('open');
  });
});
