import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Rol, Permiso } from './modelos';
import { SesionService } from './sesion.service';
import { ToastService } from './toast.service';

/** Errores con los que la sesión ya no sirve: se cierra y se vuelve al login. */
const CODIGOS_SIN_SESION = ['NO_AUTENTICADO', 'SESION_INACTIVA', 'SUSCRIPCION_VENCIDA', 'EMPRESA_SUSPENDIDA'];

/**
 * Agrega "Authorization: Bearer <token>" a cada petición de la API
 * y cierra la sesión si el backend dice que ya no es válida.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  const toast = inject(ToastService);
  const token = sesion.token;
  const esAuth = req.url.includes('/auth/login') || req.url.includes('/auth/activar');

  const peticion = token && !esAuth
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
    : req.clone({ setHeaders: { Accept: 'application/json' } });

  return next(peticion).pipe(
    catchError((e: HttpErrorResponse) => {
      if (!esAuth && sesion.activa() && CODIGOS_SIN_SESION.includes(e.error?.codigo)) {
        sesion.cerrar();
        toast.mostrar(mensajeDeError(e));
        router.navigateByUrl('/login');
      }
      return throwError(() => e);
    }),
  );
};

/** Mensaje para el usuario a partir de un error de la API ({ codigo, mensaje }). */
export function mensajeDeError(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) return 'No se pudo conectar con el servidor';
    if (typeof e.error?.mensaje === 'string') return e.error.mensaje;
  }
  return 'Ocurrió un error. Intenta de nuevo.';
}

/** Solo deja pasar a usuarios con sesión del rol indicado; a los demás los manda a su inicio. */
export function rolGuard(...roles: Rol[]): CanActivateFn {
  return () => {
    const sesion = inject(SesionService);
    const router = inject(Router);
    const u = sesion.usuario();
    if (!sesion.activa() || !u) return router.parseUrl('/login');
    return roles.includes(u.rol) ? true : router.parseUrl(sesion.inicio());
  };
}

/** Pantallas del negocio que requieren un permiso (el dueño los tiene todos; al cajero se los da el dueño). */
export function permisoGuard(permiso: Permiso): CanActivateFn {
  return () => {
    const sesion = inject(SesionService);
    return sesion.puede(permiso) ? true : inject(Router).parseUrl(sesion.inicio());
  };
}

/** Login y activación: si ya hay sesión, ir directo al inicio del usuario. */
export const sinSesionGuard: CanActivateFn = () => {
  const sesion = inject(SesionService);
  return sesion.activa() ? inject(Router).parseUrl(sesion.inicio()) : true;
};
