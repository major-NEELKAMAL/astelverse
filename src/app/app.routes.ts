import { Routes } from '@angular/router';

import { HomeComponent } from './pages/home/home.component';
import { NotFoundComponent } from './pages/not-found/not-found.component';
import { ShellAgentComponent } from './pages/shell-agent/shell-agent.component';
import { ShellAgentAdminComponent } from './pages/shell-agent-admin/shell-agent-admin.component';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Astelverse' },
  { path: 'shell-agent/admin', component: ShellAgentAdminComponent, title: 'Shell Agent admin · Astelverse' },
  { path: 'shell-agent', component: ShellAgentComponent, title: 'Shell Agent · Astelverse' },
  { path: '**', component: NotFoundComponent, title: 'Page not found · Astelverse' },
];
