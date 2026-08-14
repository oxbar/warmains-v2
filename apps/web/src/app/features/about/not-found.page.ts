import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="container empty-state">
      <h1>404</h1>
      <p>That page does not exist — much like a Frostmourne drop for your alt.</p>
      <a class="btn btn-primary" routerLink="/">Back to safety</a>
    </div>
  `,
})
export class NotFoundPage {}
