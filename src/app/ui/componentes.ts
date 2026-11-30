/**
 * Componentes visuales compartidos: réplica de ui/componentes/Componentes.kt del proyecto Kotlin.
 * Los estilos viven en src/styles.scss.
 */
import { Location } from '@angular/common';
import {
  Component,
  ElementRef,
  Pipe,
  PipeTransform,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import QRCode from 'qrcode';
import { formatearDinero, formatearFecha, formatearFechaHora, formatearPuntos } from '../core/formato';
import { Movimiento, TipoRecompensa, Vencimiento, Permiso } from '../core/modelos';
import { ICONOS, NombreIcono } from './iconos';

// ---------------------------------------------------------------- Pipes de formato

@Pipe({ name: 'puntos' })
export class PuntosPipe implements PipeTransform {
  transform(n: number | null | undefined) {
    return n == null ? '–' : formatearPuntos(n);
  }
}

@Pipe({ name: 'dinero' })
export class DineroPipe implements PipeTransform {
  transform(n: number | null | undefined) {
    return n == null ? '–' : formatearDinero(n);
  }
}

@Pipe({ name: 'fecha' })
export class FechaPipe implements PipeTransform {
  transform(v: string | null | undefined) {
    return formatearFecha(v);
  }
}

@Pipe({ name: 'fechaHora' })
export class FechaHoraPipe implements PipeTransform {
  transform(v: string | null | undefined) {
    return formatearFechaHora(v);
  }
}

// ---------------------------------------------------------------- Icono

@Component({
  selector: 'st-icono',
  template: `<svg [attr.width]="tam()" [attr.height]="tam()" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path [attr.d]="ruta()" />
  </svg>`,
  host: { style: 'display:inline-flex;flex:none' },
})
export class Icono {
  readonly nombre = input.required<NombreIcono>();
  readonly tam = input(24);
  protected readonly ruta = computed(() => ICONOS[this.nombre()]);
}

// ---------------------------------------------------------------- Logo (campana de restaurante con estrella)

@Component({
  selector: 'st-logo',
  template: `<svg [attr.width]="tam()" [attr.height]="tam()" viewBox="0 0 56 56" aria-label="Starly">
    <path d="M28 4l3.4 6.9 7.6 1.1-5.5 5.4 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6-5.5-5.4 7.6-1.1z" fill="#FFC145" />
    <path d="M4 46a24 24 0 0 1 48 0z" [attr.fill]="color()" />
    <path d="M12.96 40.53A16 16 0 0 1 21.24 31.5" fill="none" stroke="rgb(255 255 255 / 0.55)" stroke-width="3" stroke-linecap="round" />
    <rect x="2" y="48" width="52" height="6" rx="3" [attr.fill]="color()" />
  </svg>`,
  host: { style: 'display:inline-flex' },
})
export class Logo {
  readonly tam = input(52);
  readonly color = input('#5B3DF5');
}

// ---------------------------------------------------------------- Avatar

@Component({
  selector: 'st-avatar',
  template: `{{ inicial() }}`,
  host: {
    '[style.width.px]': 'tam()',
    '[style.height.px]': 'tam()',
    '[style.fontSize.px]': 'tam() * 0.42',
    '[style.background]': 'fondo()',
    '[style.color]': 'color()',
    style: 'display:grid;place-items:center;flex:none;border-radius:50%;font-weight:700;line-height:1',
  },
})
export class Avatar {
  readonly texto = input.required<string>();
  readonly tam = input(48);
  readonly fondo = input('rgb(255 255 255 / 0.22)');
  readonly color = input('#fff');
  protected readonly inicial = computed(() => this.texto().trim().charAt(0).toUpperCase());
}

// ---------------------------------------------------------------- Pastilla de puntos (icono estrella + "450 pts")

@Component({
  selector: 'st-pildora-puntos',
  imports: [Icono, PuntosPipe],
  template: `<span class="pildora label-large" style="background:#fff;color:var(--texto-oscuro)">
    <st-icono nombre="estrella" [tam]="16" style="color:var(--ambar)" />{{ puntos() | puntos }} pts
  </span>`,
})
export class PildoraPuntos {
  readonly puntos = input.required<number>();
}

// ---------------------------------------------------------------- Aviso de vencimiento

@Component({
  selector: 'st-aviso-vencimiento',
  imports: [Icono, PuntosPipe, FechaPipe],
  template: `<span
    class="pildora"
    [style.background]="pronto() ? 'var(--ambar)' : 'rgb(255 255 255 / 0.18)'"
    [style.color]="pronto() ? 'var(--texto-oscuro)' : '#fff'"
    style="white-space:normal"
  >
    <st-icono nombre="reloj" [tam]="16" />
    @if (pronto()) {
      {{ v().puntos | puntos }} pts vencen en {{ v().dias }} días ({{ v().fecha | fecha }})
    } @else {
      {{ v().puntos | puntos }} pts vencen el {{ v().fecha | fecha }}
    }
  </span>`,
})
export class AvisoVencimiento {
  readonly v = input.required<Vencimiento>();
  protected readonly pronto = computed(() => this.v().dias <= 15);
}

// ---------------------------------------------------------------- Cargando / Estado vacío

@Component({
  selector: 'st-cargando',
  template: `<div class="spinner"></div>`,
  host: { style: 'display:grid;place-items:center;min-height:200px' },
})
export class Cargando {}

@Component({
  selector: 'st-estado-vacio',
  imports: [Icono],
  template: `
    <div
      style="width:72px;height:72px;border-radius:50%;display:grid;place-items:center;background:var(--primary-container);color:var(--primary)"
    >
      <st-icono [nombre]="icono()" [tam]="34" />
    </div>
    <p class="title-medium centrado" style="margin-top:16px">{{ titulo() }}</p>
    <p class="body-medium secundario centrado" style="margin-top:4px">{{ mensaje() }}</p>
  `,
  host: { style: 'display:flex;flex-direction:column;align-items:center;padding:40px 32px' },
})
export class EstadoVacio {
  readonly icono = input.required<NombreIcono>();
  readonly titulo = input.required<string>();
  readonly mensaje = input.required<string>();
}

// ---------------------------------------------------------------- Icono de recompensa

@Component({
  selector: 'st-icono-recompensa',
  imports: [Icono],
  template: `
    @if (tipo() === 'PRODUCTO_GRATIS') {
      <st-icono nombre="estrella" />
    } @else {
      <span style="font-weight:800;font-size:20px">%</span>
    }
  `,
  host: {
    '[style.color]': 'color()',
    '[style.background]': "'color-mix(in srgb, ' + color() + ' 18%, transparent)'",
    '[style.opacity]': 'pausada() ? 0.5 : 1',
    style: 'width:48px;height:48px;border-radius:14px;display:grid;place-items:center;flex:none',
  },
})
export class IconoRecompensa {
  readonly tipo = input.required<TipoRecompensa>();
  readonly pausada = input(false);
  protected readonly color = computed(() => (this.tipo() === 'PRODUCTO_GRATIS' ? 'var(--ambar)' : 'var(--coral)'));
}

// ---------------------------------------------------------------- Fila de movimiento

@Component({
  selector: 'st-fila-movimiento',
  imports: [PuntosPipe, FechaHoraPipe, Icono],
  template: `
    <div class="tarjeta p14 fila gap-12" [style.opacity]="m().anulado ? 0.6 : 1">
      <div
        [style.color]="color()"
        [style.background]="'color-mix(in srgb, ' + color() + ' 15%, transparent)'"
        style="width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:20px;flex:none"
      >
        {{ gana() ? '+' : '−' }}
      </div>
      <div class="crece">
        <p class="title-small" [style.text-decoration]="m().anulado ? 'line-through' : 'none'">{{ m().titulo }}</p>
        <p class="body-small secundario">{{ m().descripcion }}</p>
        @if (m().anulado) {
          <p class="label-small coral">Anulado{{ m().motivoAnulacion ? ': ' + m().motivoAnulacion : '' }}</p>
        }
        @if (m().folio || m().ticket) {
          <p class="label-small secundario">{{ m().folio ? 'Folio ' + m().folio : 'Ticket ' + m().ticket }}</p>
        }
        <p class="label-small secundario">{{ m().fecha | fechaHora }}{{ m().registradoPor ? ' · Atendió ' + m().registradoPor : '' }}</p>
      </div>
      <span class="title-medium" [style.color]="color()">{{ gana() ? '+' : '' }}{{ m().puntos | puntos }}</span>
      @if (imprimible() && m().folio) {
        <button type="button" class="boton-icono" aria-label="Imprimir ticket" title="Imprimir ticket" (click)="imprimir.emit()">
          <st-icono nombre="imprimir" [tam]="20" />
        </button>
      }
      @if (puedeAnular() && m().anulable) {
        <button type="button" class="boton-icono coral" aria-label="Anular" title="Anular movimiento" (click)="anular.emit()">
          <st-icono nombre="borrar" [tam]="20" />
        </button>
      }
    </div>
  `,
  host: { class: 'lista-item', style: 'display:block' },
})
export class FilaMovimiento {
  readonly m = input.required<Movimiento>();
  /** Muestra el botón de imprimir ticket (solo en la caja del negocio). */
  readonly imprimible = input(false);
  readonly imprimir = output<void>();
  /** Muestra el botón de anular (solo el dueño, en la ficha del cliente). */
  readonly puedeAnular = input(false);
  readonly anular = output<void>();
  protected readonly gana = computed(() => this.m().puntos > 0);
  protected readonly color = computed(() => (this.gana() ? 'var(--verde)' : 'var(--coral)'));
}

// ---------------------------------------------------------------- Campo de texto (OutlinedTextField)

let idCampo = 0;

@Component({
  selector: 'st-campo',
  imports: [Icono],
  template: `
    <label class="campo" [attr.for]="id">
      @if (icono(); as i) {
        <st-icono class="campo-icono" [nombre]="i" />
      }
      <span class="campo-cuerpo">
        <span class="campo-etiqueta">{{ etiqueta() }}</span>
        @if (multilinea()) {
          <textarea [id]="id" rows="3" [placeholder]="placeholder()" [value]="valor()" (input)="cambio($event)"></textarea>
        } @else {
          <input
            [id]="id"
            [type]="tipo() === 'password' && verTexto() ? 'text' : tipo()"
            [attr.inputmode]="modo()"
            [attr.autocomplete]="autocompletar()"
            [placeholder]="placeholder()"
            [value]="valor()"
            (input)="cambio($event)"
          />
        }
      </span>
      @if (tipo() === 'password') {
        <button
          type="button"
          class="boton-icono"
          style="margin-right:-8px"
          [attr.aria-label]="verTexto() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
          [attr.aria-pressed]="verTexto()"
          (click)="$event.preventDefault(); verTexto.set(!verTexto())"
        >
          <st-icono [nombre]="verTexto() ? 'ojoCerrado' : 'ojo'" />
        </button>
      }
    </label>
  `,
  host: { style: 'display:block;width:100%' },
})
export class Campo {
  readonly valor = model('');
  readonly etiqueta = input.required<string>();
  readonly icono = input<NombreIcono | null>(null);
  readonly tipo = input<'text' | 'email' | 'password'>('text');
  readonly modo = input<'text' | 'email' | 'numeric' | 'decimal' | 'tel' | null>(null);
  readonly autocompletar = input<string | null>(null);
  readonly placeholder = input('');
  readonly multilinea = input(false);
  /** Solo dígitos, máximo 6 (como el filtro de puntos en Kotlin). */
  readonly soloNumeros = input(false);
  /** Máximo de dígitos con soloNumeros (6 por defecto; 8 para el código de empleado). */
  readonly digitos = input(6);
  /** Dinero: dígitos con punto decimal y hasta 2 decimales (ej. 350.50). */
  readonly soloMonto = input(false);
  /** Teléfono: dígitos, espacios, guiones, paréntesis y +, máximo 20 caracteres. */
  readonly soloTelefono = input(false);
  protected readonly id = `campo-${++idCampo}`;
  /** Contraseña visible mientras se escribe (botón del ojo). */
  protected readonly verTexto = signal(false);

  protected cambio(e: Event) {
    const el = e.target as HTMLInputElement | HTMLTextAreaElement;
    let v = el.value;
    if (this.soloNumeros()) {
      v = v.replace(/\D/g, '').slice(0, this.digitos());
      if (v !== el.value) el.value = v;
    } else if (this.soloMonto()) {
      const [entero, ...resto] = v.replace(',', '.').replace(/[^\d.]/g, '').split('.');
      v = entero.slice(0, 6) + (resto.length ? '.' + resto.join('').slice(0, 2) : '');
      if (v !== el.value) el.value = v;
    } else if (this.soloTelefono()) {
      v = v.replace(/[^\d\s()+-]/g, '').slice(0, 20);
      if (v !== el.value) el.value = v;
    }
    this.valor.set(v);
  }
}

// ---------------------------------------------------------------- Switch

@Component({
  selector: 'st-switch',
  template: `<button
    type="button"
    role="switch"
    class="switch"
    [class.encendido]="valor()"
    [attr.aria-checked]="valor()"
    [attr.aria-label]="etiqueta()"
    [disabled]="deshabilitado()"
    [style.opacity]="deshabilitado() ? 0.4 : 1"
    (click)="$event.stopPropagation(); valor.set(!valor()); cambio.emit(valor())"
  ></button>`,
  host: { style: 'display:inline-flex' },
})
export class Switch {
  readonly valor = model(false);
  readonly etiqueta = input('');
  /** No se puede tocar (por ejemplo, un permiso que el usuario no puede dar). */
  readonly deshabilitado = input(false);
  readonly cambio = output<boolean>();
}

// ---------------------------------------------------------------- Botón volver

@Component({
  selector: 'st-boton-volver',
  imports: [Icono],
  template: `<button type="button" class="boton-icono sobre-gradiente" aria-label="Volver" (click)="volver()">
    <st-icono nombre="volver" />
  </button>`,
})
export class BotonVolver {
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  protected volver() {
    // Si se llegó directo a esta pantalla (sin historial), "atrás" sacaría de la app: subir un nivel.
    if ((history.state?.navigationId ?? 1) > 1) {
      this.location.back();
    } else {
      this.router.navigateByUrl(this.router.url.split('?')[0].replace(/\/[^/]+$/, '') || '/');
    }
  }
}

// ---------------------------------------------------------------- Tarjeta informativa

@Component({
  selector: 'st-tarjeta-info',
  imports: [Icono],
  template: `<div class="tarjeta r16 p16 contenedor fila gap-12" style="align-items:flex-start">
    <st-icono nombre="info" class="primario" />
    <p class="body-small"><ng-content /></p>
  </div>`,
  host: { style: 'display:block' },
})
export class TarjetaInfo {}

// ---------------------------------------------------------------- Diálogo (AlertDialog)

@Component({
  selector: 'st-dialogo',
  template: `
    @if (abierto()) {
      <div class="dialogo-fondo" (click)="descartable() && cerrar.emit()">
        <div class="dialogo" role="dialog" aria-modal="true" [attr.aria-label]="titulo()" (click)="$event.stopPropagation()">
          <ng-content select="[icono]" />
          <h2 class="dialogo-titulo" [class.centrado]="centrado()">{{ titulo() }}</h2>
          <div class="dialogo-texto"><ng-content /></div>
          <div class="dialogo-acciones"><ng-content select="[acciones]" /></div>
        </div>
      </div>
    }
  `,
})
export class Dialogo {
  readonly abierto = input(false);
  readonly titulo = input.required<string>();
  readonly centrado = input(false);
  readonly descartable = input(true);
  readonly cerrar = output<void>();
}

// ---------------------------------------------------------------- Código QR

@Component({
  selector: 'st-codigo-qr',
  template: `<canvas #lienzo [attr.aria-label]="'Código QR ' + texto()" role="img"></canvas>`,
  host: { style: 'display:inline-flex' },
})
export class CodigoQr {
  readonly texto = input.required<string>();
  readonly tam = input(220);
  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');

  constructor() {
    effect(() => {
      QRCode.toCanvas(this.lienzo().nativeElement, this.texto(), {
        width: this.tam(),
        margin: 1,
        color: { dark: '#1B1530', light: '#FFFFFF' },
      });
    });
  }
}

// ---------------------------------------------------------------- Barra de navegación inferior

export interface ItemNavegacion {
  ruta: string;
  etiqueta: string;
  icono: NombreIcono;
  /** Solo se muestra si el usuario tiene este permiso. */
  permiso?: Permiso;
}

@Component({
  selector: 'st-barra-navegacion',
  imports: [RouterLink, RouterLinkActive, Icono],
  template: `<nav class="barra-navegacion">
    @for (item of items(); track item.ruta) {
      <a [routerLink]="item.ruta" routerLinkActive="activo" [routerLinkActiveOptions]="{ exact: true }">
        <span class="indicador"><st-icono [nombre]="item.icono" /></span>
        <span>{{ item.etiqueta }}</span>
      </a>
    }
  </nav>`,
})
export class BarraNavegacion {
  readonly items = input.required<ItemNavegacion[]>();
}
