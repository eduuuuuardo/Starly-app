import { Component, computed, inject } from '@angular/core';
import { ActualizacionService } from '../core/actualizacion.service';

const FORMATO_FECHA = new Intl.DateTimeFormat('es-MX', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/**
 * Franja arriba de todas las pantallas (también en el login) cuando hay una versión nueva de la app:
 *  - programada: «Actualización programada: miércoles 3 dic, 11:00 p.m.» + notas (solo aviso);
 *  - lista: «Hay una versión nueva de Starly» + botón «Actualizar ahora» (el negocio elige el momento, no a media venta).
 */
@Component({
  selector: 'st-aviso-actualizacion',
  template: `
    @if (estado(); as e) {
      <div class="aviso-actualizacion" role="status" aria-live="polite">
        <div class="crece">
          @if (e.tipo === 'programada') {
            <p class="label-large">Actualización programada: {{ fecha() }}</p>
          } @else {
            <p class="label-large">Hay una versión nueva de Starly</p>
          }
          @if (e.notas) {
            <p class="body-small">{{ e.notas }}</p>
          } @else if (e.tipo === 'lista') {
            <p class="body-small">Actualiza cuando no estés registrando una venta. Tarda unos segundos.</p>
          }
        </div>
        @if (e.tipo === 'lista') {
          <button type="button" class="boton" [disabled]="actualizacion.aplicando()" (click)="actualizacion.aplicar()">
            {{ actualizacion.aplicando() ? 'Actualizando…' : 'Actualizar ahora' }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    .aviso-actualizacion {
      position: sticky;
      top: env(safe-area-inset-top);
      z-index: 45;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 16px;
      background: var(--ambar);
      color: var(--texto-oscuro);
      box-shadow: var(--sombra-1);
    }
    .aviso-actualizacion .boton {
      flex: none;
      min-height: 40px;
      padding: 0 14px;
      background: var(--texto-oscuro);
      color: #fff;
    }
    p { margin: 0; }
  `,
})
export class AvisoActualizacion {
  protected readonly actualizacion = inject(ActualizacionService);
  protected readonly estado = this.actualizacion.estado;
  protected readonly fecha = computed(() => {
    const e = this.estado();
    return e?.tipo === 'programada' ? FORMATO_FECHA.format(e.desde) : '';
  });
}
