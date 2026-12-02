import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { SesionService } from './sesion.service';
import { ToastService } from './toast.service';

const CLAVE_ACTIVIDAD = 'starly.ultimaActividad';
const EVENTOS = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;

/**
 * Cierra la sesión del negocio (dueño y empleados) y del admin tras `environment.minutosInactividad` sin tocar la app,
 * para que nadie registre ventas a nombre de otro si el celular de caja se queda solo. Los clientes no se cierran.
 * El backend aplica la misma regla (SESION_INACTIVA); esto es para que se vea al instante, sin esperar a una petición.
 * La última actividad se guarda en localStorage: si la app se cierra o queda en segundo plano, al volver se revisa.
 */
@Injectable({ providedIn: 'root' })
export class InactividadService {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly limiteMs = environment.minutosInactividad * 60_000;
  private ultimaGuardada = 0;

  iniciar() {
    const registrar = () => this.registrarActividad();
    for (const e of EVENTOS) document.addEventListener(e, registrar, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.revisar();
    });
    setInterval(() => this.revisar(), 15_000);
    this.revisar();
  }

  /** Al iniciar sesión el tiempo empieza de cero. */
  reiniciar() {
    this.ultimaGuardada = Date.now();
    localStorage.setItem(CLAVE_ACTIVIDAD, String(this.ultimaGuardada));
  }

  private aplica(): boolean {
    const rol = this.sesion.usuario()?.rol;
    return this.sesion.activa() && rol !== undefined && rol !== 'CLIENTE';
  }

  private registrarActividad() {
    if (!this.aplica()) return;
    // Revisar antes de anotar: si ya pasó el límite, el toque no revive la sesión
    if (this.revisar()) return;
    const ahora = Date.now();
    // No escribir en localStorage en cada toque
    if (ahora - this.ultimaGuardada > 5_000) {
      this.ultimaGuardada = ahora;
      localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora));
    }
  }

  /** Cierra la sesión si ya pasó el límite. Devuelve true si la cerró. */
  private revisar(): boolean {
    if (!this.aplica()) return false;
    const ultima = Number(localStorage.getItem(CLAVE_ACTIVIDAD)) || 0;
    if (ultima === 0) {
      // Sesión de antes de esta versión: empieza a contar desde ahora
      this.reiniciar();
      return false;
    }
    if (Date.now() - ultima < this.limiteMs) return false;

    this.sesion.cerrar();
    localStorage.removeItem(CLAVE_ACTIVIDAD);
    this.toast.mostrar(`Se cerró la sesión por ${environment.minutosInactividad} minutos sin actividad. Vuelve a entrar.`);
    this.router.navigateByUrl('/login');
    return true;
  }
}
