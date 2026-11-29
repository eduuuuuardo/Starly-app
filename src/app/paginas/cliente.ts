/** Camino del CLIENTE (ClienteApp.kt / ClientePantallas.kt): consulta sus puntos y canjea recompensas. */
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of, switchMap, timer } from 'rxjs';
import { ApiService } from '../core/api.service';
import { mensajeDeError } from '../core/auth';
import { gradienteEmpresa } from '../core/formato';
import { CodigoCanjeCliente, Empresa, MESES_VIGENCIA_PUNTOS, Membresia, Movimiento, PuntosEnEmpresa, Recompensa } from '../core/modelos';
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
import { Campana, Perfil } from './comun';

export const PESTANAS_CLIENTE: ItemNavegacion[] = [
  { ruta: '/cliente', etiqueta: 'Inicio', icono: 'home' },
  { ruta: '/cliente/codigo', etiqueta: 'Mi código', icono: 'cuenta' },
  { ruta: '/cliente/historial', etiqueta: 'Historial', icono: 'calendario' },
  { ruta: '/cliente/perfil', etiqueta: 'Perfil', icono: 'persona' },
];

// ---------------------------------------------------------------- Código de canje en caja

/**
 * Códigos de 6 dígitos que un negocio pidió para canjear en caja. Se consultan cada pocos segundos
 * mientras la pantalla está abierta; si no hay códigos no muestra nada.
 *
 * - modo "codigo" (detalle del negocio): muestra el número, solo de ese negocio.
 * - modo "aviso" (Inicio): NO muestra el número —cualquiera que agarre el teléfono lo vería—,
 *   solo avisa qué negocio lo pidió y lleva a su pantalla.
 */
@Component({
  selector: 'st-codigos-canje',
  imports: [Icono, PuntosPipe, RouterLink],
  template: `
    @if (modo() === 'aviso') {
      <!-- Es una buena noticia (está por recibir una recompensa): tono de recompensa, no de alerta.
           Varios códigos se juntan en un solo aviso para no empujar "Mis negocios" hacia abajo. -->
      @if (visibles(); as lista) {
        @if (lista.length) {
          <div
            class="tarjeta r20 e1 p16"
            style="margin:16px 20px 0;width:auto;background:color-mix(in srgb, var(--ambar) 18%, var(--surface))"
          >
            <div class="fila gap-12">
              <span style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--ambar);color:var(--texto-oscuro);flex:none">
                <st-icono nombre="regalo" [tam]="22" />
              </span>
              <p class="title-small crece">
                {{ lista.length === 1 ? lista[0].negocio + ' te pidió un código' : lista.length + ' negocios te pidieron un código' }}
              </p>
            </div>
            @for (c of lista; track c.id) {
              <a
                class="fila gap-12"
                style="min-height:48px;margin-top:6px;padding-left:52px;text-decoration:none;color:inherit"
                [routerLink]="['/cliente/negocio', c.empresaId]"
              >
                <span class="body-small secundario crece">
                  @if (lista.length > 1) {
                    <strong>{{ c.negocio }}</strong> ·
                  }
                  {{ c.recompensa }} · <span style="white-space:nowrap">vence en {{ restante(c.expiraEn) }}</span>
                </span>
                <span class="label-large primario" style="white-space:nowrap">Ver código</span>
              </a>
            }
          </div>
        }
      }
    } @else {
      @for (c of visibles(); track c.id) {
        <div class="tarjeta r20 e4 p16 col" style="margin:16px 20px 0;width:auto;border:2px solid var(--ambar)">
          <p class="label-large fila gap-8"><st-icono nombre="regalo" [tam]="18" style="color:var(--ambar)" /> Código para canjear en caja</p>
          <p class="body-medium" style="margin-top:6px">{{ c.recompensa }} ({{ c.puntos | puntos }} pts)</p>
          <p class="display-small centrado" style="letter-spacing:8px;margin:12px 0 4px">{{ c.codigo }}</p>
          <p class="body-small secundario centrado">
            Díctaselo al cajero. <span style="white-space:nowrap">Vence en {{ restante(c.expiraEn) }}.</span>
          </p>
        </div>
      }
    }
  `,
})
export class CodigosCanje {
  readonly modo = input<'codigo' | 'aviso'>('codigo');
  /** En modo "codigo", solo los del negocio que se está viendo. */
  readonly empresaId = input<number | null>(null);
  private readonly api = inject(ApiService);
  protected readonly codigos = signal<CodigoCanjeCliente[]>([]);
  protected readonly visibles = computed(() => {
    const id = this.empresaId();
    return id == null ? this.codigos() : this.codigos().filter((c) => c.empresaId === id);
  });
  private readonly ahora = signal(Date.now());

  constructor() {
    // Consulta al abrir y luego cada 4 s; se detiene sola al salir de la pantalla.
    timer(0, 4000)
      .pipe(
        switchMap(() => this.api.codigosCanje().pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((lista) => {
        this.ahora.set(Date.now());
        if (lista) this.codigos.set(lista);
      });
  }

  protected restante(expiraEn: string) {
    const seg = Math.max(0, Math.round((new Date(expiraEn).getTime() - this.ahora()) / 1000));
    const min = Math.floor(seg / 60);
    return min > 0 ? `${min} min` : `${seg} s`;
  }
}

// ---------------------------------------------------------------- Inicio

@Component({
  selector: 'st-cliente-inicio',
  imports: [Avatar, Icono, PuntosPipe, Cargando, EstadoVacio, PildoraPuntos, AvisoVencimiento, RouterLink, CodigosCanje, Campana],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado">
        <div class="fila gap-12">
          <st-avatar [texto]="usuario.nombre" />
          <div class="crece">
            <p class="body-medium blanco-suave">Hola,</p>
            <p class="title-large">{{ usuario.nombre }}</p>
          </div>
          <st-campana ruta="/cliente/notificaciones" />
        </div>
        <div class="espacio-28"></div>
        <!-- Los puntos no se juntan entre negocios: en vez de un total, lo que sí puede usar -->
        @if (membresias(); as lista) {
          @if (listas() > 0) {
            <p class="display-small">{{ listas() }} {{ listas() === 1 ? 'recompensa lista' : 'recompensas listas' }}</p>
            <p class="body-medium blanco-suave">
              para canjear en {{ negociosConListas() === 1 ? '1 negocio' : negociosConListas() + ' negocios' }}
            </p>
          } @else if (masCercana(); as p) {
            <p class="body-medium blanco-suave">Tu próxima recompensa</p>
            <p class="title-large" style="margin-top:2px">Te faltan {{ p.faltan | puntos }} pts para {{ p.nombre }}</p>
            <p class="body-medium blanco-suave">en {{ p.negocio }}</p>
          } @else if (lista.length) {
            <p class="title-large">Sigue sumando puntos</p>
          }
        }
        <div class="espacio-16"></div>
        <a class="boton blanco-violeta" routerLink="/cliente/codigo"><st-icono nombre="cuenta" [tam]="18" /> Mostrar mi código</a>
        <div class="espacio-4"></div>
      </header>
      <st-codigos-canje modo="aviso" />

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
  protected readonly listas = computed(() => (this.membresias() ?? []).reduce((s, m) => s + m.disponibles, 0));
  protected readonly negociosConListas = computed(() => (this.membresias() ?? []).filter((m) => m.disponibles > 0).length);
  /** Si todavía no le alcanza para nada: la recompensa a la que le falta menos. */
  protected readonly masCercana = computed(() => {
    const opciones = (this.membresias() ?? [])
      .filter((m) => m.proxima)
      .map((m) => ({ faltan: m.proxima!.puntos - m.puntos, nombre: m.proxima!.nombre, negocio: m.empresa.nombre }));
    return opciones.sort((a, b) => a.faltan - b.faltan)[0] ?? null;
  });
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
  imports: [BotonVolver, PuntosPipe, AvisoVencimiento, EstadoVacio, Cargando, IconoRecompensa, Dialogo, CodigosCanje],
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
        <st-codigos-canje [empresaId]="d.empresa.id" />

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
                <button type="button" class="boton r12 compacto" (click)="aCanjear.set(r)">Cómo canjear</button>
              } @else {
                <p class="label-medium secundario centrado">Faltan<br />{{ r.puntos - d.puntos.puntos | puntos }}</p>
              }
            </div>
          </div>
        } @empty {
          <st-estado-vacio icono="carrito" titulo="Sin recompensas por ahora" mensaje="Este negocio aún no publica recompensas." />
        }
      </div>

      <!-- El canje se hace en caja: así el negocio confirma que el cliente está ahí y entrega la recompensa -->
      <st-dialogo [abierto]="aCanjear() !== null" titulo="Canjéala en caja" [centrado]="true" (cerrar)="aCanjear.set(null)">
        @if (aCanjear(); as r) {
          <div icono style="display:flex;justify-content:center;margin-bottom:16px"><st-icono-recompensa [tipo]="r.tipo" /></div>
        }
        @if (aCanjear(); as r) {
          <p class="centrado"><strong>{{ r.nombre }}</strong> · {{ r.puntos | puntos }} pts</p>
          <ol class="body-medium" style="margin:12px 0 0;padding-left:20px;display:grid;gap:6px">
            <li>Pide en caja «{{ r.nombre }}».</li>
            <li>Te aparecerá aquí un código de 6 dígitos.</li>
            <li>Díctaselo al cajero y listo: se descuentan tus puntos.</li>
          </ol>
        }
        <ng-container acciones>
          <button type="button" class="boton r12" (click)="aCanjear.set(null)">Entendido</button>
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
  protected readonly detalle = signal<DetalleNegocio | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly aCanjear = signal<Recompensa | null>(null);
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
        <p class="body-small secundario">Muéstralo en caja al pagar: el negocio busca tu código o tu correo para darte los puntos de tu compra.</p>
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

