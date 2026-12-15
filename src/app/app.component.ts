import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

import { IconComponent } from './icon.component';

/** Site shell: header, the routed page, footer. */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IconComponent, RouterOutlet, RouterLink],
  templateUrl: './app.component.html',
  styles: `
    header { padding-block: 24px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; font-size: 20px; letter-spacing: .2px; text-decoration: none; }
    .brand svg { width: 28px; height: 28px; color: var(--star); }
    footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 20px; border-top: 1px solid var(--line); padding-block: 20px 32px; font-size: 14px; color: var(--muted); }
    footer span app-icon { color: var(--star); }
    footer a { color: inherit; }
  `,
})
export class AppComponent {
  readonly year = new Date().getFullYear();
}
