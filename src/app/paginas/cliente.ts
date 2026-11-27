/** Camino del CLIENTE (ClienteApp.kt / ClientePantallas.kt): consulta sus puntos y canjea recompensas. */
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { mensajeDeError } from '../core/auth';
import { gradienteEmpresa } from '../core/formato';
import { Empresa, MESES_VIGENCIA_PUNTOS, Membresia, Movimiento, PuntosEnEmpresa, Recompensa } from '../core/modelos';
import { SesionService } from '../core/sesion.service';
import { ToastService } from '../core/toast.service';
import {
  Avatar,
  AvisoVencimiento,
  BotonVolver,
  Cargando,
  CodigoQr,
  Dialogo,
  EstadoVacio,
  FilaMovimiento,
  Icono,
  IconoRecompensa,
  ItemNavegacion,
  PildoraPuntos,
  PuntosPipe,
} from '../ui/componentes';
import { Perfil } from './comun';

export const PESTANAS_CLIENTE: ItemNavegacion[] = [
  { ruta: '/cliente', etiqueta: 'Inicio', icono: 'home' },
  { ruta: '/cliente/codigo', etiqueta: 'Mi código', icono: 'cuenta' },
  { ruta: '/cliente/historial', etiqueta: 'Historial', icono: 'calendario' },
  { ruta: '/cliente/perfil', etiqueta: 'Perfil', icono: 'persona' },
];

// ---------------------------------------------------------------- Inicio

@Component({
  selector: 'st-cliente-inicio',
  imports: [Avatar, Icono, PuntosPipe, Cargando, EstadoVacio, PildoraPuntos, AvisoVencimiento, RouterLink],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado">
        <div class="fila gap-12">
          <st-avatar [texto]="usuario.nombre" />
          <div>
            <p class="body-medium blanco-suave">Hola,</p>
            <p class="title-large">{{ usuario.nombre }}</p>
          </div>
        </div>
        <div class="espacio-28"></div>
        <p class="body-medium blanco-suave">Tus puntos totales</p>
        <p class="display-medium">{{ total() | puntos }}</p>
        <div class="espacio-16"></div>
        <a class="boton blanco-violeta" routerLink="/cliente/codigo"><st-icono nombre="cuenta" [tam]="18" /> Mostrar mi código</a>
        <div class="espacio-4"></div>
      </header>

      <h2 class="titulo-seccion">Mis negocios</h2>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (membresias(); as lista) {
        @for (m of lista; track m.empresa.id) {
          <div class="lista-item-6">
            <a class="tarjeta r24 e4" style="overflow:hidden;color:#fff" [routerLink]="['/cliente/negocio', m.empresa.id]">
              <div [style.background]="gradiente(m.empresa.color)" style="padding:20px">
                <div class="fila gap-12">
                  <st-avatar [texto]="m.empresa.nombre" [tam]="46" />
                  <div class="crece">
                    <p class="title-medium">{{ m.empresa.nombre }}</p>
                    <p class="body-small blanco-suave">{{ m.empresa.categoria }}</p>
                  </div>
                  <st-pildora-puntos [puntos]="m.puntos" />
                </div>
                <div class="espacio-20"></div>
                @if (m.proxima; as p) {
                  <p class="body-small">Te faltan {{ p.puntos - m.puntos | puntos }} pts para {{ p.nombre }}</p>
                  <div class="progreso" style="margin-top:8px"><div [style.width.%]="progreso(m)"></div></div>
                }
                @if (m.disponibles > 0) {
                  <p class="label-large fila gap-8" style="margin-top:10px">
                    <st-icono nombre="check" [tam]="18" />
                    {{ m.disponibles === 1 ? '1 recompensa lista para canjear' : m.disponibles + ' recompensas listas para canjear' }}
                  </p>
                }
                @if (m.vencimiento; as v) {
                  <div style="margin-top:12px"><st-aviso-vencimiento [v]="v" /></div>
                }
              </div>
            </a>
          </div>
        } @empty {
          <st-estado-vacio
            icono="estrella"
            titulo="Aún no tienes puntos"
            mensaje="Compra en un negocio afiliado y muestra tu código para empezar a acumular."
          />
        }
      } @else {
        <st-cargando />
      }
    </div>
  `,
})
export class ClienteInicio {
  private readonly api = inject(ApiService);
  protected readonly usuario = inject(SesionService).usuario()!;
  protected readonly membresias = signal<Membresia[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly total = computed(() => (this.membresias() ?? []).reduce((s, m) => s + m.puntos, 0));
  protected readonly gradiente = gradienteEmpresa;

  constructor() {
    this.api.membresias().subscribe({
      next: (m) => this.membresias.set(m),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected progreso(m: Membresia) {
    return m.proxima ? Math.min(100, Math.max(0, (m.puntos / m.proxima.puntos) * 100)) : 0;
  }
}

// ---------------------------------------------------------------- Detalle de negocio

interface DetalleNegocio {
  empresa: Empresa;
  puntos: PuntosEnEmpresa;
  recompensas: Recompensa[];
}

@Component({
  selector: 'st-cliente-negocio',
  imports: [BotonVolver, PuntosPipe, AvisoVencimiento, EstadoVacio, Cargando, IconoRecompensa, Dialogo],
  template: `
    @if (detalle(); as d) {
      <div class="pantalla">
        <header class="encabezado" [style.background]="gradiente(d.empresa.color)">
          <st-boton-volver />
          <h1 class="headline-medium" style="margin-top:16px">{{ d.empresa.nombre }}</h1>
          <p class="body-medium blanco-suave">{{ d.empresa.categoria }}</p>
          <div class="espacio-20"></div>
          <p class="body-medium blanco-suave">Tus puntos aquí</p>
          <p class="display-small">{{ d.puntos.puntos | puntos }}</p>
          @if (d.puntos.vencimiento; as v) {
            <div style="margin-top:10px"><st-aviso-vencimiento [v]="v" /></div>
          }
          <p class="body-small blanco-suave" style="margin-top:8px">
            Los puntos vencen {{ meses }} meses después de ganarlos. ¡Úsalos antes!
          </p>
        </header>

        <h2 class="titulo-seccion">Recompensas</h2>
        @for (r of d.recompensas; track r.id) {
          <div class="lista-item-6">
            <div class="tarjeta r20 e1 p16 fila gap-14">
              <st-icono-recompensa [tipo]="r.tipo" />
              <div class="crece">
                <p class="title-medium">{{ r.nombre }}</p>
                @if (r.descripcion) {
                  <p class="body-small secundario">{{ r.descripcion }}</p>
                }
                <p class="label-large primario" style="margin-top:6px">{{ r.puntos | puntos }} pts</p>
              </div>
              @if (d.puntos.puntos >= r.puntos) {
                <button type="button" class="boton r12 compacto" (click)="aCanjear.set(r)">Canjear</button>
              } @else {
                <p class="label-medium secundario centrado">Faltan<br />{{ r.puntos - d.puntos.puntos | puntos }}</p>
              }
            </div>
          </div>
        } @empty {
          <st-estado-vacio icono="carrito" titulo="Sin recompensas por ahora" mensaje="Este negocio aún no publica recompensas." />
        }
      </div>

      <st-dialogo [abierto]="aCanjear() !== null" titulo="¿Canjear recompensa?" [centrado]="true" (cerrar)="aCanjear.set(null)">
        @if (aCanjear(); as r) {
          <div icono style="display:flex;justify-content:center;margin-bottom:16px"><st-icono-recompensa [tipo]="r.tipo" /></div>
        }
        @if (aCanjear(); as r) {
          <p class="centrado">Usarás {{ r.puntos | puntos }} puntos para obtener: {{ r.nombre }}.</p>
        }
        <ng-container acciones>
          <button type="button" class="boton texto" (click)="aCanjear.set(null)">Cancelar</button>
          <button type="button" class="boton r12" [disabled]="canjeando()" (click)="canjear()">Canjear</button>
        </ng-container>
      </st-dialogo>
    } @else if (error(); as e) {
      <div class="pantalla">
        <header class="encabezado"><st-boton-volver /></header>
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      </div>
    } @else {
      <st-cargando style="min-height:100dvh" />
    }
  `,
})
export class ClienteNegocio {
  /** :id de la ruta (withComponentInputBinding). */
  readonly id = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly detalle = signal<DetalleNegocio | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly aCanjear = signal<Recompensa | null>(null);
  protected readonly canjeando = signal(false);
  protected readonly gradiente = gradienteEmpresa;
  protected readonly meses = MESES_VIGENCIA_PUNTOS;

  ngOnInit() {
    this.cargar();
  }

  private cargar() {
    const id = Number(this.id());
    forkJoin({
      empresa: this.api.empresa(id),
      puntos: this.api.puntosEnEmpresa(id),
      recompensas: this.api.recompensasDeEmpresa(id),
    }).subscribe({
      next: (d) => this.detalle.set(d),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected canjear() {
    const r = this.aCanjear();
    if (!r) return;
    this.canjeando.set(true);
    this.api.canjear(r.id).subscribe({
      next: () => {
        this.toast.mostrar(`¡Canjeaste ${r.nombre}! Muéstralo en caja.`);
        this.aCanjear.set(null);
        this.canjeando.set(false);
        this.cargar();
      },
      error: (e) => {
        this.toast.mostrar(mensajeDeError(e));
        this.aCanjear.set(null);
        this.canjeando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Mi código

@Component({
  selector: 'st-cliente-codigo',
  imports: [CodigoQr, Icono],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado" style="padding-bottom:84px">
        <h1 class="headline-medium">Mi código</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Muéstralo en caja al pagar para sumar puntos</p>
      </header>
      <div
        class="tarjeta r28 e8 p24 col"
        style="align-items:center;width:auto;margin:-56px 36px 0;position:relative;background:#fff;color:#1b1530"
      >
        @if (usuario.codigo; as codigo) {
          <st-codigo-qr [texto]="codigo" [tam]="220" />
          <p class="headline-small" style="margin-top:16px;letter-spacing:3px">{{ codigo }}</p>
        }
        <p class="body-medium" style="color:#6e6889">{{ usuario.nombre }}</p>
      </div>
      <div class="fila gap-10" style="margin:20px 36px 0">
        <st-icono nombre="info" class="primario" />
        <p class="body-small secundario">El negocio escanea o escribe tu código para asignarte los puntos de tu compra.</p>
      </div>
    </div>
  `,
})
export class ClienteCodigo {
  protected readonly usuario = inject(SesionService).usuario()!;
}

// ---------------------------------------------------------------- Historial

@Component({
  selector: 'st-cliente-historial',
  imports: [Cargando, EstadoVacio, FilaMovimiento],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado">
        <h1 class="headline-medium">Historial</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Tus puntos ganados y canjes</p>
      </header>
      <div class="espacio-12"></div>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (historial(); as lista) {
        @for (m of lista; track m.id) {
          <st-fila-movimiento [m]="m" />
        } @empty {
          <st-estado-vacio icono="calendario" titulo="Sin movimientos" mensaje="Aquí verás tus puntos ganados y tus canjes." />
        }
      } @else {
        <st-cargando />
      }
    </div>
  `,
})
export class ClienteHistorial {
  protected readonly historial = signal<Movimiento[] | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    inject(ApiService)
      .historialCliente()
      .subscribe({
        next: (h) => this.historial.set(h),
        error: (e) => this.error.set(mensajeDeError(e)),
      });
  }
}

// ---------------------------------------------------------------- Perfil

@Component({
  selector: 'st-cliente-perfil',
  imports: [Perfil],
  template: `<st-perfil [nombre]="u.nombre" [email]="u.email" etiqueta="Cliente" [datos]="datos" />`,
})
export class ClientePerfil {
  protected readonly u = inject(SesionService).usuario()!;
  protected readonly datos: [string, string][] = [
    ['Correo', this.u.email],
    ['Tipo de cuenta', 'Cliente'],
    ['Mi código', this.u.codigo ?? '—'],
  ];
}

