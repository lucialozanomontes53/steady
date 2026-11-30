import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { rememberReturnUrl } from './return-url';

/** Secciones de la app: necesitan sesión (salvo en modo local, sin Supabase). */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.status() !== 'signed-out') return true;
  // Tras entrar se vuelve a la sección que se intentaba abrir.
  if (state.url !== '/') rememberReturnUrl(state.url);
  return inject(Router).createUrlTree(['/entrar']);
};

/** Pantalla de acceso: solo tiene sentido sin sesión. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.status() === 'signed-out' ? true : inject(Router).createUrlTree(['/']);
};
