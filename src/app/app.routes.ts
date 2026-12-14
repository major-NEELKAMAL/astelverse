import { Routes } from '@angular/router';

import { HomeComponent } from './pages/home/home.component';
import { NotFoundComponent } from './pages/not-found/not-found.component';
import { ShellAgentComponent } from './pages/shell-agent/shell-agent.component';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Astelverse' },
  { path: 'shell-agent', component: ShellAgentComponent, title: 'Shell Agent · Astelverse' },
  { path: '**', component: NotFoundComponent, title: 'Page not found · Astelverse' },
];
