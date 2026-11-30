/** Camino del ADMINISTRADOR de Starly (AdminApp.kt / AdminPantallas.kt): altas con pago y suscripciones. */
import { Component, Injectable, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { mensajeDeError } from '../core/auth';
import { esCorreoValido, formatearDinero, formatearPuntos, generarPassword, gradienteEmpresa, vigenciaDeUnMes } from '../core/formato';
import {
  EmpresaAdmin,
  EstadisticasAdmin,
  METODOS_PAGO,
  MetodoPagoId,
  Novedad,
  PLANES,
  Pago,
  PlanId,
  planDesde,
} from '../core/modelos';
import { SesionService } from '../core/sesion.service';
import { ToastService } from '../core/toast.service';
import {
  Avatar,
  BotonVolver,
  Campo,
  Cargando,
  DineroPipe,
  Dialogo,
  EstadoVacio,
  FechaHoraPipe,
  FechaPipe,
  Icono,
  ItemNavegacion,
} from '../ui/componentes';
import { Perfil } from './comun';

export const PESTANAS_ADMIN: ItemNavegacion[] = [
  { ruta: '/admin', etiqueta: 'Panel', icono: 'home' },
  { ruta: '/admin/empresas', etiqueta: 'Empresas', icono: 'lista' },
  { ruta: '/admin/perfil', etiqueta: 'Perfil', icono: 'persona' },
];

/** Colores de marca que se le pueden asignar a una empresa nueva. */
const COLORES_MARCA = ['#8D5B4C', '#E85D3A', '#1F9E89', '#5B3DF5', '#D6336C', '#1C7ED6', '#2B2D42'];

/** Credenciales de la empresa recién creada: se muestran una sola vez en su ficha. */
@Injectable({ providedIn: 'root' })
export class CredencialesNuevas {
  readonly valor = signal<{ empresaId: number; email: string; password: string } | null>(null);
}

// ---------------------------------------------------------------- Etiqueta de estado

@Component({
  selector: 'st-etiqueta-estado',
  template: `<span class="pildora chica label-medium" [style.background]="estilo().fondo" [style.color]="estilo().color">{{
    estilo().texto
  }}</span>`,
})
export class EtiquetaEstado {
  readonly e = input.required<EmpresaAdmin>();
  readonly sobreOscuro = input(false);
  protected readonly estilo = computed(() => {
    const e = this.e();
    if (e.estado === 'SUSPENDIDA') return { texto: 'Suspendida', fondo: 'var(--texto-secundario)', color: '#fff' };
    if (e.estado === 'VENCIDA') return { texto: 'Vencida', fondo: 'var(--coral)', color: '#fff' };
    if (e.diasRestantes <= 7) return { texto: `Vence en ${e.diasRestantes} d`, fondo: 'var(--ambar)', color: 'var(--texto-oscuro)' };
    return {
      texto: 'Activa',
      fondo: this.sobreOscuro() ? '#fff' : 'color-mix(in srgb, var(--verde) 15%, transparent)',
      color: 'var(--verde)',
    };
  });
}

// ---------------------------------------------------------------- Fila de empresa

@Component({
  selector: 'st-fila-empresa',
  imports: [Avatar, EtiquetaEstado, RouterLink],
  template: `<a class="tarjeta p14 fila gap-12" [routerLink]="['/admin/empresas', e().empresa.id]">
    <st-avatar [texto]="e().empresa.nombre" [tam]="44" [fondo]="e().empresa.color" />
    <div class="crece">
      <p class="title-small elipsis">{{ e().empresa.nombre }}</p>
      <p class="body-small secundario elipsis">
        {{ e().empresa.categoria }} · Plan {{ e().empresa.plan }} · {{ e().clientes }} clientes
      </p>
    </div>
    <st-etiqueta-estado [e]="e()" />
  </a>`,
  host: { class: 'lista-item', style: 'display:block' },
})
export class FilaEmpresa {
  readonly e = input.required<EmpresaAdmin>();
}

// ---------------------------------------------------------------- Panel

@Component({
  selector: 'st-admin-panel',
  imports: [Icono, Cargando, EstadoVacio, FilaEmpresa, RouterLink],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado admin">
        <p class="body-medium blanco-suave">Administración</p>
        <h1 class="headline-medium">Starly</h1>
        <div class="fila gap-10" style="margin-top:20px">
          <div class="caja-dato tenue"><p class="valor">{{ stats()?.empresasActivas ?? '–' }}</p><p class="etiqueta">Empresas activas</p></div>
          <div class="caja-dato tenue"><p class="valor">{{ stats()?.empresasVencidas ?? '–' }}</p><p class="etiqueta">Vencidas o suspendidas</p></div>
        </div>
        <div class="fila gap-10" style="margin-top:10px">
          <div class="caja-dato tenue"><p class="valor">{{ clientes() }}</p><p class="etiqueta">Clientes en Starly</p></div>
          <div class="caja-dato tenue"><p class="valor">{{ ingresos() }}</p><p class="etiqueta">Ingresos del mes</p></div>
        </div>
        <div class="espacio-4"></div>
      </header>

      <div class="px-20" style="margin-top:20px">
        <a class="boton grande" routerLink="/admin/empresas/nueva"><st-icono nombre="agregar" /> Dar de alta una empresa</a>
        <a class="boton contorno" style="width:100%;height:52px;margin-top:10px" routerLink="/admin/novedades">
          <st-icono nombre="megafono" /> Publicar una novedad
        </a>
      </div>

      <h2 class="titulo-seccion">Requieren atención</h2>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (atencion(); as lista) {
        @for (e of lista; track e.empresa.id) {
          <st-fila-empresa [e]="e" />
        } @empty {
          <st-estado-vacio icono="check" titulo="Todo al corriente" mensaje="Ninguna empresa tiene la suscripción vencida o por vencer." />
        }
      } @else {
        <st-cargando />
      }
    </div>
  `,
})
export class AdminPanel {
  protected readonly stats = signal<EstadisticasAdmin | null>(null);
  protected readonly empresas = signal<EmpresaAdmin[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly atencion = computed(
    () => this.empresas()?.filter((e) => e.estado !== 'ACTIVA' || e.diasRestantes <= 7) ?? null,
  );
  protected readonly clientes = computed(() => (this.stats() ? formatearPuntos(this.stats()!.clientes) : '–'));
  protected readonly ingresos = computed(() => (this.stats() ? formatearDinero(this.stats()!.ingresosMes) : '–'));

  constructor() {
    const api = inject(ApiService);
    forkJoin({ stats: api.estadisticasAdmin(), empresas: api.empresasAdmin() }).subscribe({
      next: ({ stats, empresas }) => {
        this.stats.set(stats);
        this.empresas.set(empresas);
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}

// ---------------------------------------------------------------- Novedades (campanita)

/** El administrador publica avisos que llegan a la campanita de clientes, restaurantes o todos. */
@Component({
  selector: 'st-admin-novedades',
  imports: [BotonVolver, Campo, Cargando, EstadoVacio, Icono, FechaHoraPipe],
  template: `
    <div class="pantalla">
      <header class="encabezado admin">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">Novedades</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Llegan a la campanita de los usuarios que elijas</p>
      </header>

      <form class="pila" (submit)="$event.preventDefault(); publicar()">
        <st-campo [(valor)]="titulo" etiqueta="Título" placeholder="Ej. Nuevo: pestaña Ventas" />
        <st-campo [(valor)]="mensaje" etiqueta="Mensaje" [multilinea]="true" />
        <p class="title-small">¿Para quién?</p>
        <div class="chips">
          @for (o of opciones; track o.id) {
            <button type="button" class="chip" [class.activo]="para() === o.id" [attr.aria-pressed]="para() === o.id" (click)="para.set(o.id)">
              @if (para() === o.id) {
                <st-icono nombre="check" [tam]="18" />
              }
              {{ o.etiqueta }}
            </button>
          }
        </div>
        @if (error(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
        <button type="submit" class="boton grande" [disabled]="publicando()">
          @if (publicando()) {
            <span class="spinner chico"></span>
          } @else {
            <st-icono nombre="megafono" /> Publicar
          }
        </button>
      </form>

      <h2 class="titulo-seccion">Publicadas</h2>
      @if (lista(); as l) {
        @for (n of l; track n.id) {
          <div class="lista-item-6">
            <div class="tarjeta r16 p14">
              <p class="title-small">{{ n.titulo }}</p>
              <p class="body-small secundario" style="margin-top:2px">{{ n.mensaje }}</p>
              <p class="label-small secundario" style="margin-top:6px">{{ etiquetaPara(n.para) }} · {{ n.fecha | fechaHora }}</p>
            </div>
          </div>
        } @empty {
          <st-estado-vacio icono="megafono" titulo="Aún no hay novedades" mensaje="Lo que publiques aparecerá aquí y en la campanita." />
        }
      } @else {
        <st-cargando />
      }
    </div>
  `,
})
export class AdminNovedades {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly titulo = signal('');
  protected readonly mensaje = signal('');
  protected readonly para = signal<Novedad['para']>('TODOS');
  protected readonly error = signal<string | null>(null);
  protected readonly publicando = signal(false);
  protected readonly lista = signal<Novedad[] | null>(null);
  protected readonly opciones: { id: Novedad['para']; etiqueta: string }[] = [
    { id: 'TODOS', etiqueta: 'Todos' },
    { id: 'CLIENTE', etiqueta: 'Clientes' },
    { id: 'EMPRESA', etiqueta: 'Restaurantes' },
  ];

  constructor() {
    this.cargar();
  }

  private cargar() {
    this.api.novedadesAdmin().subscribe({ next: (l) => this.lista.set(l), error: () => this.lista.set([]) });
  }

  protected etiquetaPara(p: Novedad['para']) {
    return p === 'CLIENTE' ? 'Para clientes' : p === 'EMPRESA' ? 'Para restaurantes' : 'Para todos';
  }

  protected publicar() {
    if (!this.titulo().trim()) return this.error.set('Escribe un título');
    if (!this.mensaje().trim()) return this.error.set('Escribe el mensaje');
    this.publicando.set(true);
    this.error.set(null);
    this.api.publicarNovedad(this.titulo().trim(), this.mensaje().trim(), this.para()).subscribe({
      next: () => {
        this.toast.mostrar('Novedad publicada');
        this.titulo.set('');
        this.mensaje.set('');
        this.publicando.set(false);
        this.cargar();
      },
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.publicando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Lista de empresas

@Component({
  selector: 'st-admin-empresas',
  imports: [Campo, Icono, Cargando, EstadoVacio, FilaEmpresa, RouterLink],
  template: `
    <div class="pantalla con-barra con-fab">
      <header class="encabezado admin">
        <h1 class="headline-medium">Empresas</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">
          {{ empresas() ? empresas()!.length + ' negocios suscritos a Starly' : 'Negocios suscritos' }}
        </p>
      </header>
      <div style="padding:16px 20px 8px">
        <st-campo [(valor)]="busqueda" etiqueta="Buscar por nombre o correo" icono="buscar" />
      </div>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      } @else if (filtradas(); as lista) {
        @for (e of lista; track e.empresa.id) {
          <st-fila-empresa [e]="e" />
        } @empty {
          <st-estado-vacio icono="carrito" titulo="Sin empresas" mensaje="Da de alta la primera empresa con su pago." />
        }
      } @else {
        <st-cargando />
      }
    </div>
    <a class="fab" routerLink="/admin/empresas/nueva"><st-icono nombre="agregar" /> Alta</a>
  `,
})
export class AdminEmpresas {
  protected readonly empresas = signal<EmpresaAdmin[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busqueda = signal('');
  protected readonly filtradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    return (
      this.empresas()?.filter((e) => !q || e.empresa.nombre.toLowerCase().includes(q) || (e.email ?? '').toLowerCase().includes(q)) ??
      null
    );
  });

  constructor() {
    inject(ApiService)
      .empresasAdmin()
      .subscribe({
        next: (e) => this.empresas.set(e),
        error: (e) => this.error.set(mensajeDeError(e)),
      });
  }
}

// ---------------------------------------------------------------- Alta de empresa

@Component({
  selector: 'st-admin-alta',
  imports: [BotonVolver, Campo, Icono, DineroPipe],
  template: `
    <div class="pantalla">
      <header class="encabezado admin">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">Alta de empresa</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">
          La cuenta se crea solo después de registrar el pago de la suscripción
        </p>
      </header>

      <form class="pila" (submit)="$event.preventDefault(); darDeAlta()">
        <!-- 1. Negocio -->
        <div class="fila gap-10" style="margin-top:6px">
          <span class="paso">1</span><span class="title-medium">Datos del negocio</span>
        </div>
        <st-campo [(valor)]="nombre" etiqueta="Nombre del negocio" placeholder="Ej. Tacos El Güero" />
        <st-campo [(valor)]="categoria" etiqueta="Categoría" placeholder="Ej. Taquería, Cafetería…" />
        <p class="title-small">Color de marca</p>
        <div class="fila gap-10" style="flex-wrap:wrap">
          @for (c of colores; track c) {
            <button
              type="button"
              [attr.aria-label]="'Color ' + c"
              [style.background]="c"
              [style.outline]="c === color() ? '3px solid var(--on-background)' : 'none'"
              style="width:36px;height:36px;border-radius:50%;border:0;display:grid;place-items:center;color:#fff;cursor:pointer;outline-offset:-3px"
              (click)="color.set(c)"
            >
              @if (c === color()) {
                <st-icono nombre="check" [tam]="18" />
              }
            </button>
          }
        </div>

        <!-- 2. Plan -->
        <div class="fila gap-10" style="margin-top:6px"><span class="paso">2</span><span class="title-medium">Plan de suscripción</span></div>
        <div class="rejilla-2">
          @for (p of planes; track p.id) {
            <button
              type="button"
              class="tarjeta p14"
              [style.background]="plan() === p.id ? 'var(--primary-container)' : 'var(--surface)'"
              [style.border]="plan() === p.id ? '2px solid var(--primary)' : '1px solid var(--outline)'"
              (click)="plan.set(p.id)"
            >
              <p class="title-medium">{{ p.etiqueta }}</p>
              <p class="title-small primario">{{ p.precioMensual | dinero }}</p>
              <p class="label-small secundario">al mes</p>
              <div class="espacio-8"></div>
              @for (b of p.beneficios; track b) {
                <p class="body-small secundario">• {{ b }}</p>
              }
            </button>
          }
        </div>

        <!-- 3. Acceso -->
        <div class="fila gap-10" style="margin-top:6px"><span class="paso">3</span><span class="title-medium">Acceso del restaurante</span></div>
        <st-campo [(valor)]="email" etiqueta="Correo de acceso" icono="correo" tipo="email" modo="email" />
        <div class="fila gap-8">
          <st-campo class="crece" [(valor)]="password" etiqueta="Contraseña temporal" icono="candado" />
          <button type="button" class="boton-icono" aria-label="Generar otra" (click)="password.set(generar())">
            <st-icono nombre="recargar" />
          </button>
        </div>

        <!-- 4. Pago -->
        <div class="fila gap-10" style="margin-top:6px"><span class="paso">4</span><span class="title-medium">Pago de la suscripción</span></div>
        <div class="tarjeta p16 col gap-12">
          <div class="fila">
            <div class="crece">
              <p class="body-small secundario">Total a cobrar</p>
              <p class="body-small secundario">Plan {{ planActual().etiqueta }} · 1 mes</p>
            </div>
            <p class="title-large primario">{{ planActual().precioMensual | dinero }}</p>
          </div>
          <div class="fila gap-10" style="border-radius:12px;background:var(--primary-container);color:var(--on-primary-container);padding:12px">
            <st-icono nombre="calendario" class="primario" />
            <div>
              <p class="label-medium">Vigencia de la suscripción</p>
              <p class="title-small">Del {{ vigencia[0] }} al {{ vigencia[1] }}</p>
            </div>
          </div>
          <p class="title-small">Método de pago</p>
          <div class="chips">
            @for (m of metodos; track m.id) {
              <button type="button" class="chip" [class.activo]="metodo() === m.id" (click)="metodo.set(m.id)">
                @if (metodo() === m.id) {
                  <st-icono nombre="check" [tam]="18" />
                }
                {{ m.etiqueta }}
              </button>
            }
          </div>
          <st-campo [(valor)]="referencia" etiqueta="Referencia o folio (opcional)" />
          <label class="fila" style="cursor:pointer;border-radius:12px">
            <input type="checkbox" class="casilla" [checked]="pagoConfirmado()" (change)="pagoConfirmado.set(!pagoConfirmado()); error.set(null)" />
            <span class="body-medium">Confirmo que recibí el pago de {{ planActual().precioMensual | dinero }}</span>
          </label>
        </div>

        @if (error(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
        <button type="submit" class="boton grande" [disabled]="!pagoConfirmado() || guardando()">
          <st-icono nombre="check" /> Dar de alta empresa
        </button>
        @if (!pagoConfirmado()) {
          <p class="body-small secundario">El botón se activa cuando confirmas el pago.</p>
        }
      </form>
    </div>
  `,
  styles: `
    .paso {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--primary);
      color: var(--on-primary);
      font-size: 14px;
      font-weight: 600;
    }
  `,
})
export class AdminAlta {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly credenciales = inject(CredencialesNuevas);

  protected readonly colores = COLORES_MARCA;
  protected readonly planes = PLANES;
  protected readonly metodos = METODOS_PAGO;
  protected readonly vigencia = vigenciaDeUnMes();
  protected readonly generar = generarPassword;

  protected readonly nombre = signal('');
  protected readonly categoria = signal('');
  protected readonly color = signal(COLORES_MARCA[0]);
  protected readonly plan = signal<PlanId>('PREMIUM');
  protected readonly email = signal('');
  protected readonly password = signal(generarPassword());
  protected readonly metodo = signal<MetodoPagoId>('TRANSFERENCIA');
  protected readonly referencia = signal('');
  protected readonly pagoConfirmado = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly planActual = computed(() => PLANES.find((p) => p.id === this.plan())!);

  protected darDeAlta() {
    const error = !this.nombre().trim()
      ? 'Escribe el nombre del negocio'
      : !this.categoria().trim()
        ? 'Escribe la categoría'
        : !esCorreoValido(this.email())
          ? 'Escribe un correo de acceso válido'
          : this.password().length < 6
            ? 'La contraseña temporal debe tener al menos 6 caracteres'
            : !this.pagoConfirmado()
              ? 'Primero confirma el pago de la suscripción'
              : null;
    this.error.set(error);
    if (error) return;

    this.guardando.set(true);
    const email = this.email().trim();
    this.api
      .altaEmpresa({
        nombre: this.nombre().trim(),
        categoria: this.categoria().trim(),
        color: this.color(),
        plan: this.plan(),
        email,
        password: this.password(),
        metodoPago: this.metodo(),
        referencia: this.referencia().trim(),
      })
      .subscribe({
        next: ({ empresaId }) => {
          this.credenciales.valor.set({ empresaId, email, password: this.password() });
          this.toast.mostrar(`${this.nombre().trim()} dada de alta con el plan ${this.planActual().etiqueta}`);
          this.router.navigate(['/admin/empresas', empresaId], { replaceUrl: true });
        },
        error: (e) => {
          this.error.set(mensajeDeError(e));
          this.guardando.set(false);
        },
      });
  }
}

// ---------------------------------------------------------------- Detalle de empresa

@Component({
  selector: 'st-admin-empresa',
  imports: [BotonVolver, Avatar, Icono, Campo, Cargando, EstadoVacio, EtiquetaEstado, Dialogo, DineroPipe, FechaPipe, FechaHoraPipe],
  template: `
    @if (empresa(); as e) {
      <div class="pantalla">
        <header class="encabezado" [style.background]="gradiente(e.empresa.color)">
          <st-boton-volver />
          <div class="fila gap-14" style="margin-top:12px">
            <st-avatar [texto]="e.empresa.nombre" [tam]="60" />
            <div class="crece">
              <p class="title-large">{{ e.empresa.nombre }}</p>
              <p class="body-small blanco-suave">{{ e.empresa.categoria }}</p>
            </div>
            <st-etiqueta-estado [e]="e" [sobreOscuro]="true" />
          </div>
          <div class="fila gap-10" style="margin-top:20px">
            <div class="caja-dato tenue" style="flex:1">
              <p class="valor compacto">\${{ plan().precioMensual }}/mes</p>
              <p class="etiqueta">Plan {{ plan().etiqueta }}</p>
            </div>
            <div class="caja-dato tenue" style="flex:1.1">
              <p class="valor compacto">{{ e.pagadoHasta | fecha }}</p>
              <p class="etiqueta">{{ e.estado === 'VENCIDA' ? 'Venció el' : 'Pagado hasta' }}</p>
            </div>
            <div class="caja-dato tenue" style="flex:0.7">
              <p class="valor compacto">{{ e.clientes }}</p>
              <p class="etiqueta">Clientes</p>
            </div>
          </div>
        </header>

        <div class="col gap-10 px-20" style="margin-top:20px">
          @if (e.estado !== 'ACTIVA') {
            <div class="tarjeta r16 p16 fila gap-12" style="align-items:flex-start;background:color-mix(in srgb, var(--coral) 12%, transparent)">
              <st-icono nombre="aviso" class="coral" />
              <p class="body-small">
                {{
                  e.estado === 'SUSPENDIDA'
                    ? 'Empresa suspendida: no puede iniciar sesión. Reactívala o registra un pago.'
                    : 'Suscripción vencida: el restaurante no puede iniciar sesión hasta que se registre un pago.'
                }}
              </p>
            </div>
          }
          <div class="tarjeta r16 p16 fila gap-12">
            <st-icono nombre="correo" class="primario" />
            <div class="crece">
              <p class="label-medium secundario">Correo de acceso</p>
              <p class="body-large" style="overflow-wrap:anywhere">{{ e.email ?? 'Sin cuenta de acceso' }}</p>
            </div>
          </div>
          <button type="button" class="boton mediano" (click)="mostrarPago.set(true)"><st-icono nombre="agregar" /> Registrar pago (+1 mes)</button>
          @if (e.estado === 'SUSPENDIDA') {
            <button type="button" class="boton contorno verde-borde" style="width:100%;height:52px" (click)="cambiarSuspension(false)">
              Reactivar empresa
            </button>
          } @else {
            <button type="button" class="boton contorno coral-borde" style="width:100%;height:52px" (click)="confirmarSuspension.set(true)">
              Suspender empresa
            </button>
          }
        </div>

        <h2 class="titulo-seccion">Historial de pagos</h2>
        @for (p of pagos(); track p.id) {
          <div class="lista-item">
            <div class="tarjeta p14 fila gap-12">
              <span
                class="title-medium verde"
                style="width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb, var(--verde) 15%, transparent)"
                >$</span
              >
              <div class="crece">
                <p class="title-small">{{ p.metodo }}{{ p.referencia ? ' · ' + p.referencia : '' }}</p>
                <p class="body-small secundario">Cubre hasta {{ p.cubreHasta | fecha }}</p>
                <p class="label-small secundario">{{ p.fecha | fechaHora }}</p>
              </div>
              <span class="title-small verde">{{ p.monto | dinero }}</span>
            </div>
          </div>
        } @empty {
          <st-estado-vacio icono="info" titulo="Sin pagos" mensaje="Aún no hay pagos registrados." />
        }
      </div>

      <!-- Registrar pago -->
      <st-dialogo [abierto]="mostrarPago()" titulo="Registrar pago" (cerrar)="mostrarPago.set(false)">
        <div class="col gap-12" style="color:var(--on-surface)">
          <p>Plan {{ plan().etiqueta }}: {{ plan().precioMensual | dinero }} por 1 mes más.</p>
          <div class="chips">
            @for (m of metodos; track m.id) {
              <button type="button" class="chip" [class.activo]="metodo() === m.id" (click)="metodo.set(m.id)">{{ m.etiqueta }}</button>
            }
          </div>
          <st-campo [(valor)]="referencia" etiqueta="Referencia (opcional)" />
        </div>
        <ng-container acciones>
          <button type="button" class="boton texto" (click)="mostrarPago.set(false)">Cancelar</button>
          <button type="button" class="boton" [disabled]="ocupado()" (click)="registrarPago()">Confirmar pago</button>
        </ng-container>
      </st-dialogo>

      <!-- Confirmar suspensión -->
      <st-dialogo [abierto]="confirmarSuspension()" [titulo]="'¿Suspender ' + e.empresa.nombre + '?'" (cerrar)="confirmarSuspension.set(false)">
        El restaurante no podrá iniciar sesión hasta que lo reactives. Sus clientes conservan sus puntos.
        <ng-container acciones>
          <button type="button" class="boton texto" (click)="confirmarSuspension.set(false)">Cancelar</button>
          <button type="button" class="boton coral" (click)="confirmarSuspension.set(false); cambiarSuspension(true)">Suspender</button>
        </ng-container>
      </st-dialogo>

      <!-- Credenciales recién creadas (una sola vez) -->
      <st-dialogo [abierto]="credenciales() !== null" titulo="Empresa dada de alta" [centrado]="true" [descartable]="false">
        <div icono class="dialogo-icono"><st-icono nombre="check" /></div>
        <p>Entrega estos datos de acceso al restaurante. La contraseña no se volverá a mostrar.</p>
        <div class="mono" style="margin-top:8px;padding:12px;border-radius:12px;background:var(--surface-variant);color:var(--on-surface)">
          <p>Correo: {{ credenciales()?.email }}</p>
          <p>Contraseña: {{ credenciales()?.password }}</p>
        </div>
        <ng-container acciones>
          <button type="button" class="boton" (click)="credencialesVistas()">Listo, ya los anoté</button>
        </ng-container>
      </st-dialogo>
    } @else if (error(); as e) {
      <div class="pantalla">
        <header class="encabezado admin"><st-boton-volver /></header>
        <st-estado-vacio icono="aviso" titulo="No se pudo cargar" [mensaje]="e" />
      </div>
    } @else {
      <st-cargando style="min-height:100dvh" />
    }
  `,
})
export class AdminEmpresa {
  readonly id = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly nuevas = inject(CredencialesNuevas);

  protected readonly empresa = signal<EmpresaAdmin | null>(null);
  protected readonly pagos = signal<Pago[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly mostrarPago = signal(false);
  protected readonly confirmarSuspension = signal(false);
  protected readonly metodo = signal<MetodoPagoId>('TRANSFERENCIA');
  protected readonly referencia = signal('');
  protected readonly ocupado = signal(false);
  protected readonly metodos = METODOS_PAGO;
  protected readonly gradiente = gradienteEmpresa;
  protected readonly plan = computed(() => planDesde(this.empresa()?.empresa.plan ?? ''));
  protected readonly credenciales = computed(() => {
    const c = this.nuevas.valor();
    return c && c.empresaId === Number(this.id()) ? c : null;
  });

  ngOnInit() {
    this.cargar();
  }

  private cargar() {
    const id = Number(this.id());
    forkJoin({ empresa: this.api.empresaAdmin(id), pagos: this.api.pagosEmpresa(id) }).subscribe({
      next: ({ empresa, pagos }) => {
        this.empresa.set(empresa);
        this.pagos.set(pagos);
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected registrarPago() {
    this.ocupado.set(true);
    this.api.registrarPago(Number(this.id()), this.metodo(), this.referencia().trim()).subscribe({
      next: (r) => {
        this.toast.mostrar(r.message);
        this.mostrarPago.set(false);
        this.referencia.set('');
        this.ocupado.set(false);
        this.cargar();
      },
      error: (e) => {
        this.toast.mostrar(mensajeDeError(e));
        this.ocupado.set(false);
      },
    });
  }

  protected cambiarSuspension(suspendida: boolean) {
    this.api.cambiarSuspension(Number(this.id()), suspendida).subscribe({
      next: (r) => {
        this.toast.mostrar(r.message);
        this.cargar();
      },
      error: (e) => this.toast.mostrar(mensajeDeError(e)),
    });
  }

  protected credencialesVistas() {
    this.nuevas.valor.set(null);
  }
}

// ---------------------------------------------------------------- Perfil

@Component({
  selector: 'st-admin-perfil',
  imports: [Perfil],
  template: `<st-perfil [nombre]="u.nombre" [email]="u.email" etiqueta="Administrador" [datos]="datos" />`,
})
export class AdminPerfil {
  protected readonly u = inject(SesionService).usuario()!;
  protected readonly datos: [string, string][] = [
    ['Correo', this.u.email ?? '—'],
    ['Tipo de cuenta', 'Administrador Starly'],
  ];
}
