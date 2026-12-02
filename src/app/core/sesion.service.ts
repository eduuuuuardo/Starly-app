import { Injectable, computed, signal } from '@angular/core';
import { Rol, Usuario, Permiso } from './modelos';

const CLAVE_TOKEN = 'starly.token';
const CLAVE_USUARIO = 'starly.usuario';

/** Ruta de inicio de cada tipo de cuenta (igual que Navegacion.kt). */
export const INICIO_POR_ROL: Record<Rol, string> = {
  CLIENTE: '/cliente',
  EMPRESA: '/empresa',
  // El cajero empieza en la caja
  CAJERO: '/empresa/ventas',
  ADMIN: '/admin',
};

/** Sesión actual: token de Sanctum + usuario, guardados en localStorage para sobrevivir recargas. */
@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly _usuario = signal<Usuario | null>(leerUsuario());
  readonly usuario = this._usuario.asReadonly();
  readonly activa = computed(() => this._usuario() !== null && this.token !== null);

  /** El dueño puede todo; el cajero, solo lo que el dueño le dio. */
  puede(permiso: Permiso): boolean {
    const u = this._usuario();
    if (!u) return false;
    return u.rol === 'EMPRESA' || (u.rol === 'CAJERO' && (u.permisos ?? []).includes(permiso));
  }

  get token(): string | null {
    return localStorage.getItem(CLAVE_TOKEN);
  }

  iniciar(token: string, usuario: Usuario) {
    // El conteo de inactividad (InactividadService) empieza de cero con cada sesión
    localStorage.setItem('starly.ultimaActividad', String(Date.now()));
    localStorage.setItem(CLAVE_TOKEN, token);
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    this._usuario.set(usuario);
  }

  cerrar() {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    this._usuario.set(null);
  }

  inicio(): string {
    const u = this._usuario();
    return u ? INICIO_POR_ROL[u.rol] : '/login';
  }
}

function leerUsuario(): Usuario | null {
  try {
    const crudo = localStorage.getItem(CLAVE_USUARIO);
    return crudo && localStorage.getItem(CLAVE_TOKEN) ? (JSON.parse(crudo) as Usuario) : null;
  } catch {
    return null;
  }
}
