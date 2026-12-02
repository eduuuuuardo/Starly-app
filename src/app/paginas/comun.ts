/** Pantallas compartidas: login, activar cuenta, perfil y el contenedor de cada tipo de cuenta. */
import { Component, Injectable, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map, timer } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiService } from '../core/api.service';
import { mensajeDeError } from '../core/auth';
import { Notificacion, RespuestaLogin } from '../core/modelos';
import { VERSION_WEB } from '../core/version';
import { SesionService } from '../core/sesion.service';
import { ToastService } from '../core/toast.service';
import {
  Avatar,
  BarraNavegacion,
  BotonVolver,
  Campo,
  Cargando,
  Dialogo,
  EstadoVacio,
  Icono,
  ItemNavegacion,
  Logo,
  TarjetaInfo,
} from '../ui/componentes';
import { NombreIcono } from '../ui/iconos';

// ---------------------------------------------------------------- Contenedor con barra inferior (ClienteApp/EmpresaApp/AdminApp)

@Component({
  selector: 'st-contenedor-rol',
  imports: [RouterOutlet, BarraNavegacion],
  template: `
    <router-outlet />
    @if (mostrarBarra()) {
      <st-barra-navegacion [items]="pestanas()" />
    }
  `,
})
export class ContenedorRol {
  /** Pestañas, desde la propiedad data de la ruta. */
  readonly items = input.required<ItemNavegacion[]>();
  /** Pestañas para el cajero (si la ruta las define). */
  readonly itemsCajero = input<ItemNavegacion[] | null>(null);
  private readonly sesion = inject(SesionService);
  private readonly rol = this.sesion.usuario()?.rol;
  protected readonly pestanas = computed(() =>
    ((this.rol === 'CAJERO' && this.itemsCajero()) || this.items()).filter((i) => !i.permiso || this.sesion.puede(i.permiso)),
  );
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /** La barra solo se ve en las pestañas, no en pantallas de detalle (igual que en Kotlin). */
  protected readonly mostrarBarra = computed(() => {
    const ruta = this.url().split(/[?#]/)[0];
    return this.pestanas().some((i) => i.ruta === ruta);
  });
}

// ---------------------------------------------------------------- Login (LoginScreen.kt)

@Component({
  selector: 'st-login',
  imports: [Campo, Logo, Icono, RouterLink],
  template: `
    <div class="pantalla">
      <header
        class="col"
        style="align-items:center;background:var(--gradiente-principal);border-radius:0 0 40px 40px;padding:calc(40px + env(safe-area-inset-top)) 24px 88px;color:#fff"
      >
        <div style="width:84px;height:84px;border-radius:26px;background:#fff;display:grid;place-items:center">
          <st-logo [tam]="52" />
        </div>
        <h1 class="headline-medium" style="margin-top:16px">Starly</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Acumula puntos. Canjea recompensas.</p>
      </header>

      <form class="tarjeta r28 e8 p24" style="width:auto;margin:-56px 20px 0;position:relative" (submit)="$event.preventDefault(); entrar()">
        <h2 class="title-large">Iniciar sesión</h2>
        <p class="body-small secundario">Clientes con su teléfono; negocios con su correo</p>
        <div class="espacio-20"></div>
        <st-campo [(valor)]="email" etiqueta="Teléfono o correo" icono="persona" autocompletar="username" />
        <div class="espacio-12"></div>
        <st-campo [(valor)]="password" etiqueta="Contraseña" icono="candado" tipo="password" autocompletar="current-password" />
        @if (error(); as e) {
          <p class="error-texto" style="margin-top:10px">{{ e }}</p>
        }
        <div class="espacio-20"></div>
        <button type="submit" class="boton grande" [disabled]="cargando()">
          @if (cargando()) {
            <span class="spinner chico"></span>
          } @else {
            Entrar
          }
        </button>
      </form>

      <section class="px-20" style="margin-top:24px">
        <a class="boton contorno" style="width:100%;height:52px" routerLink="/empleado">
          <st-icono nombre="recibo" /> Ingresar como empleado
        </a>
        <div class="fila" style="justify-content:center;margin-top:16px;flex-wrap:wrap">
          <span class="body-medium secundario">¿Un restaurante te registró?</span>
          <a class="boton texto" routerLink="/activar">Activa tu cuenta</a>
        </div>
      </section>
    </div>
  `,
})
export class LoginPagina {
  private readonly api = inject(ApiService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected entrar() {
    if (!this.email().trim() || !this.password()) {
      this.error.set('Escribe tu teléfono o correo y tu contraseña');
      return;
    }
    this.cargando.set(true);
    this.error.set(null);
    this.api.login(this.email().trim(), this.password()).subscribe({
      next: (r) => entrarCon(r, this.sesion, this.router),
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.cargando.set(false);
      },
    });
  }
}

function entrarCon(r: RespuestaLogin, sesion: SesionService, router: Router) {
  sesion.iniciar(r.token, r.usuario);
  router.navigateByUrl(sesion.inicio(), { replaceUrl: true });
}

// ---------------------------------------------------------------- Ingresar como empleado

/** Los empleados de un negocio entran solo con su código de 8 dígitos (se lo da el encargado). */
@Component({
  selector: 'st-empleado',
  imports: [Campo, BotonVolver, TarjetaInfo, Icono],
  template: `
    <div class="pantalla">
      <header class="encabezado">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">Ingresar como empleado</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Escribe el código de 8 dígitos que te dio el encargado del negocio</p>
      </header>

      <form class="pila" (submit)="$event.preventDefault(); entrar()">
        <st-campo
          [(valor)]="codigo"
          etiqueta="Código de empleado"
          icono="candado"
          modo="numeric"
          [soloNumeros]="true"
          [digitos]="8"
          autocompletar="one-time-code"
          placeholder="00000000"
        />
        @if (error(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
        <button type="submit" class="boton grande" [disabled]="codigo().length !== 8 || cargando()">
          @if (cargando()) {
            <span class="spinner chico"></span>
          } @else {
            <st-icono nombre="check" /> Entrar
          }
        </button>
        <st-tarjeta-info>¿No tienes código o se te olvidó? Pídelo al encargado: lo ve en Usuarios y puede generarte uno nuevo.</st-tarjeta-info>
      </form>
    </div>
  `,
})
export class EmpleadoPagina {
  private readonly api = inject(ApiService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  protected readonly codigo = signal('');
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected entrar() {
    if (this.codigo().length !== 8) return;
    this.cargando.set(true);
    this.error.set(null);
    this.api.loginEmpleado(this.codigo()).subscribe({
      next: (r) => entrarCon(r, this.sesion, this.router),
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.cargando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Activar cuenta (ActivarCuentaScreen.kt)

@Component({
  selector: 'st-activar',
  imports: [Campo, BotonVolver, TarjetaInfo],
  template: `
    <div class="pantalla">
      <header class="encabezado">
        <st-boton-volver />
        <h1 class="headline-medium" style="margin-top:16px">Activa tu cuenta</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">
          Usa el teléfono con el que te registraron en el restaurante y crea tu contraseña
        </p>
      </header>

      <form class="pila" (submit)="$event.preventDefault(); activar()">
        <st-campo
          [(valor)]="telefono"
          etiqueta="Tu teléfono"
          icono="telefono"
          modo="tel"
          autocompletar="tel"
          [soloTelefono]="true"
          placeholder="Ej. 55 1234 5678"
        />
        <st-campo [(valor)]="password" etiqueta="Crea una contraseña" icono="candado" tipo="password" autocompletar="new-password" />
        <st-campo [(valor)]="confirmar" etiqueta="Confirma la contraseña" icono="candado" tipo="password" autocompletar="new-password" />
        @if (error(); as e) {
          <p class="error-texto">{{ e }}</p>
        }
        <button type="submit" class="boton grande" [disabled]="cargando()">
          @if (cargando()) {
            <span class="spinner chico"></span>
          } @else {
            Activar y entrar
          }
        </button>
        <st-tarjeta-info>
          ¿No te han registrado? Pídelo en caja la próxima vez que visites un restaurante Starly.
          @if (cuentasPrueba) {
            Prueba con 55 1122 3344.
          }
        </st-tarjeta-info>
      </form>
    </div>
  `,
})
export class ActivarPagina {
  protected readonly cuentasPrueba = environment.cuentasPrueba;
  private readonly api = inject(ApiService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly telefono = signal('');
  protected readonly password = signal('');
  protected readonly confirmar = signal('');
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected activar() {
    const error = this.telefono().replace(/\D/g, '').length < 8
      ? 'Escribe el teléfono con el que te registraron'
      : this.password().length < 4
        ? 'La contraseña debe tener al menos 4 caracteres'
        : this.password() !== this.confirmar()
          ? 'Las contraseñas no coinciden'
          : null;
    this.error.set(error);
    if (error) return;

    this.cargando.set(true);
    this.api.activar(this.telefono().replace(/\D/g, ''), this.password()).subscribe({
      next: (r) => entrarCon(r, this.sesion, this.router),
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.cargando.set(false);
      },
    });
  }
}

// ---------------------------------------------------------------- Campanita y notificaciones

/** Número de avisos nuevos; lo comparten la campanita y la pantalla de notificaciones. */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly api = inject(ApiService);
  readonly nuevas = signal(0);

  refrescar() {
    this.api.notificaciones().subscribe({ next: (r) => this.nuevas.set(r.nuevas), error: () => undefined });
  }
}

/** Campanita de la esquina superior derecha, con el número de avisos nuevos. */
@Component({
  selector: 'st-campana',
  imports: [Icono, RouterLink],
  template: `
    <a
      class="boton-icono sobre-gradiente"
      style="position:relative"
      [routerLink]="ruta()"
      [attr.aria-label]="avisos.nuevas() ? 'Notificaciones, ' + avisos.nuevas() + ' nuevas' : 'Notificaciones'"
    >
      <st-icono nombre="campana" />
      @if (avisos.nuevas() > 0) {
        <span
          aria-hidden="true"
          style="position:absolute;top:6px;right:6px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--coral);color:#fff;font-size:11px;font-weight:700;line-height:18px;text-align:center"
        >
          {{ avisos.nuevas() > 9 ? '9+' : avisos.nuevas() }}
        </span>
      }
    </a>
  `,
})
export class Campana {
  /** Pantalla de notificaciones del rol (ej. /cliente/notificaciones). */
  readonly ruta = input.required<string>();
  protected readonly avisos = inject(AvisosService);

  constructor() {
    // Al abrir la pantalla y luego cada minuto mientras siga abierta
    timer(0, 60_000).pipe(takeUntilDestroyed()).subscribe(() => this.avisos.refrescar());
  }
}

@Component({
  selector: 'st-notificaciones',
  imports: [BotonVolver, Icono, Cargando, EstadoVacio, Dialogo],
  template: `
    <div class="pantalla">
      <header class="encabezado">
        <div class="fila" style="justify-content:space-between">
          <st-boton-volver />
          @if (lista()?.length) {
            <button type="button" class="boton texto" style="color:#fff" (click)="confirmarTodas.set(true)">
              <st-icono nombre="borrar" [tam]="20" /> Borrar todas
            </button>
          }
        </div>
        <h1 class="headline-medium" style="margin-top:16px">Notificaciones</h1>
        <p class="body-medium blanco-suave" style="margin-top:4px">Lo nuevo en tu cuenta y en Starly</p>
      </header>
      <div class="espacio-12"></div>
      @if (error(); as e) {
        <st-estado-vacio icono="aviso" titulo="No se pudieron cargar" [mensaje]="e" />
      } @else if (lista(); as l) {
        @for (n of l; track n.id) {
          <div class="lista-item-6">
            <div class="tarjeta r16 fila" style="align-items:flex-start">
              <button
                type="button"
                class="fila gap-12 crece"
                style="align-items:flex-start;padding:14px 0 14px 14px;background:none;border:0;color:inherit;text-align:left;font:inherit"
                [style.cursor]="n.ruta ? 'pointer' : 'default'"
                [attr.aria-label]="(n.nueva ? 'Nueva: ' : '') + n.titulo"
                (click)="abrir(n)"
              >
                <span
                  [style.background]="'color-mix(in srgb, ' + color(n) + ' 18%, transparent)'"
                  [style.color]="color(n)"
                  style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:none"
                >
                  <st-icono [nombre]="icono(n)" [tam]="22" />
                </span>
                <span class="crece col">
                  <span class="fila gap-8">
                    <span class="title-small crece">{{ n.titulo }}</span>
                    @if (n.nueva) {
                      <span class="pildora mini" style="background:var(--coral);color:#fff">Nueva</span>
                    }
                  </span>
                  <span class="body-small secundario" style="margin-top:2px">{{ n.mensaje }}</span>
                  <span class="label-small secundario" style="margin-top:4px">
                    {{ n.esNovedad ? 'Novedad de Starly · ' : '' }}{{ hace(n.fecha) }}
                  </span>
                </span>
              </button>
              <button
                type="button"
                class="boton-icono"
                style="margin:4px 4px 0 0"
                [attr.aria-label]="'Borrar notificación: ' + n.titulo"
                [disabled]="borrando() === n.id"
                (click)="borrar(n)"
              >
                <st-icono nombre="borrar" [tam]="20" />
              </button>
            </div>
          </div>
        } @empty {
          <st-estado-vacio
            icono="campana"
            titulo="Sin notificaciones"
            mensaje="Aquí te avisaremos de tus puntos, canjes y las novedades de Starly."
          />
        }
      } @else {
        <st-cargando />
      }
    </div>

    <st-dialogo [abierto]="confirmarTodas()" titulo="¿Borrar todas las notificaciones?" (cerrar)="confirmarTodas.set(false)">
      Se borrarán {{ lista()?.length }} {{ lista()?.length === 1 ? 'notificación' : 'notificaciones' }}. No se puede deshacer.
      <ng-container acciones>
        <button type="button" class="boton texto" (click)="confirmarTodas.set(false)">Cancelar</button>
        <button type="button" class="boton coral r12" (click)="borrarTodas()">Borrar todas</button>
      </ng-container>
    </st-dialogo>
  `,
})
export class NotificacionesPagina {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  private readonly toast = inject(ToastService);
  protected readonly lista = signal<Notificacion[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly borrando = signal<number | null>(null);
  protected readonly confirmarTodas = signal(false);

  protected borrar(n: Notificacion) {
    this.borrando.set(n.id);
    this.api.borrarNotificacion(n.id).subscribe({
      next: () => {
        this.lista.update((l) => l?.filter((x) => x.id !== n.id) ?? null);
        this.borrando.set(null);
        this.toast.mostrar('Notificación borrada');
      },
      error: (e) => {
        this.borrando.set(null);
        this.toast.mostrar(mensajeDeError(e));
      },
    });
  }

  protected borrarTodas() {
    this.confirmarTodas.set(false);
    this.api.borrarNotificaciones().subscribe({
      next: () => {
        this.lista.set([]);
        this.avisos.nuevas.set(0);
        this.toast.mostrar('Notificaciones borradas');
      },
      error: (e) => this.toast.mostrar(mensajeDeError(e)),
    });
  }

  constructor() {
    this.api.notificaciones().subscribe({
      next: (r) => {
        // Se muestran marcadas como "Nueva" esta vez; para la próxima ya quedan vistas
        this.lista.set(r.notificaciones);
        if (r.nuevas > 0) {
          this.api.marcarNotificacionesVistas().subscribe({ next: () => this.avisos.nuevas.set(0), error: () => undefined });
        }
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected abrir(n: Notificacion) {
    if (n.ruta) this.router.navigateByUrl(n.ruta);
  }

  protected icono(n: Notificacion): NombreIcono {
    const iconos: Record<Notificacion['tipo'], NombreIcono> = {
      PUNTOS: 'estrella', CANJE: 'regalo', RECOMPENSA: 'regalo', CLIENTE: 'persona', PAGO: 'check', CUENTA: 'check', NOVEDAD: 'megafono',
    };
    return iconos[n.tipo] ?? 'campana';
  }

  protected color(n: Notificacion): string {
    return n.tipo === 'NOVEDAD' ? 'var(--violeta)' : n.tipo === 'PUNTOS' ? 'var(--ambar)' : n.tipo === 'CANJE' ? 'var(--coral)' : 'var(--verde)';
  }

  /** "hace 5 min", "hace 3 h", "ayer", "12/11/2026" */
  protected hace(fecha: string): string {
    const seg = (Date.now() - new Date(fecha).getTime()) / 1000;
    if (seg < 60) return 'justo ahora';
    if (seg < 3600) return `hace ${Math.floor(seg / 60)} min`;
    if (seg < 86400) return `hace ${Math.floor(seg / 3600)} h`;
    if (seg < 172800) return 'ayer';
    return new Date(fecha).toLocaleDateString('es-MX');
  }
}

// ---------------------------------------------------------------- Perfil (PerfilScreen.kt)

@Component({
  selector: 'st-perfil',
  imports: [Avatar, Icono],
  template: `
    <div class="pantalla con-barra">
      <header class="encabezado col" style="align-items:center">
        <div class="espacio-8"></div>
        <st-avatar [texto]="nombre()" [tam]="88" />
        <h1 class="headline-small" style="margin-top:12px">{{ nombre() }}</h1>
        @if (email()) {
          <p class="body-medium blanco-suave">{{ email() }}</p>
        }
        <span class="pildora label-large" style="margin-top:12px;background:rgb(255 255 255 / 0.2);color:#fff;padding:6px 14px">
          {{ etiqueta() }}
        </span>
        <div class="espacio-8"></div>
      </header>

      <h2 class="titulo-seccion">Datos de la cuenta</h2>
      <div class="px-20">
        <div class="tarjeta r20">
          @for (d of filas(); track d[0]; let ultimo = $last) {
            <div class="fila gap-12" style="padding:16px">
              <span class="body-medium secundario crece">{{ d[0] }}</span>
              <span class="body-medium" style="font-weight:600;text-align:right;overflow-wrap:anywhere">{{ d[1] }}</span>
            </div>
            @if (!ultimo) {
              <div class="divisor"></div>
            }
          }
        </div>
      </div>

      <ng-content />

      <div class="px-20" style="margin-top:24px">
        <button type="button" class="boton contorno coral-borde" style="width:100%;height:52px" (click)="cerrarSesion()">
          <st-icono nombre="salir" /> Cerrar sesión
        </button>
      </div>
    </div>
  `,
})
export class Perfil {
  /** Datos de la cuenta + versión de la app, para saber qué versión tiene cada celular (cambia con las actualizaciones a distancia). */
  protected readonly filas = computed<[string, string][]>(() => [
    ...this.datos(),
    ['Versión de la app', VERSION_WEB === '0' ? 'De desarrollo' : VERSION_WEB],
  ]);
  readonly nombre = input.required<string>();
  readonly email = input<string | null>(null);
  readonly etiqueta = input.required<string>();
  readonly datos = input.required<[string, string][]>();

  private readonly api = inject(ApiService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected cerrarSesion() {
    // Invalida el token en el backend; la sesión local se cierra de inmediato aunque falle la red
    this.api.logout().subscribe({ error: () => undefined });
    this.sesion.cerrar();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
