import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Steady',
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'plan',
    title: 'Plan · Steady',
    loadComponent: () => import('./features/plan/plan').then((m) => m.Plan),
  },
  {
    path: 'calendario',
    title: 'Calendario · Steady',
    loadComponent: () => import('./features/calendar/calendar').then((m) => m.Calendar),
  },
  { path: '**', redirectTo: '' },
];
