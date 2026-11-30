import { Component, computed, input, signal } from '@angular/core';
import { AppAlert } from '../../core/models/finance.models';

/** Banners discretos dentro de la app. Se pueden descartar durante la sesión. */
@Component({
  selector: 'app-alert-list',
  template: `
    @for (a of visible(); track a.id) {
      <div class="alert" [class.warning]="a.level === 'warning'" role="status">
        <span class="dot" aria-hidden="true"></span>
        <span class="grow">{{ a.message }}</span>
        <button type="button" class="icon-btn" (click)="dismiss(a.id)" aria-label="Descartar aviso">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 8px;
    }
    :host:empty {
      display: none;
    }
    .alert {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 6px 6px 14px;
      border-radius: var(--radius-sm);
      background: var(--info-soft);
      font-size: 0.9rem;
    }
    .alert.warning {
      background: var(--warn-soft);
      color: var(--warn);
    }
    .dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
      opacity: 0.6;
      flex-shrink: 0;
    }
    .icon-btn {
      width: 30px;
      height: 30px;
    }
  `,
})
export class AlertList {
  readonly alerts = input.required<AppAlert[]>();
  private readonly dismissed = signal<ReadonlySet<string>>(new Set());

  protected readonly visible = computed(() =>
    this.alerts().filter((a) => !this.dismissed().has(a.id)),
  );

  protected dismiss(id: string): void {
    this.dismissed.update((set) => new Set([...set, id]));
  }
}
