/** Pantallas compartidas: login, activar cuenta, perfil y el contenedor de cada tipo de cuenta. */
import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { mensajeDeError } from '../core/auth';
import { RespuestaLogin } from '../core/modelos';
import { SesionService } from '../core/sesion.service';
import { Avatar, BarraNavegacion, BotonVolver, Campo, Icono, ItemNavegacion, Logo, TarjetaInfo } from '../ui/componentes';
import { NombreIcono } from '../ui/iconos';

// ---------------------------------------------------------------- Contenedor con barra inferior (ClienteApp/EmpresaApp/AdminApp)

@Component({
  selector: 'st-contenedor-rol',
  imports: [RouterOutlet, BarraNavegacion],
  template: `
    <router-outlet />
    @if (mostrarBarra()) {
      <st-barra-navegacion [items]="items()" />
    }
  `,
})
export class ContenedorRol {
  /** Pestañas, desde la propiedad data de la ruta. */
  readonly items = input.required<ItemNavegacion[]>();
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
    return this.items().some((i) => i.ruta === ruta);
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
        <p class="body-small secundario">Entra como cliente o como empresa</p>
        <div class="espacio-20"></div>
        <st-campo [(valor)]="email" etiqueta="Correo electrónico" icono="correo" tipo="email" modo="email" autocompletar="username" />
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
        <p class="label-large secundario">Cuentas de prueba</p>
        <div class="fila gap-10" style="margin-top:8px">
          @for (c of cuentas; track c.titulo) {
            <button type="button" class="tarjeta col crece" style="align-items:center;padding:14px 0" (click)="rellenar(c.email)">
              <span style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--primary-container);color:var(--primary)">
                <st-icono [nombre]="c.icono" [tam]="22" />
              </span>
              <span class="title-small" style="margin-top:8px">{{ c.titulo }}</span>
            </button>
          }
        </div>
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

  protected readonly cuentas: { titulo: string; email: string; icono: NombreIcono }[] = [
    { titulo: 'Cliente', email: 'demo@starly.com', icono: 'persona' },
    { titulo: 'Empresa', email: 'cafe@starly.com', icono: 'carrito' },
    { titulo: 'Admin', email: 'admin@starly.com', icono: 'ajustes' },
  ];

  protected rellenar(email: string) {
    this.email.set(email);
    this.password.set('1234');
    this.error.set(null);
  }

  protected entrar() {
    if (!this.email().trim() || !this.password()) {
      this.error.set('Escribe tu correo y contraseña');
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
          Usa el correo con el que te registraron en el restaurante y crea tu contraseña
        </p>
      </header>

      <form class="pila" (submit)="$event.preventDefault(); activar()">
        <st-campo [(valor)]="email" etiqueta="Correo electrónico" icono="correo" tipo="email" modo="email" autocompletar="username" />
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
          ¿No te han registrado? Pídelo en caja la próxima vez que visites un restaurante Starly. Prueba con
          maria&#64;starly.com.
        </st-tarjeta-info>
      </form>
    </div>
  `,
})
export class ActivarPagina {
  private readonly api = inject(ApiService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly confirmar = signal('');
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected activar() {
    const error = !this.email().trim()
      ? 'Escribe el correo con el que te registraron'
      : this.password().length < 4
        ? 'La contraseña debe tener al menos 4 caracteres'
        : this.password() !== this.confirmar()
          ? 'Las contraseñas no coinciden'
          : null;
    this.error.set(error);
    if (error) return;

    this.cargando.set(true);
    this.api.activar(this.email().trim(), this.password()).subscribe({
      next: (r) => entrarCon(r, this.sesion, this.router),
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.cargando.set(false);
      },
    });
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
        <p class="body-medium blanco-suave">{{ email() }}</p>
        <span class="pildora label-large" style="margin-top:12px;background:rgb(255 255 255 / 0.2);color:#fff;padding:6px 14px">
          {{ etiqueta() }}
        </span>
        <div class="espacio-8"></div>
      </header>

      <h2 class="titulo-seccion">Datos de la cuenta</h2>
      <div class="px-20">
        <div class="tarjeta r20">
          @for (d of datos(); track d[0]; let ultimo = $last) {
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

      <div class="px-20" style="margin-top:24px">
        <button type="button" class="boton contorno coral-borde" style="width:100%;height:52px" (click)="cerrarSesion()">
          <st-icono nombre="salir" /> Cerrar sesión
        </button>
      </div>
    </div>
  `,
})
export class Perfil {
  readonly nombre = input.required<string>();
  readonly email = input.required<string>();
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
