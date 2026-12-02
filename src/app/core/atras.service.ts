import { Location } from '@angular/common';
import { Injectable, NgZone, inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SesionService } from './sesion.service';

/**
 * «Volver» de la app: la flecha de cada pantalla (BotonVolver) y el botón/gesto de atrás de Android.
 * Antes el de Android no estaba manejado y cerraba la app desde cualquier pantalla. Ahora:
 *  - en el inicio de la cuenta (o en el login) manda la app a segundo plano, como cualquier app de Android;
 *  - en una pestaña de la barra de abajo regresa al inicio;
 *  - en cualquier otra pantalla regresa a la anterior (o sube un nivel si se llegó directo).
 */
@Injectable({ providedIn: 'root' })
export class AtrasService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly sesion = inject(SesionService);
  private readonly zona = inject(NgZone);

  /** Escucha el botón de atrás de Android (en el navegador no hace nada). */
  iniciar() {
    if (!Capacitor.isNativePlatform()) return;
    App.addListener('backButton', () => this.zona.run(() => this.atrasAndroid()));
  }

  /** Flecha «volver» de las pantallas. */
  volver() {
    // Si se llegó directo a esta pantalla (sin historial), "atrás" sacaría de la app: subir un nivel.
    if ((history.state?.navigationId ?? 1) > 1) {
      this.location.back();
    } else {
      this.router.navigateByUrl(this.ruta().replace(/\/[^/]+$/, '') || '/');
    }
  }

  private atrasAndroid() {
    const ruta = this.ruta();
    if (!this.sesion.activa()) {
      // Activar cuenta / ingresar como empleado → login; en el login, a segundo plano
      if (ruta === '/login') App.minimizeApp();
      else this.router.navigateByUrl('/login', { replaceUrl: true });
      return;
    }
    const inicio = this.sesion.inicio();
    if (ruta === inicio) {
      App.minimizeApp();
    } else if (this.esPestana(ruta)) {
      this.router.navigateByUrl(inicio, { replaceUrl: true });
    } else {
      this.volver();
    }
  }

  private ruta(): string {
    return this.router.url.split(/[?#]/)[0];
  }

  /** ¿Es una de las pestañas de la barra de abajo? (las define cada rol en `data.items` de su ruta) */
  private esPestana(ruta: string): boolean {
    let r: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    while (r) {
      const items = [...(r.data['items'] ?? []), ...(r.data['itemsCajero'] ?? [])] as { ruta: string }[];
      if (items.some((i) => i.ruta === ruta)) return true;
      r = r.firstChild;
    }
    return false;
  }
}
