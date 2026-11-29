/** Camino de la EMPRESA (EmpresaApp.kt, EmpresaPantallas.kt, EmpresaClientes.kt). */
import { Component, Injectable, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { mensajeDeError } from '../core/auth';
import { esCorreoValido, formatearDinero } from '../core/formato';
import {
  ClienteEmpresa,
  Empresa,
  EstadisticasAvanzadas,
  EstadisticasEmpresa,
  MESES_VIGENCIA_PUNTOS,
  MONTO_MAXIMO_COMPRA,
  PESOS_POR_PUNTO,
  Movimiento,
  Recompensa,
  TIPOS_RECOMPENSA,
  TipoRecompensa,
  ViaCodigo,
  etiquetaTipo,
  planDesde,
  puntosPorCompra,
} from '../core/modelos';
import { SesionService } from '../core/sesion.service';
import { ToastService } from '../core/toast.service';
import {
  Avatar,
  BotonVolver,
  Campo,
  Cargando,
  Dialogo,
  DineroPipe,
  EstadoVacio,
  FechaHoraPipe,
  FechaPipe,
  FilaMovimiento,
  Icono,
  IconoRecompensa,
  ItemNavegacion,
  PuntosPipe,
  Switch,
  TarjetaInfo,
} from '../ui/componentes';
import { NombreIcono } from '../ui/iconos';
import { Campana, Perfil } from './comun';

export const PESTANAS_EMPRESA: ItemNavegacion[] = [
  { ruta: '/empresa', etiqueta: 'Panel', icono: 'home' },
  { ruta: '/empresa/ventas', etiqueta: 'Ventas', icono: 'recibo' },
  { ruta: '/empresa/recompensas', etiqueta: 'Recompensas', icono: 'carrito' },
  { ruta: '/empresa/clientes', etiqueta: 'Clientes', icono: 'cara' },
  { ruta: '/empresa/perfil', etiqueta: 'Perfil', icono: 'persona' },
];

/** Datos del negocio de la cuenta (nombre, plan, categoría); se piden una vez por sesión. */
@Injectable({ providedIn: 'root' })
export class EmpresaActual {
  private readonly api = inject(ApiService);
  private readonly sesion = inject(SesionService);
  readonly empresa = signal<Empresa | null>(null);
  /** Plan del negocio; null mientras no se carga la empresa. */
  readonly plan = computed(() => {
    const e = this.empresa();
    return e ? planDesde(e.plan) : null;
  });

  cargar() {
    const id = this.sesion.usuario()?.empresaId;
    if (id == null || this.empresa()?.id === id) return;
    this.api.empresa(id).subscribe({ next: (e) => this.empresa.set(e), error: () => undefined });
  }
}

// ---------------------------------------------------------------- Panel

@Component({
  selector: 'st-empresa-panel',
  imports: [Avatar, Icono, PuntosPipe, Cargando, EstadoVacio, RouterLink, Campana],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado">
        <div class="fila gap-12">
          <st-avatar [texto]="nombre()" />
          <div class="crece">
            <p class="body-medium blanco-suave">Panel de negocio</p>
            <p class="title-large">{{ nombre() }}</p>
          </div>
          @if (empresa(); as e) {
            <span class="pildora chica label-medium" style="background:var(--ambar);color:var(--texto-oscuro)">Plan {{ e.plan }}</span>
          }
          <st-campana ruta="/empresa/notificaciones" />
        </div>
        <div class="espacio-24"></div>
        <div class="fila gap-10">
          <div class="caja-dato"><p class="valor">{{ stats()?.clientes | puntos }}</p><p class="etiqueta">Clientes</p></div>
          <div class="caja-dato"><p class="valor">{{ stats()?.puntosOtorgados | puntos }}</p><p class="etiqueta">Puntos dados</p></div>
          <div class="caja-dato"><p class="valor">{{ stats()?.canjes | puntos }}</p><p class="etiqueta">Canjes</p></div>
        </div>
        <div class="espacio-4"></div>
      </header>

      <!-- Lo que más hace la caja: buscar al cliente para registrar su compra o canjear -->
      <div class="px-20" style="margin-top:20px">
        <a class="boton grande r12" routerLink="/empresa/ventas">
          <st-icono nombre="recibo" /> Registrar una venta
        </a>
        <p class="body-small secundario centrado" style="margin-top:6px">Con el código del cliente das puntos o canjeas</p>
      </div>

      <div class="rejilla-2 px-20" style="margin-top:16px">
        @for (a of acciones; track a.titulo) {
          <a class="tarjeta r20 e1 p16" [routerLink]="a.ruta">
            <span
              [style.color]="a.color"
              [style.background]="'color-mix(in srgb, ' + a.color + ' 15%, transparent)'"
              style="width:42px;height:42px;border-radius:50%;display:grid;place-items:center"
            >
              <st-icono [nombre]="a.icono" />
            </span>
            <p class="title-small" style="margin-top:12px">{{ a.titulo }}</p>
            <p class="body-small secundario">{{ a.subtitulo }}</p>
          </a>
        }
      </div>

      @if (plan(); as p) {
        @if (p.esPremium) {
          <h2 class="titulo-seccion">Estadísticas avanzadas</h2>
          @if (avanzadas(); as a) {
            <div class="rejilla-3 px-20">
              <div class="tarjeta r16 p14"><p class="title-large primario">{{ a.clientesActivos | puntos }}</p><p class="body-small secundario">Activos (últimos {{ a.diasInactivo }} días)</p></div>
              <div class="tarjeta r16 p14"><p class="title-large coral">{{ a.clientesInactivos | puntos }}</p><p class="body-small secundario">Sin visitas en {{ a.diasInactivo }} días</p></div>
              <div class="tarjeta r16 p14"><p class="title-large">{{ a.nuevosEsteMes | puntos }}</p><p class="body-small secundario">Nuevos este mes</p></div>
            </div>

            <div class="tarjeta r20 e1 p16 mx-20" style="margin-top:12px">
              <p class="title-small">Últimos 6 meses</p>
              @for (m of a.tendencia; track m.mes) {
                <div class="fila gap-12" style="margin-top:8px">
                  <span class="label-large" style="width:44px">{{ nombreMes(m.mes) }}</span>
                  <span class="body-medium crece">{{ m.puntos | puntos }} pts dados</span>
                  <span class="body-medium secundario">{{ m.canjes }} {{ m.canjes === 1 ? 'canje' : 'canjes' }}</span>
                </div>
              }
            </div>

            <div class="tarjeta r20 e1 p16 mx-20" style="margin-top:12px">
              <p class="title-small">Clientes más frecuentes</p>
              @for (c of a.topClientes; track c.id; let i = $index) {
                <a class="fila gap-12" style="margin-top:8px" [routerLink]="['/empresa/clientes', c.id]">
                  <span class="label-large secundario" style="width:16px">{{ i + 1 }}</span>
                  <span class="body-medium crece elipsis">{{ c.nombre }}</span>
                  <span class="title-small primario">{{ c.puntos | puntos }} pts</span>
                </a>
              } @empty {
                <p class="body-small secundario" style="margin-top:8px">Aún no has dado puntos.</p>
              }
            </div>

            <div class="tarjeta r20 e1 p16 mx-20" style="margin-top:12px">
              <p class="title-small">Recompensas más canjeadas</p>
              @for (r of a.topRecompensas; track r.nombre) {
                <div class="fila gap-12" style="margin-top:8px">
                  <span class="body-medium crece elipsis">{{ r.nombre }}</span>
                  <span class="body-medium secundario">{{ r.canjes }} {{ r.canjes === 1 ? 'canje' : 'canjes' }}</span>
                </div>
              } @empty {
                <p class="body-small secundario" style="margin-top:8px">Todavía no hay canjes.</p>
              }
            </div>
          } @else if (errorAvanzadas(); as e) {
            <st-estado-vacio icono="aviso" titulo="No se pudieron cargar" [mensaje]="e" />
          } @else {
            <st-cargando />
          }
        } @else {
          <div class="tarjeta r20 p16 fila gap-12 mx-20" style="margin-top:20px">
            <st-icono nombre="grafica" />
            <div class="crece">
              <p class="title-small">Estadísticas avanzadas</p>
              <p class="body-small secundario">
                Clientes activos e inactivos, los más frecuentes, recompensas más canjeadas y exportación a Excel.
                Disponible en el plan Premium: contacta a Starly para cambiarte.
              </p>
            </div>
          </div>
        }
      }

      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      }
    </div>
  `,
})
export class EmpresaPanel {
  private readonly api = inject(ApiService);
  private readonly usuario = inject(SesionService).usuario()!;
  protected readonly empresa = inject(EmpresaActual).empresa;
  protected readonly plan = inject(EmpresaActual).plan;
  protected readonly nombre = computed(() => this.empresa()?.nombre ?? this.usuario.nombre);
  protected readonly stats = signal<EstadisticasEmpresa | null>(null);
  protected readonly avanzadas = signal<EstadisticasAvanzadas | null>(null);
  protected readonly errorAvanzadas = signal<string | null>(null);
  private pidioAvanzadas = false;
  protected readonly error = signal<string | null>(null);

  protected readonly acciones: { titulo: string; subtitulo: string; icono: NombreIcono; color: string; ruta: string }[] = [
    { titulo: 'Registrar cliente', subtitulo: 'Nombre y correo', icono: 'agregar', color: 'var(--violeta)', ruta: '/empresa/clientes/nuevo' },
    { titulo: 'Nueva recompensa', subtitulo: 'Para canje', icono: 'estrella', color: 'var(--coral)', ruta: '/empresa/recompensas/nueva' },
  ];

  constructor() {
    inject(EmpresaActual).cargar();
    this.api.estadisticasEmpresa().subscribe({
      next: (stats) => this.stats.set(stats),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
    // El plan se conoce cuando llega la empresa; las estadísticas avanzadas solo existen en Premium
    effect(() => {
      if (!this.plan()?.esPremium || this.pidioAvanzadas) return;
      this.pidioAvanzadas = true;
      this.api.estadisticasAvanzadas().subscribe({
        next: (a) => this.avanzadas.set(a),
        error: (e) => this.errorAvanzadas.set(mensajeDeError(e)),
      });
    });
  }

  /** "2026-11" -> "nov" */
  protected nombreMes(mes: string) {
    const [a, m] = mes.split('-').map(Number);
    return new Date(a, m - 1, 1).toLocaleDateString('es-MX', { month: 'short' }).replace('.', '');
  }
}

// ---------------------------------------------------------------- Ventas (caja)

/**
 * Caja: el cajero escribe el código que el cliente muestra en «Mi código» (TL-0001) o su correo,
 * y se abre la ficha del cliente para registrar la compra o canjear.
 */
@Component({
  selector: 'st-empresa-ventas',
  imports: [Campo, Icono, Cargando, EstadoVacio, FilaMovimiento, RouterLink, PuntosPipe],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado">
        <h1 class="headline-medium">Ventas</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Da puntos por cada compra o canjea recompensas</p>
      </header>

      <form class="tarjeta r24 e4 p20 mx-20" style="margin-top:20px;width:auto" (submit)="$event.preventDefault(); buscar()">
        <p class="title-medium">¿Quién está pagando?</p>
        <p class="body-small secundario" style="margin-top:2px">
          Pide al cliente su código (lo ve en su app, en «Mi código») o su correo.
        </p>
        <div style="margin-top:14px">
          <st-campo [(valor)]="codigo" etiqueta="Código o correo del cliente" icono="cuenta" placeholder="TL-0001" autocompletar="off" />
        </div>
        @if (error(); as e) {
          <p class="error-texto" style="margin-top:8px">{{ e }}</p>
          @if (sugerirRegistro()) {
            <a class="boton texto" style="margin-top:4px" routerLink="/empresa/clientes/nuevo">
              <st-icono nombre="agregar" [tam]="18" /> Registrarlo como cliente nuevo
            </a>
          }
        }
        <button type="submit" class="boton mediano" style="margin-top:12px" [disabled]="!codigo().trim() || buscando()">
          @if (buscando()) {
            <span class="spinner chico"></span>
          } @else {
            <st-icono nombre="buscar" /> Buscar cliente
          }
        </button>
        <div class="fila" style="justify-content:center;margin-top:6px;flex-wrap:wrap">
          <span class="body-small secundario">¿Es su primera visita?</span>
          <a class="boton texto" routerLink="/empresa/clientes/nuevo">Registrar cliente</a>
        </div>
      </form>

      <h2 class="titulo-seccion">Compras de hoy</h2>
      @if (actividad(); as lista) {
        @if (comprasHoy().length) {
          <p class="body-medium secundario px-20" style="margin-bottom:8px">
            {{ comprasHoy().length }} {{ comprasHoy().length === 1 ? 'compra' : 'compras' }} ·
            {{ puntosHoy() | puntos }} puntos dados
          </p>
        }
        @for (m of comprasHoy(); track m.id) {
          <st-fila-movimiento [m]="m" />
        } @empty {
          <st-estado-vacio icono="carrito" titulo="Aún no hay compras hoy" mensaje="Busca al cliente con su código para registrar su primera compra." />
        }
      } @else {
        <st-cargando />
      }
    </div>
  `,
})
export class EmpresaVentas {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly codigo = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly sugerirRegistro = signal(false);
  protected readonly buscando = signal(false);
  protected readonly actividad = signal<Movimiento[] | null>(null);
  protected readonly comprasHoy = computed(() => {
    const hoy = new Date().toDateString();
    return (this.actividad() ?? []).filter((m) => m.puntos > 0 && new Date(m.fecha).toDateString() === hoy);
  });
  protected readonly puntosHoy = computed(() => this.comprasHoy().reduce((s, m) => s + m.puntos, 0));

  constructor() {
    this.api.actividadEmpresa().subscribe({ next: (a) => this.actividad.set(a), error: () => this.actividad.set([]) });
  }

  protected buscar() {
    const texto = this.codigo().trim();
    if (!texto) return;
    this.buscando.set(true);
    this.error.set(null);
    this.sugerirRegistro.set(false);
    this.api.clientesEmpresa().subscribe({
      next: (clientes) => {
        this.buscando.set(false);
        const buscado = normalizarCodigo(texto);
        const c = clientes.find((x) => x.codigo?.toUpperCase() === buscado || x.email.toLowerCase() === texto.toLowerCase());
        if (c) {
          this.codigo.set('');
          this.router.navigate(['/empresa/clientes', c.id]);
        } else {
          this.error.set(`No encontramos «${texto}» entre tus clientes.`);
          this.sugerirRegistro.set(texto.includes('@'));
        }
      },
      error: (e) => {
        this.buscando.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }
}

/** "tl-0001", "TL0001", "0001" o "1" -> "TL-0001" (formato de User::codigo en el backend). */
function normalizarCodigo(texto: string): string {
  const t = texto.toUpperCase().replace(/\s/g, '');
  const m = t.match(/^(?:([A-Z]{2})-?)?(\d{1,6})$/);
  return m ? `${m[1] ?? 'TL'}-${m[2].padStart(4, '0')}` : t;
}

// ---------------------------------------------------------------- Recompensas

@Component({
  selector: 'st-empresa-recompensas',
  imports: [Icono, IconoRecompensa, PuntosPipe, DineroPipe, Cargando, EstadoVacio, Switch, Dialogo, RouterLink],
  template: `
    <div class="pantalla con-barra con-fab">
      <header class="encabezado">
        <h1 class="headline-medium">Recompensas</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">
          Productos y descuentos que tus clientes pueden canjear con sus puntos
        </p>
        @if (limite(); as max) {
          <p class="label-large" style="margin-top:12px">
            {{ activas() }} de {{ max }} activas · Plan Básico
          </p>
        }
      </header>
      <div class="espacio-12"></div>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (recompensas(); as lista) {
        @for (r of lista; track r.id) {
          <div class="lista-item-6">
            <div class="tarjeta r20 e1 p16">
              <div class="fila gap-14">
                <st-icono-recompensa [tipo]="r.tipo" [pausada]="!r.activa" />
                <div class="crece">
                  <p class="title-medium">{{ r.nombre }}</p>
                  @if (r.descripcion) {
                    <p class="body-small secundario">{{ r.descripcion }}</p>
                  }
                </div>
                <st-switch [valor]="r.activa" etiqueta="Disponible para canje" (cambio)="cambiarActiva(r, $event)" />
              </div>
              <div class="fila gap-8" style="margin-top:10px">
                <span class="pildora chica label-large" style="background:var(--primary-container);color:var(--primary)">
                  {{ r.puntos | puntos }} pts
                </span>
                <span class="label-medium secundario crece">
                  {{ etiqueta(r.tipo) }} · se gana con {{ r.puntos * pesosPorPunto | dinero }}{{ r.activa ? '' : ' · Pausada' }}
                </span>
                <a class="boton-icono" [routerLink]="['/empresa/recompensas', r.id]" aria-label="Editar"><st-icono nombre="editar" /></a>
                <button type="button" class="boton-icono coral" aria-label="Eliminar" (click)="aEliminar.set(r)">
                  <st-icono nombre="borrar" />
                </button>
              </div>
            </div>
          </div>
        } @empty {
          <st-estado-vacio
            icono="carrito"
            titulo="Aún no tienes recompensas"
            mensaje="Agrega productos gratis o descuentos para que tus clientes los canjeen."
          />
        }
      } @else {
        <st-cargando />
      }
    </div>

    <a class="fab" routerLink="/empresa/recompensas/nueva"><st-icono nombre="agregar" /> Nueva</a>

    <st-dialogo [abierto]="aEliminar() !== null" titulo="¿Eliminar recompensa?" (cerrar)="aEliminar.set(null)">
      “{{ aEliminar()?.nombre }}” dejará de estar disponible para tus clientes.
      <ng-container acciones>
        <button type="button" class="boton texto" (click)="aEliminar.set(null)">Cancelar</button>
        <button type="button" class="boton coral r12" (click)="eliminar()">Eliminar</button>
      </ng-container>
    </st-dialogo>
  `,
})
export class EmpresaRecompensas {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly recompensas = signal<Recompensa[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly aEliminar = signal<Recompensa | null>(null);
  protected readonly etiqueta = etiquetaTipo;
  protected readonly pesosPorPunto = PESOS_POR_PUNTO;
  /** Recompensas activas que permite el plan; null = sin límite (o aún no se sabe el plan). */
  private readonly plan = inject(EmpresaActual).plan;
  protected readonly limite = computed(() => this.plan()?.limiteRecompensas ?? null);
  protected readonly activas = computed(() => this.recompensas()?.filter((r) => r.activa).length ?? 0);

  constructor() {
    inject(EmpresaActual).cargar();
    this.cargar();
  }

  private cargar() {
    this.api.recompensasEmpresa().subscribe({
      next: (r) => this.recompensas.set(r),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected cambiarActiva(r: Recompensa, activa: boolean) {
    const { nombre, descripcion, puntos, tipo } = r;
    this.api.actualizarRecompensa(r.id, { nombre, descripcion, puntos, tipo, activa }).subscribe({
      next: (act) => this.recompensas.update((l) => l?.map((x) => (x.id === act.id ? act : x)) ?? null),
      error: (e) => {
        this.toast.mostrar(mensajeDeError(e));
        this.cargar();
      },
    });
  }

  protected eliminar() {
    const r = this.aEliminar();
    if (!r) return;
    this.aEliminar.set(null);
    this.api.eliminarRecompensa(r.id).subscribe({
      next: () => {
        this.toast.mostrar('Recompensa eliminada');
        this.recompensas.update((l) => l?.filter((x) => x.id !== r.id) ?? null);
      },
      error: (e) => this.toast.mostrar(mensajeDeError(e)),
    });
  }
}

// ---------------------------------------------------------------- Formulario de recompensa

@Component({
  selector: 'st-empresa-recompensa-form',
  imports: [BotonVolver, Campo, Icono, Switch, Cargando, DineroPipe],
  template: `
    @if (listo()) {
      <div class="pantalla">
        <header class="encabezado">
          <st-boton-volver />
          <h1 class="headline-medium" style="margin-top:16px">{{ esNueva() ? 'Nueva recompensa' : 'Editar recompensa' }}</h1>
          <p class="body-medium blanco-suave" style="margin-top:4px">Define qué recibe el cliente y cuántos puntos cuesta</p>
        </header>

        <form class="pila" (submit)="$event.preventDefault(); guardar()">
          <st-campo [(valor)]="nombre" etiqueta="Nombre" placeholder="Ej. Café americano gratis" />
          <st-campo [(valor)]="descripcion" etiqueta="Descripción (opcional)" [multilinea]="true" />
          <st-campo [(valor)]="puntos" etiqueta="Puntos necesarios" icono="estrella" modo="numeric" [soloNumeros]="true" />
          <div class="tarjeta r16 p14">
            @if (gastoNecesario() > 0) {
              <p class="body-medium">
                El cliente tendrá que gastar <strong>{{ gastoNecesario() | dinero }}</strong> en tu negocio para canjearla.
              </p>
            }
            <p class="body-small secundario" [style.margin-top]="gastoNecesario() > 0 ? '6px' : '0'">
              Se da 1 punto por cada {{ pesosPorPunto | dinero }} gastados. Recomendación: pon tantos puntos como pesos vale la
              recompensa (un café de $50 = 50 puntos). Así regresas cerca del 10% de lo que vendes.
            </p>
          </div>

          <p class="title-small">Tipo de recompensa</p>
          <div class="chips">
            @for (t of tipos; track t.id) {
              <button type="button" class="chip" [class.activo]="tipo() === t.id" (click)="tipo.set(t.id)">
                @if (tipo() === t.id) {
                  <st-icono nombre="check" [tam]="18" />
                }
                {{ t.etiqueta }}
              </button>
            }
          </div>

          <div class="tarjeta r16 p16 fila gap-12">
            <div class="crece">
              <p class="title-small">Disponible para canje</p>
              <p class="body-small secundario">Si la pausas, tus clientes no la verán</p>
            </div>
            <st-switch [(valor)]="activa" etiqueta="Disponible para canje" />
          </div>

          @if (error(); as e) {
            <p class="error-texto">{{ e }}</p>
          }
          <button type="submit" class="boton grande" [disabled]="guardando()">
            {{ esNueva() ? 'Publicar recompensa' : 'Guardar cambios' }}
          </button>
        </form>
      </div>
    } @else {
      <st-cargando style="min-height:100dvh" />
    }
  `,
})
export class EmpresaRecompensaForm {
  /** :id de la ruta; ausente = nueva. */
  readonly id = input<string>();
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly esNueva = computed(() => !this.id());
  protected readonly listo = signal(false);
  protected readonly nombre = signal('');
  protected readonly descripcion = signal('');
  protected readonly puntos = signal('');
  protected readonly tipo = signal<TipoRecompensa>('PRODUCTO_GRATIS');
  protected readonly activa = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly tipos = TIPOS_RECOMPENSA;
  protected readonly pesosPorPunto = PESOS_POR_PUNTO;
  protected readonly gastoNecesario = computed(() => (Number(this.puntos()) || 0) * PESOS_POR_PUNTO);

  ngOnInit() {
    if (this.esNueva()) {
      this.listo.set(true);
      return;
    }
    const id = Number(this.id());
    this.api.recompensasEmpresa().subscribe({
      next: (lista) => {
        const r = lista.find((x) => x.id === id);
        if (!r) {
          this.toast.mostrar('Recompensa no encontrada');
          this.router.navigateByUrl('/empresa/recompensas');
          return;
        }
        this.nombre.set(r.nombre);
        this.descripcion.set(r.descripcion);
        this.puntos.set(String(r.puntos));
        this.tipo.set(r.tipo);
        this.activa.set(r.activa);
        this.listo.set(true);
      },
      error: (e) => {
        this.toast.mostrar(mensajeDeError(e));
        this.router.navigateByUrl('/empresa/recompensas');
      },
    });
  }

  protected guardar() {
    const p = Number(this.puntos());
    if (!this.nombre().trim()) return this.error.set('Escribe un nombre para la recompensa');
    if (!Number.isInteger(p) || p <= 0) return this.error.set('Los puntos deben ser mayores a 0');

    const datos = {
      nombre: this.nombre().trim(),
      descripcion: this.descripcion().trim(),
      puntos: p,
      tipo: this.tipo(),
      activa: this.activa(),
    };
    this.guardando.set(true);
    this.error.set(null);
    const peticion = this.esNueva()
      ? this.api.crearRecompensa(datos)
      : this.api.actualizarRecompensa(Number(this.id()), datos);
    peticion.subscribe({
      next: () => {
        this.toast.mostrar(this.esNueva() ? 'Recompensa publicada' : 'Cambios guardados');
        this.router.navigateByUrl('/empresa/recompensas', { replaceUrl: true });
      },
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Lista de clientes

@Component({
  selector: 'st-empresa-clientes',
  imports: [Avatar, Campo, Icono, PuntosPipe, Cargando, EstadoVacio, RouterLink],
  template: `
    <div class="pantalla con-barra con-fab">
      <header class="encabezado">
        <div class="fila gap-12">
          <h1 class="headline-medium crece">Clientes</h1>
          @if (plan()?.esPremium && clientes()?.length) {
            <button
              type="button"
              class="boton-icono sobre-gradiente"
              aria-label="Exportar a Excel"
              title="Exportar a Excel"
              [disabled]="exportando()"
              (click)="exportar()"
            >
              <st-icono nombre="descargar" />
            </button>
          }
        </div>
        <p class="body-medium blanco-suave" style="margin-top:4px">
          {{ clientes() ? clientes()!.length + ' registrados en tu negocio' : 'Tu registro de clientes' }}
        </p>
      </header>
      <div style="padding:16px 20px 8px">
        <st-campo [(valor)]="busqueda" etiqueta="Buscar por nombre, correo o código" icono="buscar" />
      </div>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (filtrados(); as lista) {
        @if (clientes()!.length === 0) {
          <st-estado-vacio
            icono="persona"
            titulo="Aún no tienes clientes"
            mensaje="Registra a tus comensales con su nombre y correo para empezar a registrar sus compras."
          />
        } @else {
          @for (c of lista; track c.id) {
            <div class="lista-item">
              <a class="tarjeta p14 fila gap-12" [routerLink]="['/empresa/clientes', c.id]">
                <st-avatar [texto]="c.nombre" [tam]="44" fondo="var(--primary-container)" color="var(--primary)" />
                <div class="crece">
                  <p class="title-small elipsis">{{ c.nombre }}</p>
                  <p class="body-small secundario elipsis">{{ c.email }} · {{ c.codigo }}</p>
                  @if (!c.activo) {
                    <span
                      class="pildora mini"
                      style="margin-top:4px;background:color-mix(in srgb, var(--ambar) 25%, transparent);color:var(--on-surface)"
                      >Pendiente de activar</span
                    >
                  }
                </div>
                <div class="col" style="align-items:flex-end">
                  <span class="title-small primario">{{ c.puntos | puntos }} pts</span>
                  @if (c.vencimiento && c.vencimiento.dias <= 15) {
                    <span class="label-small coral">Vencen en {{ c.vencimiento.dias }} d</span>
                  }
                </div>
              </a>
            </div>
          } @empty {
            <st-estado-vacio icono="buscar" titulo="Sin resultados" [mensaje]="'No hay clientes que coincidan con «' + busqueda() + '».'" />
          }
        }
      } @else {
        <st-cargando />
      }
    </div>
    <a class="fab" routerLink="/empresa/clientes/nuevo"><st-icono nombre="agregar" /> Registrar</a>
  `,
})
export class EmpresaClientes {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly plan = inject(EmpresaActual).plan;
  protected readonly exportando = signal(false);
  protected readonly clientes = signal<ClienteEmpresa[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busqueda = signal('');
  protected readonly filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.clientes()?.filter((c) => !q || [c.nombre, c.email, c.codigo].some((v) => v?.toLowerCase().includes(q))) ?? null;
  });

  constructor() {
    inject(EmpresaActual).cargar();
    this.api.clientesEmpresa().subscribe({
      next: (c) => this.clientes.set(c),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  /** Plan Premium: descarga el CSV de clientes (lo abre Excel). */
  protected exportar() {
    this.exportando.set(true);
    this.api.exportarClientes().subscribe({
      next: (archivo) => {
        const url = URL.createObjectURL(archivo);
        const a = document.createElement('a');
        a.href = url;
        a.download = `clientes-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.exportando.set(false);
      },
      error: () => {
        this.toast.mostrar('No se pudo exportar la lista de clientes');
        this.exportando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Registrar cliente

@Component({
  selector: 'st-empresa-cliente-nuevo',
  imports: [BotonVolver, Campo, Icono, TarjetaInfo],
  template: `
    <div class="pantalla">
      <header class="encabezado">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">Registrar cliente</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Solo necesitamos dos datos del comensal</p>
      </header>
      <form class="pila" (submit)="$event.preventDefault(); registrar()">
        <st-campo [(valor)]="nombre" etiqueta="Nombre completo" icono="persona" placeholder="Ej. María López García" />
        <st-campo [(valor)]="email" etiqueta="Correo electrónico" icono="correo" tipo="email" modo="email" placeholder="cliente@correo.com" />
        @if (error(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
        <button type="submit" class="boton grande" [disabled]="guardando()"><st-icono nombre="check" /> Registrar cliente</button>
        <st-tarjeta-info>
          Con este correo el cliente activará su cuenta en la app Starly y verá sus puntos. Los puntos vencen {{ meses }} meses
          después de ganarlos.
        </st-tarjeta-info>
      </form>
    </div>
  `,
})
export class EmpresaClienteNuevo {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly nombre = signal('');
  protected readonly email = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly meses = MESES_VIGENCIA_PUNTOS;

  protected registrar() {
    if (this.nombre().trim().length < 3) return this.error.set('Escribe el nombre completo');
    if (!esCorreoValido(this.email())) return this.error.set('Escribe un correo válido');
    this.guardando.set(true);
    this.error.set(null);
    this.api.registrarCliente(this.nombre().trim(), this.email().trim()).subscribe({
      next: (r) => {
        this.toast.mostrar(
          r.esNuevo
            ? `${r.nombre} quedó registrado. Ya puede activar su cuenta con su correo.`
            : r.yaRegistrado
              ? `${r.nombre} ya era tu cliente. Abrimos su ficha.`
              : `${r.nombre} ya tenía cuenta Starly; lo agregamos a tus clientes.`,
        );
        // Tras registrarlo, abre su ficha para registrar su compra de inmediato
        this.router.navigate(['/empresa/clientes', r.clienteId], { replaceUrl: true });
      },
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Ficha del cliente

@Component({
  selector: 'st-empresa-cliente-detalle',
  imports: [
    BotonVolver, Avatar, Campo, Icono, IconoRecompensa, Dialogo, PuntosPipe, DineroPipe, FechaPipe, FechaHoraPipe,
    TarjetaInfo, EstadoVacio, Cargando,
  ],
  template: `
    @if (cliente(); as c) {
      <div class="pantalla">
        <header class="encabezado">
          <st-boton-volver />
          <div class="fila gap-14" style="margin-top:12px">
            <st-avatar [texto]="c.nombre" [tam]="60" />
            <div class="crece">
              <p class="title-large">{{ c.nombre }}</p>
              <p class="body-small blanco-suave">{{ c.email }}</p>
              <p class="label-medium blanco-suave">{{ c.codigo }}</p>
            </div>
          </div>
          <div class="fila gap-10" style="margin-top:20px">
            <div class="caja-dato" style="padding:12px 14px">
              <p class="valor compacto">{{ c.puntos | puntos }}</p>
              <p class="etiqueta">Puntos vigentes</p>
            </div>
            <div class="caja-dato" style="padding:12px 14px">
              <p class="valor compacto elipsis">
                @if (c.vencimiento; as v) {
                  {{ v.puntos | puntos }} · {{ v.fecha | fecha }}
                } @else {
                  —
                }
              </p>
              <p class="etiqueta">Próximos a vencer</p>
            </div>
          </div>
        </header>

        @if (!c.activo) {
          <div class="px-20" style="margin-top:16px">
            <st-tarjeta-info>
              Este cliente aún no activa su cuenta. Puede hacerlo desde la app con «Activa tu cuenta» usando {{ c.email }}. Sus puntos
              se guardan mientras tanto.
            </st-tarjeta-info>
          </div>
        }

        <!-- Lo más frecuente en caja va primero: dar los puntos de la compra -->
        <h2 class="titulo-seccion">Registrar compra</h2>
        <form class="col gap-12 px-20" (submit)="$event.preventDefault(); revisarCompra()">
          <st-campo [(valor)]="monto" etiqueta="Total de la compra ($)" icono="carrito" modo="decimal" [soloMonto]="true" placeholder="0.00" />
          <st-campo [(valor)]="ticket" etiqueta="Folio del ticket de tu caja" icono="recibo" placeholder="Ej. A-1023" autocompletar="off" />
          <p class="body-small secundario" style="margin-top:-6px">
            Así la misma compra no se registra dos veces. Si tu caja no da folio, déjalo vacío.
          </p>
          <st-campo [(valor)]="concepto" etiqueta="Concepto (opcional)" icono="editar" />
          <div class="tarjeta r16 p14 fila gap-12">
            <st-icono nombre="estrella" />
            <p class="body-medium crece">
              @if (puntosCalculados() > 0) {
                El cliente ganará <strong>{{ puntosCalculados() | puntos }} puntos</strong>
              } @else if (monto() && !errorMonto()) {
                El mínimo es {{ pesosPorPunto | dinero }} para ganar 1 punto
              } @else {
                Escribe el total del ticket para calcular los puntos
              }
            </p>
          </div>
          @if (errorMonto(); as e) {
            <p class="error-texto">{{ e }}</p>
          }
          @if (errorCompra(); as e) {
            <p class="error-texto" role="alert">{{ e }}</p>
          }
          <button type="submit" class="boton mediano" [disabled]="puntosCalculados() <= 0 || !!errorMonto() || guardando()">
            @if (guardando()) {
              <span class="spinner chico"></span>
            } @else {
              <st-icono nombre="check" /> Registrar compra
            }
          </button>
          <p class="body-small secundario centrado">
            {{ reglaPuntos }} Los puntos vencen en {{ meses }} meses.
          </p>
        </form>

        <h2 class="titulo-seccion">Puede canjear</h2>
        @for (r of alcanzables(); track r.id) {
          <div class="lista-item-6">
            <div class="tarjeta r20 e1 p16 fila gap-14">
              <st-icono-recompensa [tipo]="r.tipo" />
              <div class="crece">
                <p class="title-small">{{ r.nombre }}</p>
                <p class="body-small secundario">{{ etiqueta(r.tipo) }} · {{ r.puntos | puntos }} pts</p>
              </div>
              <button type="button" class="boton r12 compacto" (click)="abrirCanje(r)">Canjear</button>
            </div>
          </div>
        } @empty {
          <p class="body-medium secundario px-20">Todavía no le alcanza para ninguna recompensa.</p>
        }

        @if (faltantes().length) {
          <h2 class="titulo-seccion">Le falta poco</h2>
          @for (r of faltantes(); track r.id) {
            <div class="lista-item-6">
              <div class="tarjeta r16 p14 fila gap-14">
                <st-icono-recompensa [tipo]="r.tipo" [pausada]="true" />
                <div class="crece">
                  <p class="title-small">{{ r.nombre }}</p>
                  <p class="body-small secundario">
                    {{ etiqueta(r.tipo) }} · le faltan {{ r.puntos - c.puntos | puntos }} pts (gastar
                    {{ (r.puntos - c.puntos) * pesosPorPunto | dinero }} más)
                  </p>
                </div>
              </div>
            </div>
          }
        }

        <!-- Comprobante del canje: el cajero anota el folio en su caja (cortesía / descuento) -->
        <st-dialogo [abierto]="comprobante() !== null" titulo="Canje confirmado" [centrado]="true" (cerrar)="comprobante.set(null)">
          @if (comprobante(); as cp) {
            <div icono style="display:flex;justify-content:center;margin-bottom:12px">
              <span style="width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb, var(--verde) 18%, transparent);color:var(--verde)">
                <st-icono nombre="check" [tam]="30" />
              </span>
            </div>
          }
          @if (comprobante(); as cp) {
            <p class="body-small secundario centrado">Folio del canje</p>
            <p class="headline-small centrado" style="letter-spacing:2px">{{ cp.folio }}</p>
            <div class="tarjeta r16 p14" style="margin-top:12px">
              <p class="body-medium"><strong>{{ cp.recompensa }}</strong></p>
              <p class="body-small secundario">{{ cp.cliente }} · -{{ cp.puntos | puntos }} puntos</p>
              <p class="body-small secundario">{{ cp.fecha | fechaHora }}</p>
            </div>
            <p class="body-small secundario" style="margin-top:10px">
              Anota este folio en tu caja al registrar la cortesía o el descuento. El cliente también lo ve en su historial.
            </p>
          }
          <ng-container acciones>
            <button type="button" class="boton r12" (click)="comprobante.set(null)">Listo</button>
          </ng-container>
        </st-dialogo>

        <!-- Confirmación: un error de dedo (3500 en vez de 350) no se puede deshacer -->
        <st-dialogo [abierto]="confirmandoCompra()" titulo="¿Registrar esta compra?" (cerrar)="confirmandoCompra.set(false)">
          <p>
            Compra de <strong>{{ montoNumero() | dinero }}</strong> para {{ c.nombre }}.
            Ganará <strong>{{ puntosCalculados() | puntos }} puntos</strong>.
          </p>
          <p class="body-small secundario" style="margin-top:6px">
            {{ ticket().trim() ? 'Ticket ' + ticket().trim().toUpperCase() : 'Sin folio de ticket' }}
          </p>
          @if (concepto().trim(); as txt) {
            <p class="body-small secundario" style="margin-top:6px">{{ txt }}</p>
          }
          <ng-container acciones>
            <button type="button" class="boton texto" (click)="confirmandoCompra.set(false)">Corregir</button>
            <button type="button" class="boton r12" (click)="registrar()">Sí, registrar</button>
          </ng-container>
        </st-dialogo>

        <st-dialogo [abierto]="aCanjear() !== null" titulo="Canjear recompensa" (cerrar)="cerrarCanje()">
          @if (aCanjear(); as r) {
            <p><strong>{{ r.nombre }}</strong> · {{ r.puntos | puntos }} pts de {{ c.nombre }}</p>
            @if (viaCodigo(); as via) {
              <p style="margin-top:8px">
                @if (via === 'APP') {
                  El código de 6 dígitos ya aparece en la app de {{ c.nombre }}, dentro de tu negocio. Pídele que te lo dicte.
                } @else {
                  Enviamos un código de 6 dígitos a <strong>{{ enviadoA() }}</strong>. Pídele al cliente que te lo dicte.
                }
              </p>
              <div style="margin-top:12px">
                <st-campo [(valor)]="codigoCanje" etiqueta="Código" icono="candado" modo="numeric" [soloNumeros]="true" />
              </div>
              <div class="fila gap-8" style="margin-top:4px;flex-wrap:wrap">
                <button type="button" class="boton texto" [disabled]="procesandoCanje()" (click)="pedirCodigo(via)">
                  Generar otro código
                </button>
                @if (via === 'APP') {
                  <button type="button" class="boton texto" [disabled]="procesandoCanje()" (click)="pedirCodigo('CORREO')">
                    Mejor enviarlo al correo
                  </button>
                } @else if (c.activo) {
                  <button type="button" class="boton texto" [disabled]="procesandoCanje()" (click)="pedirCodigo('APP')">
                    Mejor mostrarlo en su app
                  </button>
                }
              </div>
            } @else {
              <p style="margin-top:8px">
                Para proteger sus puntos, el cliente tiene que darte un código de 6 dígitos. Sin ese código no se descuentan.
              </p>
              <div class="col gap-8" style="margin-top:14px">
                @if (c.activo) {
                  <button type="button" class="boton r12" [disabled]="procesandoCanje()" (click)="pedirCodigo('APP')">
                    Mostrar en la app del cliente
                  </button>
                }
                <button
                  type="button"
                  class="boton r12"
                  [class.contorno]="c.activo"
                  [disabled]="procesandoCanje()"
                  (click)="pedirCodigo('CORREO')"
                >
                  Enviar a su correo ({{ c.email }})
                </button>
              </div>
              @if (!c.activo) {
                <p class="body-small secundario" style="margin-top:8px">Este cliente aún no usa la app; el código va a su correo.</p>
              }
            }
            @if (errorCanje(); as e) {
              <p class="error-texto" style="margin-top:8px">{{ e }}</p>
            }
          }
          <ng-container acciones>
            <button type="button" class="boton texto" (click)="cerrarCanje()">Cancelar</button>
            @if (viaCodigo()) {
              <button type="button" class="boton r12" [disabled]="codigoCanje().length !== 6 || procesandoCanje()" (click)="confirmarCanje()">
                Confirmar canje
              </button>
            }
          </ng-container>
        </st-dialogo>
      </div>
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
export class EmpresaClienteDetalle {
  readonly id = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly cliente = signal<ClienteEmpresa | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly recompensas = signal<Recompensa[]>([]);
  /** Recompensas activas que ya puede canjear y las que le faltan, para atenderlo en caja. */
  protected readonly alcanzables = computed(() =>
    this.recompensas().filter((r) => r.activa && r.puntos <= (this.cliente()?.puntos ?? 0)),
  );
  protected readonly faltantes = computed(() =>
    this.recompensas().filter((r) => r.activa && r.puntos > (this.cliente()?.puntos ?? 0)),
  );
  protected readonly etiqueta = etiquetaTipo;
  protected readonly pesosPorPunto = PESOS_POR_PUNTO;
  protected readonly aCanjear = signal<Recompensa | null>(null);
  /** null = todavía no se pide el código; si no, por dónde lo recibió el cliente. */
  protected readonly viaCodigo = signal<ViaCodigo | null>(null);
  protected readonly enviadoA = signal<string | null>(null);
  protected readonly codigoCanje = signal('');
  protected readonly errorCanje = signal<string | null>(null);
  protected readonly procesandoCanje = signal(false);
  protected readonly monto = signal('');
  protected readonly concepto = signal('');
  protected readonly guardando = signal(false);
  protected readonly confirmandoCompra = signal(false);
  /** Folio del ticket de la caja del restaurante (opcional). */
  protected readonly ticket = signal('');
  protected readonly errorCompra = signal<string | null>(null);
  /** Comprobante del último canje confirmado (se muestra para anotarlo en la caja). */
  protected readonly comprobante = signal<{ folio: string; recompensa: string; puntos: number; cliente: string; fecha: string } | null>(null);
  protected readonly montoNumero = computed(() => Number(this.monto()) || 0);  /** Vista previa; el backend vuelve a calcular los puntos con la misma regla. */
  protected readonly puntosCalculados = computed(() => puntosPorCompra(Number(this.monto())));
  protected readonly errorMonto = computed(() =>
    Number(this.monto()) > MONTO_MAXIMO_COMPRA ? `El monto no puede ser mayor a ${formatearDinero(MONTO_MAXIMO_COMPRA)}` : null,
  );
  protected readonly reglaPuntos =
    `Se da 1 punto por cada ${formatearDinero(PESOS_POR_PUNTO)} gastados.`;
  protected readonly meses = MESES_VIGENCIA_PUNTOS;

  ngOnInit() {
    this.cargar();
  }

  private cargar() {
    const id = Number(this.id());
    forkJoin({
      cliente: this.api.clienteEmpresa(id),
      recompensas: this.api.recompensasEmpresa(),
    }).subscribe({
      next: ({ cliente, recompensas }) => {
        this.cliente.set(cliente);
        this.recompensas.set([...recompensas].sort((a, b) => a.puntos - b.puntos));
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected abrirCanje(r: Recompensa) {
    this.aCanjear.set(r);
    this.viaCodigo.set(null);
    this.enviadoA.set(null);
    this.codigoCanje.set('');
    this.errorCanje.set(null);
  }

  /** Cancelar (o tocar fuera del diálogo): si ya se había pedido un código, se anula en ese momento. */
  protected cerrarCanje() {
    if (this.anularCodigoPendiente()) this.toast.mostrar('Canje cancelado · el código quedó anulado');
    this.aCanjear.set(null);
  }

  /** Si el cajero sale de la ficha con el diálogo abierto, el código tampoco debe quedar vivo. */
  ngOnDestroy() {
    this.anularCodigoPendiente();
  }

  /** Devuelve true si había un código pedido y se mandó a anular. */
  private anularCodigoPendiente(): boolean {
    if (!this.aCanjear() || !this.viaCodigo()) return false;
    this.viaCodigo.set(null);
    this.api.cancelarCodigoCanje(Number(this.id())).subscribe({ error: () => undefined });
    return true;
  }

  protected pedirCodigo(via: ViaCodigo) {
    const r = this.aCanjear();
    if (!r) return;
    this.procesandoCanje.set(true);
    this.errorCanje.set(null);
    this.api.solicitarCodigoCanje(Number(this.id()), r.id, via).subscribe({
      next: (res) => {
        this.viaCodigo.set(res.via);
        this.enviadoA.set(res.enviadoA);
        this.codigoCanje.set('');
        this.procesandoCanje.set(false);
      },
      error: (e) => {
        this.errorCanje.set(mensajeDeError(e));
        this.procesandoCanje.set(false);
      },
    });
  }

  protected confirmarCanje() {
    const r = this.aCanjear();
    if (!r) return;
    this.procesandoCanje.set(true);
    this.errorCanje.set(null);
    this.api.confirmarCanje(Number(this.id()), r.id, this.codigoCanje()).subscribe({
      next: (res) => {
        this.procesandoCanje.set(false);
        this.aCanjear.set(null);
        this.comprobante.set({
          folio: res.folio,
          recompensa: r.nombre,
          puntos: r.puntos,
          cliente: this.cliente()?.nombre ?? '',
          fecha: res.fecha,
        });
        this.cargar();
      },
      error: (e) => {
        this.errorCanje.set(mensajeDeError(e));
        this.codigoCanje.set('');
        this.procesandoCanje.set(false);
      },
    });
  }

  /** Paso 1: muestra el resumen para que la caja confirme el monto antes de dar los puntos. */
  protected revisarCompra() {
    if (this.puntosCalculados() <= 0 || this.errorMonto()) return;
    this.confirmandoCompra.set(true);
  }

  protected registrar() {
    const monto = Number(this.monto());
    this.confirmandoCompra.set(false);
    if (this.puntosCalculados() <= 0 || this.errorMonto()) return;
    this.errorCompra.set(null);
    this.guardando.set(true);
    this.api.registrarCompra(Number(this.id()), monto, this.concepto().trim(), this.ticket().trim()).subscribe({
      next: ({ puntos }) => {
        this.toast.mostrar(`Compra de ${formatearDinero(monto)} registrada · +${puntos} puntos`);
        this.monto.set('');
        this.concepto.set('');
        this.ticket.set('');
        this.guardando.set(false);
        this.cargar();
      },
      error: (e) => {
        // Junto al formulario (no en un aviso que se va): p. ej. "El ticket A-1023 ya se registró el..."
        this.errorCompra.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Perfil

@Component({
  selector: 'st-empresa-perfil',
  imports: [Perfil],
  template: `<st-perfil [nombre]="empresa()?.nombre ?? u.nombre" [email]="u.email" [etiqueta]="etiqueta()" [datos]="datos()" />`,
})
export class EmpresaPerfil {
  protected readonly u = inject(SesionService).usuario()!;
  protected readonly empresa = inject(EmpresaActual).empresa;
  protected readonly etiqueta = computed(() => `Empresa · Plan ${this.empresa()?.plan ?? ''}`);
  protected readonly datos = computed<[string, string][]>(() => [
    ['Correo', this.u.email],
    ['Tipo de cuenta', 'Empresa'],
    ['Categoría', this.empresa()?.categoria ?? '—'],
    ['Suscripción', `Plan ${this.empresa()?.plan ?? '—'}`],
  ]);

  constructor() {
    inject(EmpresaActual).cargar();
  }
}
