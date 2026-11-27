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
import { Perfil } from './comun';

export const PESTANAS_EMPRESA: ItemNavegacion[] = [
  { ruta: '/empresa', etiqueta: 'Panel', icono: 'home' },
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
  imports: [Avatar, Icono, PuntosPipe, Cargando, EstadoVacio, FilaMovimiento, RouterLink],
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
        </div>
        <div class="espacio-24"></div>
        <div class="fila gap-10">
          <div class="caja-dato"><p class="valor">{{ stats()?.clientes | puntos }}</p><p class="etiqueta">Clientes</p></div>
          <div class="caja-dato"><p class="valor">{{ stats()?.puntosOtorgados | puntos }}</p><p class="etiqueta">Puntos dados</p></div>
          <div class="caja-dato"><p class="valor">{{ stats()?.canjes | puntos }}</p><p class="etiqueta">Canjes</p></div>
        </div>
        <div class="espacio-4"></div>
      </header>

      <div class="rejilla-2 px-20" style="margin-top:20px">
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

      <h2 class="titulo-seccion">Actividad reciente</h2>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (actividad(); as lista) {
        @for (m of lista; track m.id) {
          <st-fila-movimiento [m]="m" />
        } @empty {
          <st-estado-vacio
            icono="calendario"
            titulo="Sin actividad aún"
            mensaje="Cuando registres compras o tus clientes canjeen, aparecerá aquí."
          />
        }
      } @else {
        <st-cargando />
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
  protected readonly actividad = signal<Movimiento[] | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly acciones: { titulo: string; subtitulo: string; icono: NombreIcono; color: string; ruta: string }[] = [
    { titulo: 'Registrar cliente', subtitulo: 'Nombre y correo', icono: 'agregar', color: 'var(--violeta)', ruta: '/empresa/clientes/nuevo' },
    { titulo: 'Nueva recompensa', subtitulo: 'Para canje', icono: 'estrella', color: 'var(--coral)', ruta: '/empresa/recompensas/nueva' },
  ];

  constructor() {
    inject(EmpresaActual).cargar();
    forkJoin({ stats: this.api.estadisticasEmpresa(), actividad: this.api.actividadEmpresa() }).subscribe({
      next: ({ stats, actividad }) => {
        this.stats.set(stats);
        this.actividad.set(actividad);
      },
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
    BotonVolver, Avatar, Campo, Icono, IconoRecompensa, Dialogo, PuntosPipe, DineroPipe, FechaPipe, TarjetaInfo,
    EstadoVacio, FilaMovimiento, Cargando,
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

        <h2 class="titulo-seccion">Registrar compra</h2>
        <form class="col gap-12 px-20" (submit)="$event.preventDefault(); registrar()">
          <st-campo [(valor)]="monto" etiqueta="Total de la compra ($)" icono="carrito" modo="decimal" [soloMonto]="true" placeholder="0.00" />
          <st-campo [(valor)]="concepto" etiqueta="Concepto (opcional)" icono="editar" />
          <div class="tarjeta r16 p14 fila gap-12">
            <st-icono nombre="estrella" />
            <p class="body-medium crece">
              @if (puntosCalculados() > 0) {
                El cliente ganará <strong>{{ puntosCalculados() | puntos }} puntos</strong>
              } @else {
                Escribe el total del ticket para calcular los puntos
              }
            </p>
          </div>
          @if (errorMonto(); as e) {
            <p class="error-texto">{{ e }}</p>
          }
          <button type="submit" class="boton mediano" [disabled]="puntosCalculados() <= 0 || !!errorMonto() || guardando()">
            <st-icono nombre="check" /> Registrar compra
          </button>
          <p class="body-small secundario centrado">
            {{ reglaPuntos }} Los puntos vencen en {{ meses }} meses.
          </p>
        </form>

        <st-dialogo [abierto]="aCanjear() !== null" titulo="Canjear recompensa" (cerrar)="cerrarCanje()">
          @if (aCanjear(); as r) {
            <p><strong>{{ r.nombre }}</strong> · {{ r.puntos | puntos }} pts de {{ c.nombre }}</p>
            @if (enviadoA(); as correo) {
              <p style="margin-top:8px">
                Enviamos un código de 6 dígitos a <strong>{{ correo }}</strong>. Pídele al cliente que te lo dicte.
              </p>
              <div style="margin-top:12px">
                <st-campo [(valor)]="codigoCanje" etiqueta="Código" icono="candado" modo="numeric" [soloNumeros]="true" />
              </div>
              <button type="button" class="boton texto" style="margin-top:4px" [disabled]="procesandoCanje()" (click)="pedirCodigo()">
                Reenviar código
              </button>
            } @else {
              <p style="margin-top:8px">
                Para proteger sus puntos, enviaremos un código a su correo ({{ c.email }}). Sin ese código no se descuentan.
              </p>
            }
            @if (errorCanje(); as e) {
              <p class="error-texto" style="margin-top:8px">{{ e }}</p>
            }
          }
          <ng-container acciones>
            <button type="button" class="boton texto" (click)="cerrarCanje()">Cancelar</button>
            @if (enviadoA()) {
              <button type="button" class="boton r12" [disabled]="codigoCanje().length !== 6 || procesandoCanje()" (click)="confirmarCanje()">
                Confirmar canje
              </button>
            } @else {
              <button type="button" class="boton r12" [disabled]="procesandoCanje()" (click)="pedirCodigo()">Enviar código</button>
            }
          </ng-container>
        </st-dialogo>

        <h2 class="titulo-seccion">Movimientos</h2>
        @for (m of movimientos(); track m.id) {
          <st-fila-movimiento [m]="m" />
        } @empty {
          <st-estado-vacio icono="calendario" titulo="Sin movimientos" mensaje="Aquí aparecerán sus puntos y canjes." />
        }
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
  protected readonly movimientos = signal<Movimiento[]>([]);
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
  protected readonly enviadoA = signal<string | null>(null);
  protected readonly codigoCanje = signal('');
  protected readonly errorCanje = signal<string | null>(null);
  protected readonly procesandoCanje = signal(false);
  protected readonly monto = signal('');
  protected readonly concepto = signal('');
  protected readonly guardando = signal(false);
  /** Vista previa; el backend vuelve a calcular los puntos con la misma regla. */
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
      movimientos: this.api.movimientosCliente(id),
      recompensas: this.api.recompensasEmpresa(),
    }).subscribe({
      next: ({ cliente, movimientos, recompensas }) => {
        this.cliente.set(cliente);
        this.movimientos.set(movimientos);
        this.recompensas.set([...recompensas].sort((a, b) => a.puntos - b.puntos));
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected abrirCanje(r: Recompensa) {
    this.aCanjear.set(r);
    this.enviadoA.set(null);
    this.codigoCanje.set('');
    this.errorCanje.set(null);
  }

  protected cerrarCanje() {
    this.aCanjear.set(null);
  }

  protected pedirCodigo() {
    const r = this.aCanjear();
    if (!r) return;
    this.procesandoCanje.set(true);
    this.errorCanje.set(null);
    this.api.solicitarCodigoCanje(Number(this.id()), r.id).subscribe({
      next: ({ enviadoA }) => {
        this.enviadoA.set(enviadoA);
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
      next: () => {
        this.toast.mostrar(`${r.nombre} canjeada · -${r.puntos} puntos`);
        this.procesandoCanje.set(false);
        this.aCanjear.set(null);
        this.cargar();
      },
      error: (e) => {
        this.errorCanje.set(mensajeDeError(e));
        this.codigoCanje.set('');
        this.procesandoCanje.set(false);
      },
    });
  }

  protected registrar() {
    const monto = Number(this.monto());
    if (this.puntosCalculados() <= 0 || this.errorMonto()) return;
    this.guardando.set(true);
    this.api.registrarCompra(Number(this.id()), monto, this.concepto().trim()).subscribe({
      next: ({ puntos }) => {
        this.toast.mostrar(`Compra de ${formatearDinero(monto)} registrada · +${puntos} puntos`);
        this.monto.set('');
        this.concepto.set('');
        this.guardando.set(false);
        this.cargar();
      },
      error: (e) => {
        this.toast.mostrar(mensajeDeError(e));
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
