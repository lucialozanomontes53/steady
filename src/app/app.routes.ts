import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: 'entrar',
    title: 'Entrar · Steady',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  // Páginas legales: públicas, con o sin sesión.
  {
    path: 'privacidad',
    title: 'Privacidad · Steady',
    data: { doc: 'privacidad' },
    loadComponent: () => import('./features/legal/legal-page').then((m) => m.LegalPage),
  },
  {
    path: 'condiciones',
    title: 'Condiciones · Steady',
    data: { doc: 'condiciones' },
    loadComponent: () => import('./features/legal/legal-page').then((m) => m.LegalPage),
  },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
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
      {
        path: 'me-deben',
        title: 'Me deben · Steady',
        loadComponent: () => import('./features/debts/debts').then((m) => m.Debts),
      },
      {
        path: 'compras',
        title: 'Compras · Steady',
        loadComponent: () => import('./features/purchases/purchases').then((m) => m.Purchases),
      },
      {
        path: 'ahorros',
        title: 'Ahorros · Steady',
        loadComponent: () => import('./features/savings/savings').then((m) => m.Savings),
      },
      {
        path: 'estadisticas',
        title: 'Estadísticas · Steady',
        loadComponent: () => import('./features/stats/stats').then((m) => m.Stats),
      },
      {
        path: 'historial',
        title: 'Historial · Steady',
        loadComponent: () => import('./features/history/history').then((m) => m.History),
      },
      {
        path: 'perfil',
        title: 'Perfil · Steady',
        loadComponent: () => import('./features/profile/profile').then((m) => m.Profile),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
