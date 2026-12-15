import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { IconComponent } from '../../icon.component';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [IconComponent, RouterLink],
  template: `
    <section class="wrap">
      <h1><app-icon name="compass" />Page not found</h1>
      <p>That page doesn't exist. <a routerLink="/"><app-icon name="home" />Go to the Astelverse home page</a>.</p>
    </section>
  `,
  styles: `section { padding: 56px 20px 80px; } h1 { margin: 0 0 8px; } p { color: var(--muted); }`,
})
export class NotFoundComponent {}
