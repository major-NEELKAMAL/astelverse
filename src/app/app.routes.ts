import { Routes } from '@angular/router';

import { HomeComponent } from './pages/home/home.component';
import { NotFoundComponent } from './pages/not-found/not-found.component';
import { ShellAgentComponent } from './pages/shell-agent/shell-agent.component';

const ADMIN_URL = 'https://admin.risegap.com/shell-agent';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Astelverse' },
  // The admin page moved to the shared admin panel (project: Shell Agent).
  // public/_redirects sends the old address there; this covers a link opened inside the app.
  {
    path: 'shell-agent/admin',
    canActivate: [() => { location.replace(ADMIN_URL); return false; }],
    children: [],
  },
  { path: 'shell-agent', component: ShellAgentComponent, title: 'Shell Agent · Astelverse' },
  { path: '**', component: NotFoundComponent, title: 'Page not found · Astelverse' },
];
