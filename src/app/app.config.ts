import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { SessionService } from './core/auth/session.service';
import { supabaseConfigured } from './core/auth/supabase.client';
import { FinanceRepository } from './core/persistence/finance-repository';
import { LocalStorageFinanceRepository } from './core/persistence/local-storage.repository';
import { SupabaseFinanceRepository } from './core/persistence/supabase.repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // Con Supabase configurado: cuentas y datos en la nube. Si no, modo local como antes.
    {
      provide: FinanceRepository,
      useClass: supabaseConfigured ? SupabaseFinanceRepository : LocalStorageFinanceRepository,
    },
    // Recupera la sesión y carga los datos antes de pintar la primera pantalla.
    provideAppInitializer(() => inject(SessionService).start()),
  ],
};
