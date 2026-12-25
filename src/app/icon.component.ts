import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Small line icons drawn inline (no icon font or package): <app-icon name="refresh" />.
 * They take the text colour and size, so they fit buttons, links, menus and headings.
 */
const ICONS: Record<string, string[]> = {
  overview: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  requests: ['M8 6h12', 'M8 12h12', 'M8 18h12', 'M4 6h.01', 'M4 12h.01', 'M4 18h.01'],
  accounts: ['M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1',
             'M16 3.5a4 4 0 0 1 0 7.5', 'M22 21v-1a6 6 0 0 0-4-5.6'],
  versions: ['M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z', 'M7.5 7.5h.01'],
  models: ['M7 7h10v10H7z', 'M10 10h4v4h-4z', 'M9 2v3', 'M15 2v3', 'M9 19v3', 'M15 19v3',
           'M2 9h3', 'M2 15h3', 'M19 9h3', 'M19 15h3'],
  logs: ['M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z', 'M14 3v5h5', 'M9 13h6', 'M9 17h6'],
  refresh: ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 4v7h-7'],
  logout: ['M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4', 'M16 17l5-5-5-5', 'M21 12H9'],
  login: ['M15 3h4a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-4', 'M10 17l5-5-5-5', 'M15 12H3'],
  plus: ['M12 5v14', 'M5 12h14'],
  edit: ['M4 20h4L19 9l-4-4L4 16z', 'M13 7l4 4'],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13', 'M9 7V4h6v3'],
  check: ['M5 12l5 5L20 7'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  ban: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M5.6 5.6l12.8 12.8'],
  power: ['M12 3v9', 'M6.3 6.3a8 8 0 1 0 11.4 0'],
  first: ['M11 17l-5-5 5-5', 'M18 17l-5-5 5-5'],
  prev: ['M15 18l-6-6 6-6'],
  next: ['M9 18l6-6-6-6'],
  last: ['M13 17l5-5-5-5', 'M6 17l5-5-5-5'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M21 21l-4.35-4.35'],
  filter: ['M3 4h18l-7 9v6l-4 2v-8z'],
  copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
  key: ['M7.5 19.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M10.5 12.5L20 3', 'M17 6l3 3', 'M14.5 8.5l2 2'],
  save: ['M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M8 3v5h7', 'M8 21v-7h8v7'],
  older: ['M12 5v14', 'M6 13l6 6 6-6'],
  mail: ['M3 6h18v12H3z', 'M3 7l9 6 9-6'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21v-1a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v1'],
  send: ['M22 2L11 13', 'M22 2l-7 20-4-9-9-4z'],
  back: ['M19 12H5', 'M12 19l-7-7 7-7'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  terminal: ['M4 17l6-6-6-6', 'M12 19h8'],
  start: ['M6 4l14 8-14 8z'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16v-4', 'M12 8h.01'],
  alert: ['M12 3l10 18H2z', 'M12 10v4', 'M12 17h.01'],
  chart: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
  home: ['M3 11l9-8 9 8', 'M5 10v10h5v-6h4v6h5V10'],
  crown: ['M3 18h18', 'M3 8l4 5 5-8 5 8 4-5-2 10H5z'],
  briefcase: ['M3 7h18v13H3z', 'M8 7V4h8v3', 'M3 12h18'],
  megaphone: ['M3 10v4h4l8 5V5L7 10z', 'M18 9a4 4 0 0 1 0 6'],
  image: ['M3 4h18v16H3z', 'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', 'M21 16l-5-5L5 20'],
  wrench: ['M14.7 6.3a4 4 0 0 0 5 5L22 9a6 6 0 0 1-8-8z', 'M14.7 6.3L3 18l3 3 11.7-11.7'],
  pot: ['M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z', 'M2 12h2', 'M20 12h2', 'M9 3c-1 1.5 1 2.5 0 4', 'M14 3c-1 1.5 1 2.5 0 4'],
  kundali: ['M3 3h18v18H3z', 'M3 3l18 18', 'M21 3L3 21', 'M12 3l9 9-9 9-9-9z'],
  book: ['M12 6c-2.5-2-6-2.5-9-2v14c3-.5 6.5 0 9 2 2.5-2 6-2.5 9-2V4c-3-.5-6.5 0-9 2z', 'M12 6v14'],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v6H4V6h6'],
  arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
  sparkle: ['M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z'],
  building: ['M4 21V4h10v17', 'M14 9h6v12', 'M2 21h20', 'M8 8h2', 'M8 12h2', 'M8 16h2'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
  compass: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M16 8l-2 6-6 2 2-6z'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
  eye: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
};

@Component({
  selector: 'app-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    @for (d of paths(); track $index) { <svg:path [attr.d]="d" /> }
  </svg>`,
  styles: [`:host { display: inline-flex; width: 1.1em; height: 1.1em; vertical-align: -0.2em; flex: none; }
            :host(.gap) { margin-right: .45em; }
            svg { width: 100%; height: 100%; }`],
  host: { '[class.gap]': 'gap()' },
})
export class IconComponent {
  name = input.required<string>();
  /** Space after the icon (on by default; off for an icon on its own). */
  gap = input(true);
  paths = computed(() => ICONS[this.name()] ?? ICONS['info']);
}
