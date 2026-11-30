import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { FinanceRepository } from './core/persistence/finance-repository';
import { LocalStorageFinanceRepository } from './core/persistence/local-storage.repository';
import { FinanceStore } from './core/state/finance.store';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // Fase 2: cambiar por SupabaseFinanceRepository sin tocar nada más.
    { provide: FinanceRepository, useClass: LocalStorageFinanceRepository },
    // Carga los datos guardados antes de pintar la primera pantalla.
    provideAppInitializer(() => inject(FinanceStore).init()),
  ],
};
