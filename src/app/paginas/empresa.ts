/** Camino de la EMPRESA (EmpresaApp.kt, EmpresaPantallas.kt, EmpresaClientes.kt). */
import { Component, Injectable, Signal, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { mensajeDeError } from '../core/auth';
import { formatearDinero, formatearTelefono, sinAcentos } from '../core/formato';
import {
  ClienteEmpresa,
  CorteDia,
  ListaUsuariosEmpresa,
  Permiso,
  RegistroBitacora,
  UsuarioEmpresa,
  Empresa,
  EstadisticasAvanzadas,
  EstadisticasEmpresa,
  MESES_VIGENCIA_PUNTOS,
  MONTO_MAXIMO_COMPRA,
  PLANES,
  REGLA_PREDETERMINADA,
  ReglaPuntos,
  gastoParaPuntos,
  descuentoConPuntos,
  Movimiento,
  Recompensa,
  ResumenCanje,
  TIPOS_RECOMPENSA,
  TipoRecompensa,
  ViaCodigo,
  etiquetaTipo,
  planDesde,
  puntosPorCompra,
} from '../core/modelos';
import { SesionService } from '../core/sesion.service';
import { ToastService } from '../core/toast.service';
import { TicketService } from '../core/ticket.service';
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

/** El cajero atiende la caja; Panel y Recompensas solo si el dueño le dio esos permisos. */
export const PESTANAS_CAJERO: ItemNavegacion[] = [
  { ruta: '/empresa', etiqueta: 'Panel', icono: 'home', permiso: 'ESTADISTICAS' },
  { ruta: '/empresa/ventas', etiqueta: 'Ventas', icono: 'recibo' },
  { ruta: '/empresa/recompensas', etiqueta: 'Premios', icono: 'carrito', permiso: 'RECOMPENSAS' },
  { ruta: '/empresa/clientes', etiqueta: 'Clientes', icono: 'cara' },
  { ruta: '/empresa/corte', etiqueta: 'Corte', icono: 'lista' },
  { ruta: '/empresa/perfil', etiqueta: 'Perfil', icono: 'persona' },
];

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
  /** Regla de puntos del negocio (la predeterminada mientras no se carga). */
  readonly regla = computed(() => this.empresa()?.reglaPuntos ?? REGLA_PREDETERMINADA);

  cargar() {
    const id = this.sesion.usuario()?.empresaId;
    if (id == null || this.empresa()?.id === id) return;
    this.api.empresa(id).subscribe({ next: (e) => this.empresa.set(e), error: () => undefined });
  }
}

/** Cómo se ve cada permiso en la app (mismos ids que User::PERMISOS en Laravel). */
const TEXTO_PERMISOS: Record<Permiso, { texto: string; ruta: string | null }> = {
  VENTAS: { texto: 'Registrar ventas', ruta: '/empresa/ventas' },
  CANJES: { texto: 'Canjear puntos con el código del cliente', ruta: '/empresa/ventas' },
  CLIENTES_REGISTRAR: { texto: 'Registrar clientes nuevos', ruta: '/empresa/clientes/nuevo' },
  CORTE_TODOS: { texto: 'Ver el corte de todos', ruta: '/empresa/corte' },
  ANULAR: { texto: 'Anular compras, canjes y descuentos (desde la ficha del cliente)', ruta: null },
  RECOMPENSAS: { texto: 'Administrar recompensas', ruta: '/empresa/recompensas' },
  REGLA_PUNTOS: { texto: 'Cambiar la regla de puntos', ruta: '/empresa/puntos' },
  ESTADISTICAS: { texto: 'Ver el panel y estadísticas', ruta: '/empresa' },
  EXPORTAR_CLIENTES: { texto: 'Exportar la lista de clientes (desde Clientes)', ruta: '/empresa/clientes' },
  BITACORA: { texto: 'Ver la bitácora', ruta: '/empresa/bitacora' },
  USUARIOS: { texto: 'Administrar cajeros', ruta: '/empresa/usuarios' },
};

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
      @if (puedeReglas) {
      <div class="px-20" style="margin-top:12px">
        <a class="tarjeta r20 e1 p16 fila gap-12" routerLink="/empresa/puntos">
          <span style="width:42px;height:42px;border-radius:50%;display:grid;place-items:center;flex:none;color:var(--ambar);background:color-mix(in srgb, var(--ambar) 15%, transparent)">
            <st-icono nombre="estrella" />
          </span>
          <div class="crece">
            <p class="title-small">Regla de puntos</p>
            <p class="body-small secundario">{{ textoRegla(regla()) }}</p>
          </div>
          <span class="label-large primario">Cambiar</span>
        </a>
      </div>
      }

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
  protected readonly regla = inject(EmpresaActual).regla;
  protected readonly textoRegla = textoRegla;
  protected readonly nombre = computed(() => this.empresa()?.nombre ?? this.usuario.nombre);
  protected readonly stats = signal<EstadisticasEmpresa | null>(null);
  protected readonly avanzadas = signal<EstadisticasAvanzadas | null>(null);
  protected readonly errorAvanzadas = signal<string | null>(null);
  private pidioAvanzadas = false;
  protected readonly error = signal<string | null>(null);

  private readonly sesionPanel = inject(SesionService);
  protected readonly puedeReglas = this.sesionPanel.puede('REGLA_PUNTOS');
  protected readonly acciones = (
    [
      { titulo: 'Registrar cliente', subtitulo: 'Nombre y teléfono', icono: 'agregar', color: 'var(--violeta)', ruta: '/empresa/clientes/nuevo', permiso: 'CLIENTES_REGISTRAR' },
      { titulo: 'Nueva recompensa', subtitulo: 'Para canje', icono: 'estrella', color: 'var(--coral)', ruta: '/empresa/recompensas/nueva', permiso: 'RECOMPENSAS' },
      { titulo: 'Corte del día', subtitulo: 'Ventas y descuentos', icono: 'recibo', color: 'var(--verde)', ruta: '/empresa/corte' },
      { titulo: 'Ventas', subtitulo: 'Cobrar o canjear', icono: 'carrito', color: 'var(--primary)', ruta: '/empresa/ventas' },
      { titulo: 'Usuarios', subtitulo: 'Cajeros y permisos', icono: 'persona', color: 'var(--violeta)', ruta: '/empresa/usuarios', permiso: 'USUARIOS' },
      { titulo: 'Bitácora', subtitulo: 'Quién hizo qué', icono: 'lista', color: 'var(--ambar)', ruta: '/empresa/bitacora', permiso: 'BITACORA' },
    ] as { titulo: string; subtitulo: string; icono: NombreIcono; color: string; ruta: string; permiso?: Permiso }[]
  ).filter((a) => !a.permiso || this.sesionPanel.puede(a.permiso));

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
 * Caja: el cajero busca al cliente por nombre, teléfono, código (TL-0001) o correo; las coincidencias
 * aparecen mientras escribe y al tocar una se abre su ficha para registrar la compra o canjear.
 */
@Component({
  selector: 'st-empresa-ventas',
  imports: [Avatar, Campo, Icono, Cargando, EstadoVacio, FilaMovimiento, RouterLink, PuntosPipe],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado">
        <h1 class="headline-medium">Ventas</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Da puntos por cada compra o canjea recompensas</p>
      </header>

      <form class="tarjeta r24 e4 p20 mx-20" style="margin-top:20px;width:auto" (submit)="$event.preventDefault(); buscar()">
        <p class="title-medium">¿Quién está pagando?</p>
        <p class="body-small secundario" style="margin-top:2px">
          Busca al cliente por su nombre, teléfono o código, o escribe el código de canje de 6 dígitos que te dicta.
        </p>
        <div style="margin-top:14px">
          <st-campo
            [(valor)]="codigo"
            etiqueta="Nombre, teléfono o código"
            icono="buscar"
            placeholder="Ej. María, 55 1234 5678 o TL-0001"
            autocompletar="off"
          />
        </div>

        @if (esCodigoCanje() && puedeCanjear) {
          <div class="tarjeta r16 p14 fila gap-12" style="margin-top:12px;border:2px solid var(--ambar)">
            <st-icono nombre="regalo" />
            <div class="crece">
              <p class="title-small">¿Es un código de canje?</p>
              <p class="body-small secundario">Verifica de quién es y qué quiere usar.</p>
            </div>
            <button type="button" class="boton r12 compacto" [disabled]="verificandoCodigo()" (click)="verificarCodigoCanje()">
              @if (verificandoCodigo()) {
                <span class="spinner chico"></span>
              } @else {
                Verificar
              }
            </button>
          </div>
        }
        @if (codigo().trim().length >= 2) {
          @if (clientes() === null) {
            <div style="margin-top:12px"><st-cargando /></div>
          } @else {
            <div class="col" style="margin-top:12px;gap:8px">
              @for (c of coincidencias(); track c.id) {
                <button type="button" class="tarjeta p14 fila gap-12" style="width:100%;text-align:left;cursor:pointer" (click)="abrir(c)">
                  <st-avatar [texto]="c.nombre" [tam]="40" fondo="var(--primary-container)" color="var(--primary)" />
                  <div class="crece" style="min-width:0">
                    <p class="title-small elipsis">{{ c.nombre }}</p>
                    <p class="body-small secundario elipsis">{{ c.codigo }}{{ c.telefono ? ' · ' + tel(c.telefono) : '' }}</p>
                  </div>
                  <span class="title-small primario">{{ c.puntos | puntos }} pts</span>
                </button>
              } @empty {
                <p class="body-small secundario">No encontramos «{{ codigo().trim() }}» entre tus clientes.</p>
                @if (puedeRegistrar) {
                  <a class="boton texto" routerLink="/empresa/clientes/nuevo">
                    <st-icono nombre="agregar" [tam]="18" /> Registrarlo como cliente nuevo
                  </a>
                }
              }
              @if (totalCoincidencias() > coincidencias().length) {
                <p class="body-small secundario centrado">
                  y {{ totalCoincidencias() - coincidencias().length }} más… escribe un poco más para afinar
                </p>
              }
            </div>
          }
        }

        @if (error(); as e) {
          <p class="error-texto" style="margin-top:8px">{{ e }}</p>
        }
        @if (puedeRegistrar) {
          <div class="fila" style="justify-content:center;margin-top:10px;flex-wrap:wrap">
            <span class="body-small secundario">¿Es su primera visita?</span>
            <a class="boton texto" routerLink="/empresa/clientes/nuevo">Registrar cliente</a>
          </div>
        }
      </form>

      <div class="fila px-20" style="justify-content:space-between;align-items:center">
        <h2 class="titulo-seccion" style="padding-left:0;padding-right:0">Movimientos de hoy</h2>
        <a class="boton texto" routerLink="/empresa/corte"><st-icono nombre="recibo" [tam]="18" /> Corte del día</a>
      </div>
      @if (actividad(); as lista) {
        @if (movimientosHoy().length) {
          <p class="body-medium secundario px-20" style="margin-bottom:8px">
            {{ comprasHoy().length }} {{ comprasHoy().length === 1 ? 'compra' : 'compras' }} ·
            {{ puntosHoy() | puntos }} puntos dados
            @if (canjesHoy() > 0) {
              · {{ canjesHoy() }} {{ canjesHoy() === 1 ? 'canje' : 'canjes' }}
            }
          </p>
        }
        @for (m of movimientosHoy(); track m.id) {
          <st-fila-movimiento [m]="m" [imprimible]="true" (imprimir)="imprimirTicket(m)" />
        } @empty {
          <st-estado-vacio icono="carrito" titulo="Aún no hay movimientos hoy" mensaje="Busca al cliente por su nombre o teléfono para registrar su primera compra." />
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
  protected readonly puedeRegistrar = inject(SesionService).puede('CLIENTES_REGISTRAR');
  protected readonly puedeCanjear = inject(SesionService).puede('CANJES');
  private readonly tickets = inject(TicketService);
  private readonly empresaActual = inject(EmpresaActual);
  protected readonly codigo = signal('');
  protected readonly error = signal<string | null>(null);
  /** Coincidencias que devuelve el servidor mientras se escribe (null = buscando). */
  protected readonly clientes = busquedaEnServidor(this.api, this.codigo, (e) => this.error.set(mensajeDeError(e)));
  private readonly todasLasCoincidencias = computed(() => {
    const texto = this.codigo().trim();
    const lista = this.clientes();
    return lista && texto.length >= 2 ? ordenarCoincidencias(lista, texto) : [];
  });
  protected readonly coincidencias = computed(() => this.todasLasCoincidencias().slice(0, 6));
  protected readonly totalCoincidencias = computed(() => this.todasLasCoincidencias().length);
  protected readonly actividad = signal<Movimiento[] | null>(null);
  protected readonly movimientosHoy = computed(() => {
    const hoy = new Date().toDateString();
    return (this.actividad() ?? []).filter((m) => new Date(m.fecha).toDateString() === hoy);
  });
  protected readonly comprasHoy = computed(() => this.movimientosHoy().filter((m) => m.puntos > 0));
  protected readonly canjesHoy = computed(() => this.movimientosHoy().filter((m) => m.puntos < 0).length);
  /** 6 dígitos exactos: puede ser el código de canje que dicta el cliente. */
  protected readonly esCodigoCanje = computed(() => /^\d{6}$/.test(this.codigo().trim()));
  protected readonly verificandoCodigo = signal(false);
  protected readonly puntosHoy = computed(() => this.comprasHoy().reduce((s, m) => s + m.puntos, 0));
  protected readonly tel = formatearTelefono;

  constructor() {
    this.empresaActual.cargar();
    this.api.actividadEmpresa().subscribe({ next: (a) => this.actividad.set(a), error: () => this.actividad.set([]) });
  }

  /** Enter: abre la ficha si el texto es un código/correo/teléfono exacto o si hay una sola coincidencia. */
  protected buscar() {
    const lista = this.todasLasCoincidencias();
    const texto = this.codigo().trim();
    const digitos = texto.replace(/\D/g, '');
    const exacto = lista.find(
      (c) =>
        c.codigo?.toUpperCase() === normalizarCodigo(texto) ||
        (!!c.email && c.email.toLowerCase() === texto.toLowerCase()) ||
        (!!c.telefono && c.telefono === digitos),
    );
    const elegido = exacto ?? (lista.length === 1 ? lista[0] : null);
    if (elegido) this.abrir(elegido);
  }

  /** Código de canje escrito en Ventas: abre la ficha del cliente con el canje listo para confirmar. */
  protected verificarCodigoCanje() {
    const codigo = this.codigo().trim();
    this.verificandoCodigo.set(true);
    this.error.set(null);
    this.api.verificarCodigoEnCaja(codigo).subscribe({
      next: (res) => {
        this.verificandoCodigo.set(false);
        this.codigo.set('');
        this.router.navigate(['/empresa/clientes', res.clienteId], { queryParams: { codigo } });
      },
      error: (e) => {
        this.verificandoCodigo.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }

  /** En la actividad del negocio el título del movimiento es el nombre del cliente. */
  protected imprimirTicket(m: Movimiento) {
    this.tickets.imprimir({
      negocio: this.empresaActual.empresa()?.nombre ?? '',
      folio: m.folio ?? '',
      fecha: m.fecha,
      cliente: m.titulo,
      concepto: m.puntos > 0 ? 'Compra' : m.descripcion,
      puntos: m.puntos,
      monto: m.monto,
      atendio: m.registradoPor,
    });
  }

  protected abrir(c: ClienteEmpresa) {
    this.codigo.set('');
    this.router.navigate(['/empresa/clientes', c.id]);
  }
}

/**
 * Filtra clientes por nombre (sin acentos, palabras en cualquier orden), teléfono (solo dígitos,
 * basta un fragmento de 3+), código (TL-0001, "0001", "1") o correo. Los aciertos exactos van primero.
 */
export function buscarClientes(clientes: ClienteEmpresa[], texto: string): ClienteEmpresa[] {
  const limpio = texto.trim();
  const q = sinAcentos(limpio);
  if (!q) return [];
  const palabras = q.split(/\s+/);
  const digitos = limpio.replace(/\D/g, '');
  const esNumero = /^[\d\s()+-]+$/.test(limpio);
  const codigo = normalizarCodigo(limpio);

  const puntaje = (c: ClienteEmpresa): number => {
    if (c.codigo?.toUpperCase() === codigo) return 100;
    if (c.telefono && esNumero && c.telefono === digitos) return 90;
    if (c.email && c.email.toLowerCase() === limpio.toLowerCase()) return 80;
    if (c.telefono && esNumero && digitos.length >= 3 && c.telefono.includes(digitos)) return 60;
    const nombre = sinAcentos(c.nombre);
    if (palabras.every((p) => nombre.includes(p))) return nombre.startsWith(q) ? 50 : 40;
    if (c.email?.toLowerCase().includes(q) || c.codigo?.toLowerCase().includes(q)) return 20;
    return 0;
  };

  return clientes
    .map((c) => ({ c, p: puntaje(c) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || a.c.nombre.localeCompare(b.c.nombre))
    .map((x) => x.c);
}

/**
 * Resultados del servidor ya filtrados: los que también coinciden aquí van primero (exactos arriba); los demás
 * (p. ej. coincidieron por teléfono, que al empleado le llega enmascarado) se quedan al final, sin descartarlos.
 */
export function ordenarCoincidencias(clientes: ClienteEmpresa[], texto: string): ClienteEmpresa[] {
  const primero = buscarClientes(clientes, texto);
  return [...primero, ...clientes.filter((c) => !primero.includes(c))];
}

/**
 * Busca en el servidor 300 ms después de que se deja de escribir (2+ letras). Devuelve null mientras busca y
 * [] si el texto es corto o hubo error. Llamar en el contexto de inyección (campo o constructor).
 */
function busquedaEnServidor(api: ApiService, texto: Signal<string>, alFallar: (e: unknown) => void): Signal<ClienteEmpresa[] | null> {
  return toSignal(
    toObservable(texto).pipe(
      map((t) => t.trim()),
      distinctUntilChanged(),
      switchMap((q) =>
        q.length < 2
          ? of([] as ClienteEmpresa[])
          : of(q).pipe(
              debounceTime(300),
              switchMap((x) =>
                api.buscarClientesEmpresa(x).pipe(
                  catchError((e) => {
                    alFallar(e);
                    return of([] as ClienteEmpresa[]);
                  }),
                ),
              ),
              startWith(null),
            ),
      ),
    ),
    { initialValue: [] as ClienteEmpresa[] },
  );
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
                  {{ etiqueta(r.tipo) }} · se gana con {{ gasto(r.puntos) | dinero }}{{ r.activa ? '' : ' · Pausada' }}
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
  private readonly regla = inject(EmpresaActual).regla;
  protected readonly gasto = (puntos: number) => gastoParaPuntos(puntos, this.regla());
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
  imports: [BotonVolver, Campo, Icono, Switch, Cargando, DineroPipe, PuntosPipe],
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
              Tu regla: {{ textoRegla(regla()) }} (la cambias desde el Panel). Para regresar cerca del 10% de lo que vendes,
              una recompensa de $50 debería costar {{ sugerido50() | puntos }} puntos.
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
  // inject() solo se puede usar al crear el componente (no en ngOnInit: ahí truena y la pantalla queda en negro)
  private readonly empresaActual = inject(EmpresaActual);
  protected readonly regla = this.empresaActual.regla;
  protected readonly textoRegla = textoRegla;
  protected readonly gastoNecesario = computed(() => gastoParaPuntos(Number(this.puntos()) || 0, this.regla()));
  protected readonly sugerido50 = computed(() => Math.max(1, Math.round((50 * 10 * this.regla().puntos) / this.regla().monto)));

  ngOnInit() {
    this.empresaActual.cargar();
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
          @if (esDueno && plan()?.esPremium && clientes()?.length) {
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
        <st-campo [(valor)]="busqueda" etiqueta="Buscar por nombre, teléfono, correo o código" icono="buscar" />
      </div>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (filtrados(); as lista) {
        @if (clientes()!.length === 0) {
          <st-estado-vacio
            icono="persona"
            titulo="Aún no tienes clientes"
            mensaje="Registra a tus comensales con su nombre y teléfono para empezar a registrar sus compras."
          />
        } @else {
          @for (c of lista; track c.id) {
            <div class="lista-item">
              <a class="tarjeta p14 fila gap-12" [routerLink]="['/empresa/clientes', c.id]">
                <st-avatar [texto]="c.nombre" [tam]="44" fondo="var(--primary-container)" color="var(--primary)" />
                <div class="crece">
                  <p class="title-small elipsis">{{ c.nombre }}</p>
                  <p class="body-small secundario elipsis">{{ c.codigo }}{{ c.telefono ? ' · ' + tel(c.telefono) : c.email ? ' · ' + c.email : '' }}</p>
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
    @if (puedeRegistrar) {
      <a class="fab" routerLink="/empresa/clientes/nuevo"><st-icono nombre="agregar" /> Registrar</a>
    }
  `,
})
export class EmpresaClientes {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly plan = inject(EmpresaActual).plan;
  protected readonly esDueno = inject(SesionService).puede('EXPORTAR_CLIENTES');
  protected readonly puedeRegistrar = inject(SesionService).puede('CLIENTES_REGISTRAR');
  protected readonly exportando = signal(false);
  protected readonly clientes = signal<ClienteEmpresa[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busqueda = signal('');
  protected readonly tel = formatearTelefono;
  /** Con texto (2+ letras) se busca en el servidor: así funciona también por teléfono para los empleados. */
  private readonly resultados = busquedaEnServidor(this.api, this.busqueda, (e) => this.error.set(mensajeDeError(e)));
  protected readonly filtrados = computed(() => {
    const lista = this.clientes();
    const q = this.busqueda().trim();
    if (!lista || !q) return lista;
    if (q.length < 2) return buscarClientes(lista, q);
    const r = this.resultados();
    return r ? ordenarCoincidencias(r, q) : null;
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
        <p class="body-medium blanco-suave" style="margin-top:4px">Solo necesitamos su nombre y su teléfono</p>
      </header>
      <form class="pila" (submit)="$event.preventDefault(); registrar()">
        <st-campo [(valor)]="nombre" etiqueta="Nombre completo" icono="persona" placeholder="Ej. María López García" />
        <st-campo
          [(valor)]="telefono"
          etiqueta="Teléfono"
          icono="telefono"
          modo="tel"
          autocompletar="tel"
          [soloTelefono]="true"
          placeholder="Ej. 55 1234 5678"
        />
        @if (error(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
        <button type="submit" class="boton grande" [disabled]="guardando()"><st-icono nombre="check" /> Registrar cliente</button>
        <st-tarjeta-info>
          Con este teléfono el cliente activará su cuenta en la app Starly y verá sus puntos. No le pedimos correo. Los puntos vencen {{ meses }} meses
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
  protected readonly telefono = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly meses = MESES_VIGENCIA_PUNTOS;

  protected registrar() {
    if (this.nombre().trim().length < 3) return this.error.set('Escribe el nombre completo');
    const telefono = this.telefono().replace(/\D/g, '');
    if (telefono.length < 8 || telefono.length > 15) return this.error.set('Escribe un teléfono válido (al menos 8 dígitos)');
    this.guardando.set(true);
    this.error.set(null);
    this.api.registrarCliente(this.nombre().trim(), telefono).subscribe({
      next: (r) => {
        this.toast.mostrar(
          r.esNuevo
            ? `${r.nombre} quedó registrado. Ya puede activar su cuenta con su teléfono.`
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
    TarjetaInfo, EstadoVacio, Cargando, FilaMovimiento,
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
              @if (c.telefono) {
                <p class="body-small blanco-suave">{{ tel(c.telefono) }}</p>
              } @else if (c.email) {
                <p class="body-small blanco-suave">{{ c.email }}</p>
              }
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
              Este cliente aún no activa su cuenta. Puede hacerlo desde la app con «Activa tu cuenta» usando su teléfono. Sus puntos
              se guardan mientras tanto; para canjear recompensas necesita la app.
            </st-tarjeta-info>
          </div>
        }

        @if (puedeVender) {
        <!-- Lo más frecuente en caja va primero: dar los puntos de la compra -->
        <h2 class="titulo-seccion">Registrar compra</h2>
        <form class="col gap-12 px-20" (submit)="$event.preventDefault(); revisarCompra()">
          <st-campo [(valor)]="monto" etiqueta="Total de la compra ($)" icono="carrito" modo="decimal" [soloMonto]="true" placeholder="0.00" />
          <div class="tarjeta r16 p14 fila gap-12">
            <st-icono nombre="estrella" />
            <p class="body-medium crece">
              @if (puntosCalculados() > 0) {
                El cliente ganará <strong>{{ puntosCalculados() | puntos }} puntos</strong>
              } @else if (monto() && !errorMonto()) {
                El mínimo es {{ montoMinimo() | dinero }} para ganar 1 punto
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
            Tu regla: {{ reglaPuntos() }}. Los puntos vencen en {{ meses }} meses.
          </p>
        </form>

        }

        @if (puedeCanjear) {
        <!-- El cliente genera el código en su app (recompensa o descuento) y se lo dicta al cajero -->
        <h2 class="titulo-seccion">Canjear puntos</h2>
        <form class="col gap-12 px-20" (submit)="$event.preventDefault(); verificarCodigo()">
          <p class="body-medium secundario">
            Tiene <strong>{{ c.puntos | puntos }} puntos</strong> ({{ saldoEnDinero() | dinero }}). Para usarlos, el cliente elige en su
            app una recompensa o un descuento y te dicta el código de 6 dígitos.
          </p>
          <st-campo [(valor)]="codigoCanje" etiqueta="Código del cliente" icono="candado" modo="numeric" [soloNumeros]="true" autocompletar="off" />
          @if (errorCanje(); as e) {
            <p class="error-texto">{{ e }}</p>
          }
          <button type="submit" class="boton mediano" [disabled]="codigoCanje().length !== 6 || procesandoCanje()">
            @if (procesandoCanje()) {
              <span class="spinner chico"></span>
            } @else {
              <st-icono nombre="check" /> Verificar código
            }
          </button>
          @if (!c.activo) {
            <p class="body-small secundario">
              Aún no usa la app: para canjear necesita activar su cuenta con su teléfono{{ c.telefono ? ' (' + tel(c.telefono) + ')' : '' }}.
            </p>
          }
          @if (alcanzables().length) {
            <p class="body-small secundario">
              Le alcanza para: {{ nombresAlcanzables() }}.
            </p>
          }
        </form>
        }
        <div class="espacio-8"></div>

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
                    {{ gasto(r.puntos - c.puntos) | dinero }} más)
                  </p>
                </div>
              </div>
            </div>
          }
        }

        <h2 class="titulo-seccion">Historial</h2>
        @if (movimientos(); as lista) {
          @for (m of lista.slice(0, limiteHistorial()); track m.id) {
            <st-fila-movimiento
              [m]="m"
              [imprimible]="true"
              (imprimir)="imprimirTicket(m)"
              [puedeAnular]="esDueno && (soyDueno || m.registradoPorId !== sesionUsuario?.id)"
              (anular)="abrirAnular(m)"
            />
          } @empty {
            <p class="body-medium secundario px-20">Aún no tiene compras ni canjes en tu negocio.</p>
          }
          @if (lista.length > limiteHistorial()) {
            <div class="px-20">
              <button type="button" class="boton texto" (click)="limiteHistorial.set(limiteHistorial() + 10)">Ver más</button>
            </div>
          }
        } @else {
          <st-cargando />
        }
        <div class="espacio-20"></div>

        <!-- Anular (solo dueño): compra mal capturada, canje o descuento que hay que revertir -->
        <st-dialogo [abierto]="aAnular() !== null" titulo="Anular movimiento" (cerrar)="aAnular.set(null)">
          @if (aAnular(); as m) {
            <p><strong>{{ m.titulo }}</strong> · {{ m.folio }}</p>
            <p class="body-small secundario" style="margin-top:4px">
              @if (m.puntos > 0) {
                Se le quitarán los {{ m.puntos | puntos }} puntos de esta compra (si ya los usó, no se podrá).
              } @else {
                Se le devolverán {{ -m.puntos | puntos }} puntos.
              }
              Queda registrado en el corte y en la bitácora.
            </p>
            <div style="margin-top:12px">
              <st-campo [(valor)]="motivoAnular" etiqueta="Motivo" icono="editar" placeholder="Ej. Se capturó $1,000 en vez de $100" />
            </div>
            @if (errorAnular(); as e) {
              <p class="error-texto" style="margin-top:8px">{{ e }}</p>
            }
          }
          <ng-container acciones>
            <button type="button" class="boton texto" (click)="aAnular.set(null)">Cancelar</button>
            <button type="button" class="boton coral r12" [disabled]="motivoAnular().trim().length < 3 || anulando()" (click)="confirmarAnular()">
              Anular
            </button>
          </ng-container>
        </st-dialogo>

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
              @if (cp.monto != null) {
                <p class="body-small secundario">Descuéntalo del total de su cuenta en tu caja.</p>
              }
              <p class="body-small secundario">{{ cp.cliente }} · -{{ cp.puntos | puntos }} puntos</p>
              <p class="body-small secundario">{{ cp.fecha | fechaHora }}</p>
            </div>
            <p class="body-small secundario" style="margin-top:10px">
              El cliente también lo ve en su historial. Si lo necesitas en papel, imprime el ticket.
            </p>
          }
          <ng-container acciones>
            <button type="button" class="boton texto" (click)="imprimirComprobante()"><st-icono nombre="imprimir" [tam]="18" /> Imprimir</button>
            <button type="button" class="boton r12" (click)="comprobante.set(null)">Listo</button>
          </ng-container>
        </st-dialogo>

        <!-- Confirmación: un error de dedo (3500 en vez de 350) no se puede deshacer -->
        <st-dialogo [abierto]="confirmandoCompra()" titulo="¿Registrar esta compra?" (cerrar)="confirmandoCompra.set(false)">
          <p>
            Compra de <strong>{{ montoNumero() | dinero }}</strong> para {{ c.nombre }}.
            Ganará <strong>{{ puntosCalculados() | puntos }} puntos</strong>.
          </p>
          <p class="body-small secundario" style="margin-top:6px">El folio del ticket se genera solo.</p>
          <ng-container acciones>
            <button type="button" class="boton texto" (click)="confirmandoCompra.set(false)">Corregir</button>
            <button type="button" class="boton r12" (click)="registrar()">Sí, registrar</button>
          </ng-container>
        </st-dialogo>

        <!-- Lo que autoriza el código: el cajero confirma antes de descontar -->
        <st-dialogo
          [abierto]="porConfirmar() !== null"
          [titulo]="porConfirmar()?.tipo === 'DESCUENTO' ? 'Descuento con puntos' : 'Canjear recompensa'"
          (cerrar)="porConfirmar.set(null)"
        >
          @if (porConfirmar(); as pc) {
            <p><strong>{{ pc.concepto }}</strong></p>
            <p class="body-small secundario" style="margin-top:4px">{{ c.nombre }} · usa {{ pc.puntos | puntos }} puntos</p>
            <p style="margin-top:10px">
              @if (pc.tipo === 'DESCUENTO') {
                Descuenta <strong>{{ pc.monto | dinero }}</strong> del total de su cuenta en tu caja.
              } @else {
                Entrégale «{{ pc.concepto }}».
              }
            </p>
            @if (errorCanje(); as e) {
              <p class="error-texto" style="margin-top:8px">{{ e }}</p>
            }
          }
          <ng-container acciones>
            <button type="button" class="boton texto" (click)="porConfirmar.set(null)">Cancelar</button>
            <button type="button" class="boton r12" [disabled]="procesandoCanje()" (click)="confirmarCanje()">Confirmar canje</button>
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
  /** ?codigo=123456: el cajero lo escribió en Ventas; se verifica al abrir la ficha. */
  readonly codigo = input<string>();
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly tickets = inject(TicketService);
  protected readonly sesionUsuario = inject(SesionService).usuario();
  protected readonly esDueno = inject(SesionService).puede('ANULAR');
  protected readonly soyDueno = this.sesionUsuario?.rol === 'EMPRESA';
  protected readonly puedeVender = inject(SesionService).puede('VENTAS');
  protected readonly puedeCanjear = inject(SesionService).puede('CANJES');
  protected readonly aAnular = signal<Movimiento | null>(null);
  protected readonly motivoAnular = signal('');
  protected readonly errorAnular = signal<string | null>(null);
  protected readonly anulando = signal(false);
  private readonly empresaActual = inject(EmpresaActual);
  protected readonly movimientos = signal<Movimiento[] | null>(null);
  protected readonly limiteHistorial = signal(10);
  protected readonly cliente = signal<ClienteEmpresa | null>(null);
  protected readonly tel = formatearTelefono;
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
  protected readonly gasto = (puntos: number) => gastoParaPuntos(puntos, this.regla());
  protected readonly montoMinimo = computed(() => gastoParaPuntos(1, this.regla()));
  protected readonly regla = this.empresaActual.regla;
  protected readonly saldoEnDinero = computed(() => descuentoConPuntos((this.cliente()?.puntos ?? 0) * this.regla().valorPunto, this.regla())[1]);
  protected readonly nombresAlcanzables = computed(() => this.alcanzables().map((r) => r.nombre).join(', '));
  /** Lo que autoriza el código verificado, en espera de que el cajero confirme. */
  protected readonly porConfirmar = signal<ResumenCanje | null>(null);
  protected readonly codigoCanje = signal('');
  protected readonly errorCanje = signal<string | null>(null);
  protected readonly procesandoCanje = signal(false);
  protected readonly monto = signal('');
  protected readonly guardando = signal(false);
  protected readonly confirmandoCompra = signal(false);
  protected readonly errorCompra = signal<string | null>(null);
  /** Comprobante del último canje confirmado (se muestra para anotarlo en la caja). */
  protected readonly comprobante = signal<{
    folio: string;
    recompensa: string;
    puntos: number;
    cliente: string;
    fecha: string;
    monto: number | null;
  } | null>(null);
  protected readonly montoNumero = computed(() => Number(this.monto()) || 0);  /** Vista previa; el backend vuelve a calcular los puntos con la misma regla. */
  protected readonly puntosCalculados = computed(() => puntosPorCompra(Number(this.monto()), this.regla()));
  protected readonly errorMonto = computed(() =>
    Number(this.monto()) > MONTO_MAXIMO_COMPRA ? `El monto no puede ser mayor a ${formatearDinero(MONTO_MAXIMO_COMPRA)}` : null,
  );
  protected readonly reglaPuntos = computed(() => textoRegla(this.regla()));
  protected readonly meses = MESES_VIGENCIA_PUNTOS;

  ngOnInit() {
    this.empresaActual.cargar();
    this.cargar();
    const codigo = this.codigo();
    if (codigo && /^\d{6}$/.test(codigo)) {
      this.codigoCanje.set(codigo);
      this.verificarCodigo();
    }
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
    this.api.movimientosCliente(id).subscribe({ next: (m) => this.movimientos.set(m), error: () => this.movimientos.set([]) });
  }

  /** En la ficha el título del movimiento es el concepto ("Compra" o "Canje: …"). */
  protected imprimirTicket(m: Movimiento) {
    this.tickets.imprimir({
      negocio: this.empresaActual.empresa()?.nombre ?? '',
      folio: m.folio ?? '',
      fecha: m.fecha,
      cliente: this.cliente()?.nombre ?? '',
      concepto: m.titulo,
      puntos: m.puntos,
      monto: m.monto,
      atendio: m.registradoPor,
    });
  }

  protected imprimirComprobante() {
    const cp = this.comprobante();
    if (!cp) return;
    this.tickets.imprimir({
      negocio: this.empresaActual.empresa()?.nombre ?? '',
      folio: cp.folio,
      fecha: cp.fecha,
      cliente: cp.cliente,
      concepto: cp.monto != null ? cp.recompensa : 'Canje: ' + cp.recompensa,
      puntos: -cp.puntos,
      monto: cp.monto,
      atendio: this.sesionUsuario?.nombre,
    });
  }

  protected abrirAnular(m: Movimiento) {
    this.motivoAnular.set('');
    this.errorAnular.set(null);
    this.aAnular.set(m);
  }

  protected confirmarAnular() {
    const m = this.aAnular();
    if (!m) return;
    this.anulando.set(true);
    this.errorAnular.set(null);
    this.api.anularMovimiento(m.id, this.motivoAnular().trim()).subscribe({
      next: (res) => {
        this.anulando.set(false);
        this.aAnular.set(null);
        this.toast.mostrar(`${m.folio} anulado · folio ${res.folio}`);
        this.cargar();
      },
      error: (e) => {
        this.anulando.set(false);
        this.errorAnular.set(mensajeDeError(e));
      },
    });
  }

  /** Paso 1: revisa qué autoriza el código que dicta el cliente. */
  protected verificarCodigo() {
    if (this.codigoCanje().length !== 6) return;
    this.procesandoCanje.set(true);
    this.errorCanje.set(null);
    this.api.verificarCanje(Number(this.id()), this.codigoCanje()).subscribe({
      next: (res) => {
        this.procesandoCanje.set(false);
        this.porConfirmar.set(res);
      },
      error: (e) => {
        this.errorCanje.set(mensajeDeError(e));
        this.procesandoCanje.set(false);
      },
    });
  }

  /** Paso 2: confirma; los puntos y el monto salen del código, no de la caja. */
  protected confirmarCanje() {
    this.procesandoCanje.set(true);
    this.errorCanje.set(null);
    this.api.confirmarCanje(Number(this.id()), this.codigoCanje()).subscribe({
      next: (res) => {
        this.procesandoCanje.set(false);
        this.porConfirmar.set(null);
        this.codigoCanje.set('');
        this.comprobante.set({
          folio: res.folio,
          recompensa: res.concepto,
          puntos: res.puntos,
          cliente: this.cliente()?.nombre ?? '',
          fecha: res.fecha,
          monto: res.monto,
        });
        this.cargar();
      },
      error: (e) => {
        this.errorCanje.set(mensajeDeError(e));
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
    this.api.registrarCompra(Number(this.id()), monto).subscribe({
      next: ({ puntos, folio }) => {
        this.toast.mostrar(`Compra de ${formatearDinero(monto)} registrada · +${puntos} puntos${folio ? ' · Folio ' + folio : ''}`);
        this.monto.set('');
        this.guardando.set(false);
        this.cargar();
      },
      error: (e) => {
        // Junto al formulario (no en un aviso que se va): p. ej. "Esta compra ya se registró hace un momento..."
        this.errorCompra.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Perfil

@Component({
  selector: 'st-empresa-perfil',
  imports: [Perfil, DineroPipe, RouterLink],
  template: `
    <st-perfil [nombre]="esDueno ? (empresa()?.nombre ?? u.nombre) : u.nombre" [email]="u.email" [etiqueta]="etiqueta()" [datos]="datos()">
      @if (esDueno) {
        <h2 class="titulo-seccion">Planes</h2>
        <div class="col gap-12 px-20">
          @for (p of planes; track p.id) {
            <div class="tarjeta r20 p16" [style.border]="p.etiqueta === empresa()?.plan ? '2px solid var(--primary)' : 'none'">
              <div class="fila" style="justify-content:space-between">
                <p class="title-medium">{{ p.etiqueta }}{{ p.etiqueta === empresa()?.plan ? ' · tu plan' : '' }}</p>
                <p class="title-medium primario">{{ p.precioMensual | dinero }}<span class="body-small secundario">/mes + IVA</span></p>
              </div>
              <ul class="body-small secundario" style="margin:8px 0 0;padding-left:18px;display:grid;gap:2px">
                @for (b of p.beneficios; track b) {
                  <li>{{ b }}</li>
                }
              </ul>
            </div>
          }
          <p class="body-small secundario">Pago anual: 2 meses gratis. Para cambiar de plan, contacta a Starly.</p>
        </div>
      } @else {
        <h2 class="titulo-seccion">Lo que puedes hacer</h2>
        <div class="col gap-8 px-20">
          <p class="body-medium">✓ Buscar clientes y ver tu corte del día</p>
          @for (p of misPermisos; track p.id) {
            @if (p.ruta) {
              <a class="tarjeta r16 p14 fila gap-12" [routerLink]="p.ruta">
                <span class="crece body-medium">✓ {{ p.texto }}</span>
                <span class="label-large primario">Abrir</span>
              </a>
            } @else {
              <p class="body-medium">✓ {{ p.texto }}</p>
            }
          }
          @if (!misPermisos.length) {
            <p class="body-small secundario">Si necesitas cubrir otra área, pide al dueño que te dé el permiso en Usuarios.</p>
          }
        </div>
      }
    </st-perfil>
  `,
})
export class EmpresaPerfil {
  protected readonly u = inject(SesionService).usuario()!;
  protected readonly empresa = inject(EmpresaActual).empresa;
  protected readonly esDueno = this.u.rol === 'EMPRESA';
  /** Permisos extra del cajero, con acceso directo a su pantalla. */
  protected readonly misPermisos = (this.u.permisos ?? []).map((id) => ({ id, ...TEXTO_PERMISOS[id] }));
  protected readonly planes = PLANES;
  protected readonly etiqueta = computed(() =>
    this.esDueno ? `Empresa · Plan ${this.empresa()?.plan ?? ''}` : `Cajero · ${this.empresa()?.nombre ?? ''}`,
  );
  protected readonly datos = computed<[string, string][]>(() => [
    ...(this.esDueno
      ? ([['Correo', this.u.email ?? '—']] as [string, string][])
      : ([['Usuario', this.u.usuario ?? '—']] as [string, string][])),
    ['Tipo de cuenta', this.esDueno ? 'Dueño del negocio' : 'Cajero'],
    ['Categoría', this.empresa()?.categoria ?? '—'],
    ['Regla de puntos', textoRegla(this.empresa()?.reglaPuntos ?? REGLA_PREDETERMINADA)],
    ['Suscripción', `Plan ${this.empresa()?.plan ?? '—'}`],
  ]);

  constructor() {
    inject(EmpresaActual).cargar();
  }
}

// ---------------------------------------------------------------- Regla de puntos

/** "1 punto por cada $10.00" / "15 puntos por cada $100.00" */
export function textoRegla(r: ReglaPuntos): string {
  return `${r.puntos} ${r.puntos === 1 ? 'punto' : 'puntos'} por cada ${formatearDinero(r.monto)}`;
}

/** Puntos que debería costar una recompensa de $valor para regresar ~10% de lo que se vende. */
function puntosSugeridos(valor: number, r: ReglaPuntos): number {
  return Math.max(1, Math.round((valor * 10 * r.puntos) / r.monto));
}

/**
 * Cada negocio decide cuántos puntos da: "por cada $X de compra, el cliente gana Y puntos".
 * Los puntos de cada compra los sigue calculando el sistema; el cajero solo escribe el total.
 */
@Component({
  selector: 'st-empresa-regla-puntos',
  imports: [BotonVolver, Campo, Icono, TarjetaInfo, DineroPipe, PuntosPipe],
  template: `
    <div class="pantalla">
      <header class="encabezado">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">Regla de puntos</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Decide cuántos puntos gana tu cliente por lo que compra</p>
      </header>

      <form class="pila" (submit)="$event.preventDefault(); guardar()">
        <p class="title-small">Elige una opción rápida</p>
        <div class="chips">
          @for (p of opciones; track p.etiqueta) {
            <button
              type="button"
              class="chip"
              [class.activo]="monto() === '' + p.monto && puntos() === '' + p.puntos"
              (click)="monto.set('' + p.monto); puntos.set('' + p.puntos)"
            >
              {{ p.etiqueta }}
            </button>
          }
        </div>

        <p class="title-small" style="margin-top:4px">O ponla a tu medida</p>
        <div class="fila gap-12">
          <st-campo [(valor)]="monto" etiqueta="Por cada ($)" icono="carrito" modo="numeric" [soloNumeros]="true" />
          <st-campo [(valor)]="puntos" etiqueta="Gana (puntos)" icono="estrella" modo="numeric" [soloNumeros]="true" />
        </div>

        <p class="title-small" style="margin-top:4px">Cuando los usan como descuento</p>
        <st-campo [(valor)]="valor" etiqueta="Cada punto vale ($)" icono="recibo" modo="decimal" [soloMonto]="true" placeholder="1.00" />

        @if (regla(); as r) {
          <div class="tarjeta r16 p14">
            <p class="body-medium"><strong>{{ texto(r) }}</strong></p>
            @for (e of ejemplos; track e) {
              <div class="fila" style="justify-content:space-between;margin-top:6px">
                <span class="body-small secundario">Compra de {{ e | dinero }}</span>
                <span class="body-small" style="font-weight:600">+{{ puntosDe(e, r) | puntos }} pts</span>
              </div>
            }
            <p class="body-small secundario" style="margin-top:10px">
              Compra mínima para ganar 1 punto: <strong>{{ minimo(r) | dinero }}</strong>.
              Como descuento, {{ 100 | puntos }} puntos = <strong>{{ 100 * r.valorPunto | dinero }}</strong>: regresas el
              <strong>{{ porcentaje(r) }}%</strong> de lo que vendes.
              Para regresar cerca del 10% de lo que vendes, una recompensa de $50 debería costar
              <strong>{{ sugerido(50, r) | puntos }} puntos</strong>.
            </p>
          </div>
        }

        @if (error(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
        <button type="submit" class="boton grande" [disabled]="!regla() || guardando() || !cambio()">
          @if (guardando()) {
            <span class="spinner chico"></span>
          } @else {
            <st-icono nombre="check" /> Guardar regla
          }
        </button>
        <st-tarjeta-info>
          El cambio aplica a las compras nuevas; los puntos que tus clientes ya ganaron no cambian. Si das más o menos puntos,
          revisa cuántos puntos cuestan tus recompensas.
        </st-tarjeta-info>
      </form>
    </div>
  `,
})
export class EmpresaReglaPuntos {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly empresaActual = inject(EmpresaActual);
  protected readonly monto = signal('');
  protected readonly puntos = signal('');
  protected readonly valor = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly ejemplos = [100, 250, 500];
  protected readonly opciones = [
    { etiqueta: '1 punto por cada $1', monto: 1, puntos: 1 },
    { etiqueta: '1 punto por cada $10', monto: 10, puntos: 1 },
    { etiqueta: '1 punto por cada $100', monto: 100, puntos: 1 },
    { etiqueta: '10 puntos por cada $100', monto: 100, puntos: 10 },
  ];
  /** Regla que se está escribiendo; null si algún dato no es válido. */
  protected readonly regla = computed<ReglaPuntos | null>(() => {
    const monto = Number(this.monto());
    const puntos = Number(this.puntos());
    const valorPunto = Number(this.valor());
    return monto >= 1 && puntos >= 1 && valorPunto >= 0.01 ? { monto, puntos, valorPunto } : null;
  });
  protected readonly cambio = computed(() => {
    const actual = this.empresaActual.regla();
    const r = this.regla();
    return !!r && (r.monto !== actual.monto || r.puntos !== actual.puntos || r.valorPunto !== actual.valorPunto);
  });
  protected readonly texto = textoRegla;
  protected readonly puntosDe = (monto: number, r: ReglaPuntos) => puntosPorCompra(monto, r);
  protected readonly minimo = (r: ReglaPuntos) => gastoParaPuntos(1, r);
  protected readonly sugerido = puntosSugeridos;
  /** Lo que regresa el negocio si los puntos se usan como descuento. */
  protected readonly porcentaje = (r: ReglaPuntos) => Math.round(((r.puntos * r.valorPunto) / r.monto) * 1000) / 10;

  constructor() {
    this.empresaActual.cargar();
    // Arranca con la regla actual del negocio en cuanto llega (una sola vez)
    let listo = false;
    effect(() => {
      const empresa = this.empresaActual.empresa();
      if (!empresa || listo) return;
      listo = true;
      this.monto.set(String(empresa.reglaPuntos.monto));
      this.puntos.set(String(empresa.reglaPuntos.puntos));
      this.valor.set(String(empresa.reglaPuntos.valorPunto ?? 1));
    });
  }

  protected guardar() {
    const r = this.regla();
    if (!r) return this.error.set('Escribe el monto, los puntos (al menos 1) y el valor del punto (al menos $0.01)');
    this.guardando.set(true);
    this.error.set(null);
    this.api.cambiarReglaPuntos(r.monto, r.puntos, r.valorPunto).subscribe({
      next: (empresa) => {
        this.empresaActual.empresa.set(empresa);
        this.toast.mostrar(`Listo: ${textoRegla(r)}`);
        this.router.navigateByUrl('/empresa', { replaceUrl: true });
      },
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Corte del día

/**
 * Corte del día para cuadrar con la caja del negocio: ventas con puntos, descuentos con puntos (lo que se
 * restó en caja), recompensas entregadas y el detalle por folio. Se puede imprimir.
 */
@Component({
  selector: 'st-empresa-corte',
  imports: [BotonVolver, Icono, Cargando, EstadoVacio, FilaMovimiento, DineroPipe, PuntosPipe],
  template: `
    <div class="pantalla">
      <header class="encabezado">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">{{ esDueno ? 'Corte del día' : 'Mi corte del día' }}</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">
          {{ esDueno ? 'Lo que pasó con los puntos para cuadrar tu caja' : 'Lo que registraste tú hoy' }}
        </p>
      </header>

      <div class="fila gap-12 px-20" style="margin-top:16px">
        <label class="crece">
          <span class="label-medium secundario">Día</span>
          <input
            type="date"
            class="campo-fecha"
            [value]="fecha()"
            [max]="hoy"
            (change)="cambiarFecha($any($event.target).value)"
            style="display:block;width:100%;margin-top:4px;padding:12px;border-radius:12px;border:1px solid var(--outline);background:var(--surface);color:var(--on-surface);font:inherit"
          />
        </label>
        @if (esDueno && cajeros().length) {
          <label class="crece">
            <span class="label-medium secundario">Usuario</span>
            <select
              (change)="cambiarUsuario($any($event.target).value)"
              style="display:block;width:100%;margin-top:4px;padding:12px;border-radius:12px;border:1px solid var(--outline);background:var(--surface);color:var(--on-surface);font:inherit"
            >
              <option value="">Todos</option>
              @for (u of cajeros(); track u.id) {
                <option [value]="u.id">{{ u.nombre }}</option>
              }
            </select>
          </label>
        }
        <button type="button" class="boton r12" style="align-self:flex-end" [disabled]="!corte()" (click)="imprimir()">
          <st-icono nombre="imprimir" [tam]="18" /> Imprimir
        </button>
      </div>

      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (corte(); as c) {
        <div class="rejilla-2 px-20" style="margin-top:16px">
          <div class="tarjeta r16 p14">
            <p class="label-medium secundario">Ventas con puntos</p>
            <p class="title-large">{{ c.ventas.monto | dinero }}</p>
            <p class="body-small secundario">{{ c.ventas.cantidad }} · +{{ c.ventas.puntos | puntos }} pts dados</p>
          </div>
          <div class="tarjeta r16 p14">
            <p class="label-medium secundario">Descuentos con puntos</p>
            <p class="title-large coral">−{{ c.descuentos.monto | dinero }}</p>
            <p class="body-small secundario">{{ c.descuentos.cantidad }} · {{ c.descuentos.puntos | puntos }} pts usados</p>
          </div>
          <div class="tarjeta r16 p14">
            <p class="label-medium secundario">Recompensas entregadas</p>
            <p class="title-large">{{ c.recompensas.cantidad }}</p>
            <p class="body-small secundario">{{ c.recompensas.puntos | puntos }} pts usados</p>
          </div>
          <div class="tarjeta r16 p14">
            <p class="label-medium secundario">Movimientos</p>
            <p class="title-large">{{ c.movimientos.length }}</p>
            <p class="body-small secundario">{{ c.anulaciones ? c.anulaciones + ' anulados (no suman)' : 'con folio para aclaraciones' }}</p>
          </div>
        </div>
        <p class="body-small secundario px-20" style="margin-top:10px">
          Los descuentos con puntos ya se restaron del cobro en tu caja: súmalos como «descuento Starly» en tu corte.
        </p>

        <h2 class="titulo-seccion">Detalle</h2>
        @for (m of c.movimientos; track m.id) {
          <st-fila-movimiento [m]="m" [imprimible]="true" (imprimir)="imprimirTicket(m)" />
        } @empty {
          <st-estado-vacio icono="recibo" titulo="Sin movimientos" mensaje="Ese día no hubo compras ni canjes con puntos." />
        }
        <div class="espacio-20"></div>
      } @else {
        <st-cargando />
      }
    </div>
  `,
})
export class EmpresaCorte {
  private readonly api = inject(ApiService);
  private readonly tickets = inject(TicketService);
  private readonly empresaActual = inject(EmpresaActual);
  protected readonly hoy = fechaLocal(new Date());
  protected readonly fecha = signal(this.hoy);
  protected readonly corte = signal<CorteDia | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly esDueno = inject(SesionService).puede('CORTE_TODOS');
  private readonly miNombre = inject(SesionService).usuario()?.nombre ?? null;
  protected readonly cajeros = signal<UsuarioEmpresa[]>([]);
  private readonly usuarioId = signal<number | null>(null);

  constructor() {
    this.empresaActual.cargar();
    this.cargar();
    if (this.esDueno) {
      // La lista para filtrar sale de Usuarios; sin ese permiso, del propio corte (quién atendió)
      this.api.usuariosEmpresa().subscribe({ next: (d) => this.cajeros.set(d.usuarios), error: () => undefined });
    }
  }

  protected cambiarUsuario(valor: string) {
    this.usuarioId.set(valor ? Number(valor) : null);
    this.cargar();
  }

  protected cambiarFecha(valor: string) {
    if (!valor) return;
    this.fecha.set(valor);
    this.cargar();
  }

  private cargar() {
    this.corte.set(null);
    this.error.set(null);
    this.api.corte(this.fecha(), this.usuarioId()).subscribe({
      next: (c) => this.corte.set(c),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected imprimir() {
    const c = this.corte();
    if (!c) return;
    const quien = this.esDueno ? this.cajeros().find((u) => u.id === this.usuarioId())?.nombre : this.miNombre;
    this.tickets.imprimirCorte(c, this.empresaActual.empresa()?.nombre ?? '', quien ?? null);
  }

  protected imprimirTicket(m: Movimiento) {
    this.tickets.imprimir({
      negocio: this.empresaActual.empresa()?.nombre ?? '',
      folio: m.folio ?? '',
      fecha: m.fecha,
      cliente: m.titulo,
      concepto: m.puntos > 0 ? 'Compra' : m.descripcion,
      puntos: m.puntos,
      monto: m.monto,
      atendio: m.registradoPor,
    });
  }
}

/** Date -> "2026-11-29" en la hora local del teléfono. */
function fechaLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- Usuarios del negocio (solo dueño)

/** El dueño da de alta cajeros con su propio usuario y contraseña, y los activa o desactiva. */
@Component({
  selector: 'st-empresa-usuarios',
  imports: [BotonVolver, Campo, Icono, Cargando, EstadoVacio, Avatar, Switch, Dialogo, TarjetaInfo],
  template: `
    <div class="pantalla con-fab">
      <header class="encabezado">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">Usuarios</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Quién atiende la caja de tu negocio</p>
        @if (datos(); as d) {
          <p class="label-large" style="margin-top:12px">{{ d.cajerosActivos }} de {{ d.limiteCajeros }} cajeros activos · Plan {{ d.plan }}</p>
        }
      </header>

      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (datos(); as d) {
        <div class="espacio-12"></div>
        @for (u of d.usuarios; track u.id) {
          <div class="lista-item-6">
            <div class="tarjeta r20 e1 p16 fila gap-12" [style.opacity]="u.activo ? 1 : 0.55">
              <st-avatar [texto]="u.nombre" [tam]="44" fondo="var(--primary-container)" color="var(--primary)" />
              <div class="crece" style="min-width:0">
                <p class="title-small elipsis">{{ u.nombre }}</p>
                <p class="body-small secundario elipsis">
                  {{ u.rol === 'EMPRESA' ? 'Dueño · todos los permisos' : 'Cajero · ' + u.usuario }}{{ u.activo ? '' : ' · Desactivado' }}
                </p>
                @if (u.rol === 'CAJERO' && u.codigo) {
                  <p class="label-medium" style="margin-top:2px">
                    Código: <strong style="letter-spacing:1px">{{ verCodigo() === u.id ? u.codigo : '•••• ••••' }}</strong>
                    <button type="button" class="boton texto" style="min-height:32px;padding:0 6px" (click)="verCodigo.set(verCodigo() === u.id ? null : u.id)">
                      {{ verCodigo() === u.id ? 'Ocultar' : 'Ver' }}
                    </button>
                  </p>
                }
                @if (u.rol === 'CAJERO') {
                  <p class="label-small primario elipsis">
                    {{ nombrePerfil(u.permisos) }}
                  </p>
                }
              </div>
              @if (u.rol === 'CAJERO' && u.id !== miId && (puedeAdministrar(u) || puedoDarAlgo())) {
                <button type="button" class="boton-icono" aria-label="Permisos" title="Permisos" (click)="abrirPermisos(u)">
                  <st-icono nombre="ajustes" />
                </button>
                @if (puedeAdministrar(u)) {
                  <button type="button" class="boton-icono" aria-label="Generar código nuevo" title="Generar código nuevo" (click)="abrirContrasena(u)">
                    <st-icono nombre="candado" />
                  </button>
                  <st-switch [valor]="u.activo" [etiqueta]="u.activo ? 'Desactivar' : 'Activar'" (cambio)="cambiarActivo(u, $event)" />
                }
              }
            </div>
          </div>
        }
        <div class="px-20" style="margin-top:12px">
          <st-tarjeta-info>
            Cada empleado entra en «Ingresar como empleado» solo con su código de 8 dígitos (Ver). Con 🔒 le generas uno nuevo
            si lo olvida. Con ⚙ eliges qué puede hacer: solo vender, solo registrar clientes,
            canjear, o cubrir otras áreas si es de confianza. Al cambiar sus permisos se cierra su sesión para que entre con los nuevos.
          </st-tarjeta-info>
        </div>
      } @else {
        <st-cargando />
      }
    </div>
    <button type="button" class="fab" (click)="abrirNuevo()"><st-icono nombre="agregar" /> Agregar empleado</button>

    <st-dialogo [abierto]="nuevoAbierto()" titulo="Nuevo empleado" (cerrar)="nuevoAbierto.set(false)">
      <form class="pila" style="padding:0" (submit)="$event.preventDefault(); crear()">
        <st-campo [(valor)]="nombre" etiqueta="Nombre" icono="persona" placeholder="Ej. Juan Pérez" />
        <p class="body-small secundario">Al crearlo se le genera un código de 8 dígitos para entrar (sin usuario ni contraseña).</p>
        <p class="title-small" style="margin-top:4px">¿Qué puede hacer?</p>
        <div class="chips" style="margin:8px 0 4px">
          @for (pf of perfiles; track pf.nombre) {
            <button type="button" class="chip" [class.activo]="esPerfil(pf.permisos)" (click)="aplicarPerfil(pf.permisos)">{{ pf.nombre }}</button>
          }
        </div>
        <div class="col">
          @for (p of datos()?.permisosDisponibles ?? []; track p.id) {
            <div class="fila gap-12" style="padding:10px 0;border-bottom:1px solid var(--outline-variant, rgba(0,0,0,.08))">
              <span class="crece body-medium" [style.opacity]="yoPuedo(p.id) ? 1 : 0.5">{{ p.descripcion }}</span>
              <st-switch
                [valor]="elegidos().includes(p.id)"
                [etiqueta]="p.descripcion"
                [deshabilitado]="!yoPuedo(p.id)"
                (cambio)="alternarPermiso(p.id, $event)"
              />
            </div>
          }
        </div>
        @if (errorForm(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
      </form>
      <ng-container acciones>
        <button type="button" class="boton texto" (click)="nuevoAbierto.set(false)">Cancelar</button>
        <button type="button" class="boton r12" [disabled]="guardando()" (click)="crear()">Crear</button>
      </ng-container>
    </st-dialogo>

    <st-dialogo [abierto]="aPermisos() !== null" titulo="Permisos" (cerrar)="aPermisos.set(null)">
      @if (aPermisos(); as u) {
        <p class="body-medium">¿Qué puede hacer {{ u.nombre }}? Elige un perfil y ajústalo si hace falta. Sin permisos solo puede buscar clientes y ver su corte.</p>
        <div class="chips" style="margin:8px 0 4px">
          @for (pf of perfiles; track pf.nombre) {
            <button type="button" class="chip" [class.activo]="esPerfil(pf.permisos)" (click)="aplicarPerfil(pf.permisos)">{{ pf.nombre }}</button>
          }
        </div>
        <div class="col">
          @for (p of datos()?.permisosDisponibles ?? []; track p.id) {
            <div class="fila gap-12" style="padding:10px 0;border-bottom:1px solid var(--outline-variant, rgba(0,0,0,.08))">
              <span class="crece body-medium" [style.opacity]="yoPuedo(p.id) ? 1 : 0.5">{{ p.descripcion }}</span>
              <st-switch
                [valor]="elegidos().includes(p.id)"
                [etiqueta]="p.descripcion"
                [deshabilitado]="!yoPuedo(p.id)"
                (cambio)="alternarPermiso(p.id, $event)"
              />
            </div>
          }
        </div>
        @if (!esDueno) {
          <p class="body-small secundario" style="margin-top:8px">
            Solo puedes dar o quitar los permisos que tú tienes (los demás aparecen bloqueados).
          </p>
        }
        @if (errorForm(); as e) {
          <p class="error-texto" style="margin-top:8px">{{ e }}</p>
        }
      }
      <ng-container acciones>
        <button type="button" class="boton texto" (click)="aPermisos.set(null)">Cancelar</button>
        <button type="button" class="boton r12" [disabled]="guardando()" (click)="guardarPermisos()">Guardar</button>
      </ng-container>
    </st-dialogo>

    <st-dialogo [abierto]="aCambiar() !== null" titulo="¿Generar código nuevo?" (cerrar)="aCambiar.set(null)">
      @if (aCambiar(); as u) {
        <p class="body-medium">
          El código actual de {{ u.nombre }} dejará de servir y se cerrará su sesión en todos sus dispositivos. Úsalo si lo
          olvidó o si alguien más lo conoce.
        </p>
        @if (errorForm(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
      }
      <ng-container acciones>
        <button type="button" class="boton texto" (click)="aCambiar.set(null)">Cancelar</button>
        <button type="button" class="boton r12" [disabled]="guardando()" (click)="guardarContrasena()">Generar</button>
      </ng-container>
    </st-dialogo>

    <!-- El código recién creado: se lo das al empleado (también se puede ver después en la lista) -->
    <st-dialogo [abierto]="codigoNuevo() !== null" titulo="Código de empleado" [centrado]="true" (cerrar)="codigoNuevo.set(null)">
      @if (codigoNuevo(); as c) {
        <p class="body-medium centrado">{{ c.nombre }} entra en «Ingresar como empleado» con este código:</p>
        <p class="display-small centrado" style="letter-spacing:6px;margin:16px 0">{{ c.codigo }}</p>
        <p class="body-small secundario centrado">Puedes volver a verlo en Usuarios cuando quieras.</p>
      }
      <ng-container acciones>
        <button type="button" class="boton r12" (click)="codigoNuevo.set(null)">Listo</button>
      </ng-container>
    </st-dialogo>
  `,
})
export class EmpresaUsuarios {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly empresa = inject(EmpresaActual).empresa;
  protected readonly datos = signal<ListaUsuariosEmpresa | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly nuevoAbierto = signal(false);
  protected readonly aCambiar = signal<UsuarioEmpresa | null>(null);
  /** Código recién creado o regenerado, para dárselo al empleado. */
  protected readonly codigoNuevo = signal<{ nombre: string; codigo: string } | null>(null);
  /** Empleado cuyo código se está mostrando en la lista. */
  protected readonly verCodigo = signal<number | null>(null);
  protected readonly nombre = signal('');
  protected readonly usuario = signal('');
  protected readonly contrasena = signal('');
  protected readonly errorForm = signal<string | null>(null);
  protected readonly guardando = signal(false);
  private usuarioEditado = false;
  private readonly sesion = inject(SesionService);
  protected readonly miId = this.sesion.usuario()?.id;
  protected readonly esDueno = this.sesion.usuario()?.rol === 'EMPRESA';
  protected readonly aPermisos = signal<UsuarioEmpresa | null>(null);
  protected readonly elegidos = signal<Permiso[]>([]);
  /** Perfiles rápidos: el dueño elige uno y luego ajusta permiso por permiso. */
  protected readonly perfiles: { nombre: string; permisos: Permiso[] }[] = [
    { nombre: 'Caja completa', permisos: ['VENTAS', 'CANJES', 'CLIENTES_REGISTRAR'] },
    { nombre: 'Solo cobra', permisos: ['VENTAS', 'CANJES'] },
    { nombre: 'Mesero', permisos: ['CLIENTES_REGISTRAR', 'VENTAS'] },
    { nombre: 'Solo registra clientes', permisos: ['CLIENTES_REGISTRAR'] },
    {
      nombre: 'Encargado',
      permisos: ['VENTAS', 'CANJES', 'CLIENTES_REGISTRAR', 'CORTE_TODOS', 'ANULAR', 'RECOMPENSAS', 'ESTADISTICAS', 'BITACORA'],
    },
  ];

  constructor() {
    inject(EmpresaActual).cargar();
    this.cargar();
  }

  private cargar() {
    this.api.usuariosEmpresa().subscribe({ next: (d) => this.datos.set(d), error: (e) => this.error.set(mensajeDeError(e)) });
  }

  protected abrirNuevo() {
    this.elegidos.set(['VENTAS', 'CANJES', 'CLIENTES_REGISTRAR'].filter((p) => this.sesion.puede(p as Permiso)) as Permiso[]);
    this.nombre.set('');
    this.usuario.set('');
    this.contrasena.set('');
    this.errorForm.set(null);
    this.usuarioEditado = false;
    this.nuevoAbierto.set(true);
  }

  protected marcarUsuario() {
    this.usuarioEditado = true;
  }

  /** "Juan Pérez" en "Café Aroma" -> "cafearoma.juan" (se puede cambiar). */
  protected sugerirUsuario() {
    if (this.usuarioEditado && this.usuario()) return;
    const limpiar = (t: string) => sinAcentos(t).replace(/[^a-z0-9]/g, '');
    const negocio = limpiar(this.empresa()?.nombre ?? '').slice(0, 12);
    const primerNombre = limpiar(this.nombre().trim().split(/\s+/)[0] ?? '');
    this.usuario.set(negocio && primerNombre ? `${negocio}.${primerNombre}` : primerNombre);
  }

  protected crear() {
    if (this.nombre().trim().length < 3) return this.errorForm.set('Escribe el nombre del empleado');
    this.guardando.set(true);
    this.errorForm.set(null);
    this.api.crearCajero(this.nombre().trim(), this.elegidos()).subscribe({
      next: (u) => {
        this.guardando.set(false);
        this.nuevoAbierto.set(false);
        if (u.codigo) this.codigoNuevo.set({ nombre: u.nombre, codigo: u.codigo });
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeDeError(e));
      },
    });
  }

  protected abrirContrasena(u: UsuarioEmpresa) {
    this.contrasena.set('');
    this.errorForm.set(null);
    this.aCambiar.set(u);
  }

  /** Genera un código nuevo para el empleado (el anterior deja de servir). */
  protected guardarContrasena() {
    const u = this.aCambiar();
    if (!u) return;
    this.guardando.set(true);
    this.errorForm.set(null);
    this.api.editarCajero(u.id, { regenerarCodigo: true }).subscribe({
      next: (res) => {
        this.guardando.set(false);
        this.aCambiar.set(null);
        if (res.codigo) this.codigoNuevo.set({ nombre: res.nombre, codigo: res.codigo });
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeDeError(e));
      },
    });
  }

  protected yoPuedo(p: Permiso) {
    return this.sesion.puede(p);
  }

  /** Igual que User::puedeAdministrar: el dueño a todos; un cajero solo a quien no tenga permisos que él no tiene. */
  protected puedeAdministrar(u: UsuarioEmpresa) {
    return this.esDueno || (u.id !== this.miId && u.permisos.every((p) => this.sesion.puede(p)));
  }

  /** Puede abrir los permisos de alguien si tiene al menos un permiso para dar. */
  protected puedoDarAlgo() {
    return this.esDueno || (this.datos()?.permisosDisponibles ?? []).some((p) => this.sesion.puede(p.id));
  }

  protected abrirPermisos(u: UsuarioEmpresa) {
    this.errorForm.set(null);
    this.elegidos.set([...u.permisos]);
    this.aPermisos.set(u);
  }

  protected esPerfil(permisos: Permiso[]) {
    const e = this.elegidos();
    return e.length === permisos.length && permisos.every((p) => e.includes(p));
  }

  /** Aplica un perfil con lo que yo puedo dar (los permisos que no tengo no se pueden asignar). */
  protected aplicarPerfil(permisos: Permiso[]) {
    this.elegidos.set(permisos.filter((p) => this.sesion.puede(p)));
  }

  /** "Mesero", "Caja completa"... o cuántos permisos tiene si es una combinación propia. */
  protected nombrePerfil(permisos: Permiso[]) {
    const pf = this.perfiles.find((x) => x.permisos.length === permisos.length && x.permisos.every((p) => permisos.includes(p)));
    if (pf) return pf.nombre;
    if (!permisos.length) return 'Sin permisos (solo consulta)';
    return permisos.length === 1 ? '1 permiso' : `${permisos.length} permisos`;
  }

  protected alternarPermiso(p: Permiso, activo: boolean) {
    this.elegidos.set(activo ? [...new Set([...this.elegidos(), p])] : this.elegidos().filter((x) => x !== p));
  }

  protected guardarPermisos() {
    const u = this.aPermisos();
    if (!u) return;
    this.guardando.set(true);
    this.errorForm.set(null);
    this.api.editarCajero(u.id, { permisos: this.elegidos() }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.aPermisos.set(null);
        this.toast.mostrar(`Permisos de ${u.nombre} actualizados · debe volver a entrar`);
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeDeError(e));
      },
    });
  }

  protected cambiarActivo(u: UsuarioEmpresa, activo: boolean) {
    this.api.editarCajero(u.id, { activo }).subscribe({
      next: () => {
        this.toast.mostrar(activo ? `${u.nombre} puede volver a entrar` : `${u.nombre} ya no puede entrar`);
        this.cargar();
      },
      error: (e) => {
        this.toast.mostrar(mensajeDeError(e));
        this.cargar();
      },
    });
  }
}

// ---------------------------------------------------------------- Bitácora (solo dueño)

const ACCIONES_BITACORA: { id: string; etiqueta: string; icono: NombreIcono; color: string }[] = [
  { id: 'COMPRA', etiqueta: 'Compras', icono: 'carrito', color: 'var(--verde)' },
  { id: 'CANJE', etiqueta: 'Canjes', icono: 'regalo', color: 'var(--ambar)' },
  { id: 'DESCUENTO', etiqueta: 'Descuentos', icono: 'recibo', color: 'var(--coral)' },
  { id: 'CLIENTE_REGISTRADO', etiqueta: 'Clientes nuevos', icono: 'agregar', color: 'var(--violeta)' },
  { id: 'CODIGO_INCORRECTO', etiqueta: 'Códigos incorrectos', icono: 'aviso', color: 'var(--coral)' },
  { id: 'ANULACION', etiqueta: 'Anulaciones', icono: 'borrar', color: 'var(--coral)' },
  { id: 'INICIO_SESION', etiqueta: 'Inicios de sesión', icono: 'persona', color: 'var(--primary)' },
  { id: 'RECOMPENSA_CREADA', etiqueta: 'Recompensa creada', icono: 'estrella', color: 'var(--ambar)' },
  { id: 'RECOMPENSA_EDITADA', etiqueta: 'Recompensa editada', icono: 'editar', color: 'var(--ambar)' },
  { id: 'RECOMPENSA_ELIMINADA', etiqueta: 'Recompensa eliminada', icono: 'borrar', color: 'var(--coral)' },
  { id: 'REGLA_CAMBIADA', etiqueta: 'Regla de puntos', icono: 'estrella', color: 'var(--primary)' },
  { id: 'USUARIO_CREADO', etiqueta: 'Usuario creado', icono: 'agregar', color: 'var(--primary)' },
  { id: 'USUARIO_EDITADO', etiqueta: 'Usuario editado', icono: 'editar', color: 'var(--primary)' },
  { id: 'PERMISOS_CAMBIADOS', etiqueta: 'Permisos cambiados', icono: 'ajustes', color: 'var(--violeta)' },
  { id: 'USUARIO_DESACTIVADO', etiqueta: 'Usuario desactivado', icono: 'candado', color: 'var(--coral)' },
  { id: 'USUARIO_ACTIVADO', etiqueta: 'Usuario activado', icono: 'check', color: 'var(--verde)' },
];

/** Quién hizo qué y cuándo en el negocio; con filtros por usuario, tipo de acción y fecha. */
@Component({
  selector: 'st-empresa-bitacora',
  imports: [BotonVolver, Icono, Cargando, EstadoVacio, FechaHoraPipe],
  template: `
    <div class="pantalla">
      <header class="encabezado">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">Bitácora</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">
          Todo lo que pasa en tu negocio{{ dias() ? ' · últimos ' + dias() + ' días' : '' }}
        </p>
      </header>

      <div class="col gap-12 px-20" style="margin-top:16px">
        <div class="fila gap-12">
          <select class="filtro" [value]="usuarioId()" (change)="usuarioId.set($any($event.target).value); recargar()">
            <option value="">Todos los usuarios</option>
            @for (u of usuarios(); track u.id) {
              <option [value]="u.id">{{ u.nombre }}{{ u.rol === 'EMPRESA' ? ' (dueño)' : '' }}</option>
            }
          </select>
          <select class="filtro" [value]="accion()" (change)="accion.set($any($event.target).value); recargar()">
            <option value="">Todas las acciones</option>
            @for (a of acciones; track a.id) {
              <option [value]="a.id">{{ a.etiqueta }}</option>
            }
          </select>
        </div>
        <label>
          <span class="label-medium secundario">Desde</span>
          <input type="date" class="filtro" style="margin-top:4px" [value]="desde()" (change)="desde.set($any($event.target).value); recargar()" />
        </label>
      </div>

      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (registros(); as lista) {
        <div class="espacio-12"></div>
        @for (r of lista; track r.id) {
          <div class="lista-item">
            <div class="tarjeta p14 fila gap-12" style="align-items:flex-start">
              <span
                [style.color]="info(r.accion).color"
                [style.background]="'color-mix(in srgb, ' + info(r.accion).color + ' 15%, transparent)'"
                style="width:38px;height:38px;border-radius:50%;display:grid;place-items:center;flex:none"
              >
                <st-icono [nombre]="info(r.accion).icono" [tam]="20" />
              </span>
              <div class="crece" style="min-width:0">
                <p class="body-medium" style="overflow-wrap:anywhere">{{ r.descripcion }}</p>
                <p class="label-small secundario">{{ r.usuario }} · {{ r.fecha | fechaHora }}</p>
              </div>
            </div>
          </div>
        } @empty {
          <st-estado-vacio icono="lista" titulo="Sin registros" mensaje="No hay movimientos con esos filtros." />
        }
        @if (hayMas()) {
          <div class="px-20"><button type="button" class="boton texto" [disabled]="cargando()" (click)="masRegistros()">Ver más</button></div>
        }
        <div class="espacio-20"></div>
      } @else {
        <st-cargando />
      }
    </div>
  `,
  styles: `
    .filtro {
      display: block;
      width: 100%;
      padding: 12px;
      border-radius: 12px;
      border: 1px solid var(--outline);
      background: var(--surface);
      color: var(--on-surface);
      font: inherit;
    }
  `,
})
export class EmpresaBitacora {
  private readonly api = inject(ApiService);
  protected readonly acciones = ACCIONES_BITACORA;
  protected readonly usuarios = signal<UsuarioEmpresa[]>([]);
  protected readonly usuarioId = signal('');
  protected readonly accion = signal('');
  protected readonly desde = signal('');
  protected readonly registros = signal<RegistroBitacora[] | null>(null);
  protected readonly hayMas = signal(false);
  protected readonly dias = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly cargando = signal(false);
  private pagina = 1;

  constructor() {
    this.api.usuariosEmpresa().subscribe({ next: (d) => this.usuarios.set(d.usuarios), error: () => undefined });
    this.recargar();
  }

  protected info(accion: string) {
    return ACCIONES_BITACORA.find((a) => a.id === accion) ?? { id: accion, etiqueta: accion, icono: 'info' as NombreIcono, color: 'var(--primary)' };
  }

  protected recargar() {
    this.pagina = 1;
    this.registros.set(null);
    this.pedir();
  }

  protected masRegistros() {
    this.pagina++;
    this.pedir();
  }

  private pedir() {
    this.cargando.set(true);
    this.error.set(null);
    this.api
      .bitacora({ usuario: this.usuarioId(), accion: this.accion(), desde: this.desde(), pagina: String(this.pagina) })
      .subscribe({
        next: (r) => {
          this.cargando.set(false);
          this.registros.set(this.pagina === 1 ? r.registros : [...(this.registros() ?? []), ...r.registros]);
          this.hayMas.set(r.hayMas);
          this.dias.set(r.diasDisponibles);
        },
        error: (e) => {
          this.cargando.set(false);
          this.error.set(mensajeDeError(e));
        },
      });
  }
}
