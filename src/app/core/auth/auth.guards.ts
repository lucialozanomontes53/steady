import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Secciones de la app: necesitan sesión (salvo en modo local, sin Supabase). */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.status() === 'signed-out' ? inject(Router).createUrlTree(['/entrar']) : true;
};

/** Pantalla de acceso: solo tiene sentido sin sesión. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.status() === 'signed-out' ? true : inject(Router).createUrlTree(['/']);
};
