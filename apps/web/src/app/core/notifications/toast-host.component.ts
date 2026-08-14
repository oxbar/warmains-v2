import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-host" role="status" aria-live="polite">
      @for (toast of toasts(); track toast.id) {
        <div class="toast" [class]="'toast--' + toast.kind">
          <span>{{ toast.message }}</span>
          <button type="button" class="toast__close" (click)="toastService.dismiss(toast.id)" aria-label="Dismiss">
            &times;
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-host {
      position: fixed;
      inset-block-end: var(--sp-4);
      inset-inline-end: var(--sp-4);
      display: grid;
      gap: var(--sp-2);
      z-index: 1000;
      max-width: min(420px, calc(100vw - 2rem));
    }
    .toast {
      display: flex;
      align-items: center;
      gap: var(--sp-3);
      padding: var(--sp-3) var(--sp-4);
      border-radius: var(--radius);
      border-inline-start: 4px solid var(--info);
      background: var(--surface-raised);
      box-shadow: var(--shadow-2);
      font-weight: var(--fw-bold);
      color: var(--text-strong);
      animation: slide-in 180ms ease-out;
    }
    .toast--success { border-inline-start-color: var(--success); }
    .toast--error { border-inline-start-color: var(--danger); }
    .toast__close {
      margin-inline-start: auto;
      background: none;
      border: 0;
      font-size: 1.25rem;
      cursor: pointer;
      color: var(--text-muted);
    }
    @keyframes slide-in { from { opacity: 0; transform: translateY(8px); } }
  `,
})
export class ToastHostComponent {
  protected readonly toastService = inject(ToastService);
  protected readonly toasts = this.toastService.toasts;
}
