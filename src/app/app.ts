import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisoActualizacion } from './ui/aviso-actualizacion';
import { ToastService } from './core/toast.service';
import { InactividadService } from './core/inactividad.service';
import { AtrasService } from './core/atras.service';
import { ActualizacionService } from './core/actualizacion.service';

/** Punto de entrada de la interfaz (StarlyApp.kt): ancho máximo de 600px y snackbar global. */
@Component({
  imports: [RouterOutlet, AvisoActualizacion],
  selector: 'app-root',
  template: `
    <div class="franja-estado"></div>
    <div class="app-contenedor">
      <st-aviso-actualizacion />
      <router-outlet />
    </div>
    @if (toast.mensaje(); as m) {
      <div class="snackbar" role="status" aria-live="polite">{{ m }}</div>
    }
  `,
})
export class App {
  protected readonly toast = inject(ToastService);

  constructor() {
    inject(InactividadService).iniciar();
    inject(AtrasService).iniciar();
    inject(ActualizacionService).iniciar();
  }
}
