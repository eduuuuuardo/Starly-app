/** Camino del CLIENTE (ClienteApp.kt / ClientePantallas.kt): consulta sus puntos y canjea recompensas. */
import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of, switchMap, timer } from 'rxjs';
import { ApiService } from '../core/api.service';
import { mensajeDeError } from '../core/auth';
import { formatearDinero, gradienteEmpresa, formatearTelefono } from '../core/formato';
import {
  CodigoCanjeCliente,
  Empresa,
  MESES_VIGENCIA_PUNTOS,
  Membresia,
  Movimiento,
  PuntosEnEmpresa,
  REGLA_PREDETERMINADA,
  Recompensa,
  descuentoConPuntos,
} from '../core/modelos';
import { SesionService } from '../core/sesion.service';
import { ToastService } from '../core/toast.service';
import {
  Avatar,
  AvisoVencimiento,
  BotonVolver,
  Campo,
  Cargando,
  CodigoQr,
  Dialogo,
  DineroPipe,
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
 * Códigos de 6 dígitos que el cliente generó para canjear en caja (recompensa o descuento). Se consultan
 * cada pocos segundos mientras la pantalla está abierta (desaparecen al usarse); si no hay, no muestra nada.
 *
 * - modo "codigo" (detalle del negocio): muestra el número, solo de ese negocio.
 * - modo "aviso" (Inicio): NO muestra el número —cualquiera que agarre el teléfono lo vería—,
 *   solo avisa en qué negocio tiene un código activo y lleva a su pantalla.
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
                {{ lista.length === 1 ? 'Tienes un código activo en ' + lista[0].negocio : 'Tienes códigos activos en ' + lista.length + ' negocios' }}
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
                  {{ c.concepto }} · <span style="white-space:nowrap">vence en {{ restante(c.expiraEn) }}</span>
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
          <p class="body-medium" style="margin-top:6px">{{ c.concepto }} ({{ c.puntos | puntos }} pts)</p>
          <p class="display-small centrado" style="letter-spacing:8px;margin:12px 0 4px">{{ c.codigo }}</p>
          <p class="body-small secundario centrado">
            Díctaselo al cajero. <span style="white-space:nowrap">Vence en {{ restante(c.expiraEn) }}.</span>
          </p>
          <button type="button" class="boton texto" style="align-self:center;margin-top:4px" (click)="cancelar(c)">Cancelar código</button>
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

  /** Agrega un código recién generado sin esperar a la siguiente consulta. */
  agregar(c: CodigoCanjeCliente) {
    this.ahora.set(Date.now());
    this.codigos.set([c, ...this.codigos().filter((x) => x.empresaId !== c.empresaId)]);
  }

  protected cancelar(c: CodigoCanjeCliente) {
    this.codigos.set(this.codigos().filter((x) => x.id !== c.id));
    this.api.cancelarMiCodigo(c.id).subscribe({ error: () => undefined });
  }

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
  imports: [BotonVolver, PuntosPipe, AvisoVencimiento, EstadoVacio, Cargando, IconoRecompensa, CodigosCanje, Campo, Icono, DineroPipe],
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
        <st-codigos-canje #codigos [empresaId]="d.empresa.id" />

        <!-- Tus puntos son como dinero: tú eliges cómo usarlos y generas el código para la caja -->
        <h2 class="titulo-seccion">Usar mis puntos</h2>
        <div class="px-20">
          <p class="body-medium secundario">
            Equivalen a <strong>{{ saldoEnDinero() | dinero }}</strong>. Elige una recompensa o un descuento, genera tu código y díctaselo al cajero.
          </p>
          <div class="tarjeta r20 e1 p16 col gap-12" style="margin-top:12px">
            <p class="title-small fila gap-8"><st-icono nombre="recibo" [tam]="20" /> Descuento en tu cuenta</p>
            <st-campo [(valor)]="montoDescuento" etiqueta="¿Cuánto quieres descontar? ($)" modo="decimal" [soloMonto]="true" placeholder="0.00" />
            <button type="button" class="boton texto" style="align-self:flex-start;margin-top:-6px" [disabled]="saldoEnDinero() <= 0" (click)="usarTodo()">
              Usar todo ({{ saldoEnDinero() | dinero }})
            </button>
            @if (descuento()[0] > 0) {
              <p class="body-small secundario">
                Descuento de <strong>{{ descuento()[1] | dinero }}</strong> · usa {{ descuento()[0] | puntos }} puntos
                @if (descuento()[1] < montoDescuentoNumero()) {
                  (se ajusta al valor de tus puntos)
                }
              </p>
            }
            @if (errorDescuento(); as e) {
              <p class="error-texto">{{ e }}</p>
            }
            <button type="button" class="boton mediano" [disabled]="descuento()[0] <= 0 || !!errorDescuento() || generando()" (click)="generarDescuento()">
              Generar código
            </button>
          </div>
        </div>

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
                <button type="button" class="boton r12 compacto" [disabled]="generando()" (click)="generarRecompensa(r)">Generar código</button>
              } @else {
                <p class="label-medium secundario centrado">Faltan<br />{{ r.puntos - d.puntos.puntos | puntos }}</p>
              }
            </div>
          </div>
        } @empty {
          <st-estado-vacio icono="carrito" titulo="Sin recompensas por ahora" mensaje="Este negocio aún no publica recompensas." />
        }
      </div>

      @if (errorCodigo(); as e) {
        <p class="error-texto px-20" role="alert">{{ e }}</p>
      }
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
  private readonly toast = inject(ToastService);
  private readonly codigos = viewChild<CodigosCanje>('codigos');
  protected readonly generando = signal(false);
  protected readonly errorCodigo = signal<string | null>(null);
  protected readonly montoDescuento = signal('');
  protected readonly montoDescuentoNumero = computed(() => Number(this.montoDescuento()) || 0);
  private readonly regla = computed(() => this.detalle()?.empresa.reglaPuntos ?? REGLA_PREDETERMINADA);
  private readonly saldo = computed(() => this.detalle()?.puntos.puntos ?? 0);
  protected readonly saldoEnDinero = computed(() => descuentoConPuntos(this.saldo() * this.regla().valorPunto, this.regla())[1]);
  /** [puntos, descuento real] */
  protected readonly descuento = computed(() => descuentoConPuntos(this.montoDescuentoNumero(), this.regla()));
  protected readonly errorDescuento = computed(() =>
    this.descuento()[0] > this.saldo() ? `Te alcanza para un descuento de hasta ${formatearDinero(this.saldoEnDinero())}` : null,
  );
  protected readonly gradiente = gradienteEmpresa;
  protected readonly meses = MESES_VIGENCIA_PUNTOS;

  ngOnInit() {
    this.cargar();
  }

  protected usarTodo() {
    this.montoDescuento.set(this.saldoEnDinero().toFixed(2));
  }

  protected generarRecompensa(r: Recompensa) {
    this.generar({ recompensaId: r.id });
  }

  protected generarDescuento() {
    this.generar({ descuento: this.descuento()[1] });
  }

  private generar(que: { recompensaId: number } | { descuento: number }) {
    this.generando.set(true);
    this.errorCodigo.set(null);
    this.api.generarCodigoCanje(Number(this.id()), que).subscribe({
      next: (c) => {
        this.generando.set(false);
        this.montoDescuento.set('');
        this.codigos()?.agregar(c);
        this.toast.mostrar('Código listo: díctaselo al cajero');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      error: (e) => {
        this.generando.set(false);
        this.errorCodigo.set(mensajeDeError(e));
        this.toast.mostrar(mensajeDeError(e));
      },
    });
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
        <p class="body-small secundario">Muéstralo en caja al pagar: el negocio te busca por tu código, nombre o teléfono para darte los puntos de tu compra.</p>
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
  template: `<st-perfil [nombre]="u.nombre" [email]="u.email ?? formatearTelefono(u.telefono)" etiqueta="Cliente" [datos]="datos" />`,
})
export class ClientePerfil {
  protected readonly u = inject(SesionService).usuario()!;
  protected readonly formatearTelefono = formatearTelefono;
  protected readonly datos: [string, string][] = [
    ['Teléfono', formatearTelefono(this.u.telefono) || '—'],
    ...(this.u.email ? [['Correo', this.u.email] as [string, string]] : []),
    ['Tipo de cuenta', 'Cliente'],
    ['Mi código', this.u.codigo ?? '—'],
  ];
}

