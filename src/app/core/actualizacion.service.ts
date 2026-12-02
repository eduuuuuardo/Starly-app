import { Injectable, signal } from '@angular/core';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { environment } from '../../environments/environment';
import { VERSION_WEB } from './version';

/** Lo que publica el servidor en version.json (lo genera scripts/publicar-web.sh). */
interface VersionPublicada {
  version: string;
  url: string;
  sha256?: string;
  /** versionCode mínimo de la APK que puede usar estas pantallas (si traen un plugin nativo nuevo). */
  apkMinima?: number;
  /** Fecha y hora (ISO) desde la que se puede instalar. Antes solo se avisa. */
  desde?: string;
  /** Qué trae la versión, para el aviso. */
  notas?: string;
}

/** Versión ya descargada, guardada para sobrevivir a que se cierre la app. */
interface Pendiente {
  id: string;
  version: string;
  desde?: string;
  notas?: string;
}

/** Lo que muestra la franja de aviso (AvisoActualizacion). */
export type EstadoActualizacion =
  | { tipo: 'programada'; desde: Date; notas?: string }
  | { tipo: 'lista'; notas?: string };

const CLAVE_PENDIENTE = 'starly.actualizacionPendiente';
/** No revisar el servidor más seguido que esto. */
const REVISAR_CADA_MS = 5 * 60_000;

/**
 * Actualización a distancia de las pantallas (sin Google Play ni cable), con @capgo/capacitor-updater en modo manual.
 *  1. Al abrir y al volver a la app se pide `environment.urlActualizaciones` (version.json del servidor de Starly).
 *  2. Si hay una versión más nueva se descarga en silencio, pero NO se aplica sola a media sesión (alguien podría
 *     estar registrando una venta): aparece la franja «Actualizar ahora» arriba de todo, también en el login.
 *  3. Si la versión trae `desde` (actualización programada), antes de esa hora la franja solo avisa cuándo será.
 *  4. Al abrir la app desde cero (nadie está a la mitad de nada) se aplica sola si ya llegó su hora.
 *  5. Si la versión nueva truena y no llega a `notifyAppReady()` en 10 s, el plugin regresa solo a la anterior.
 * Los cambios nativos (plugins, permisos, ícono) siguen necesitando APK nueva: para eso es `apkMinima`.
 */
@Injectable({ providedIn: 'root' })
export class ActualizacionService {
  readonly estado = signal<EstadoActualizacion | null>(null);
  readonly aplicando = signal(false);
  private ultimaRevision = 0;
  private trabajando = false;

  async iniciar() {
    if (!Capacitor.isNativePlatform() || !environment.urlActualizaciones) return;
    // Primero que nada: "esta versión sí arrancó". Sin esto el plugin regresa a la anterior.
    await CapacitorUpdater.notifyAppReady().catch(() => {});

    // Recién abierta la app: si ya hay una versión descargada y llegó su hora, se aplica ahora (nadie está trabajando)
    const p = await this.pendienteValida();
    if (p && this.yaPuede(p)) {
      await this.aplicar();
      return;
    }
    this.actualizarEstado(p);
    App.addListener('resume', () => this.revisar());
    // Para que el aviso «programada» cambie a «Actualizar ahora» cuando llegue la hora
    setInterval(async () => this.actualizarEstado(await this.pendienteValida()), 30_000);
    this.revisar();
  }

  /** Botón «Actualizar ahora»: recarga la app con la versión nueva (1–2 s; la sesión se conserva). */
  async aplicar() {
    const p = this.leerPendiente();
    if (!p) return;
    this.aplicando.set(true);
    try {
      await CapacitorUpdater.set({ id: p.id });
    } catch {
      // La descarga ya no existe (p. ej. se instaló una APK nueva): se vuelve a buscar
      localStorage.removeItem(CLAVE_PENDIENTE);
      this.estado.set(null);
      this.aplicando.set(false);
      this.ultimaRevision = 0;
      this.revisar();
    }
  }

  private async revisar() {
    if (this.trabajando || Date.now() - this.ultimaRevision < REVISAR_CADA_MS) return;
    this.trabajando = true;
    this.ultimaRevision = Date.now();
    try {
      const r = await fetch(`${environment.urlActualizaciones}?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.json()) as VersionPublicada;
      if (!v.version || !v.url || v.version <= VERSION_WEB) return;
      if (v.apkMinima && Number((await App.getInfo()).build) < v.apkMinima) return; // necesita APK nueva

      let p = await this.pendienteValida();
      if (p?.version === v.version) {
        // Ya descargada; quizá cambiaron la hora o las notas
        p = { ...p, desde: v.desde, notas: v.notas };
      } else {
        const bundle = await CapacitorUpdater.download({ url: v.url, version: v.version, ...(v.sha256 ? { checksum: v.sha256 } : {}) });
        p = { id: bundle.id, version: v.version, desde: v.desde, notas: v.notas };
      }
      localStorage.setItem(CLAVE_PENDIENTE, JSON.stringify(p));
      this.actualizarEstado(p);
    } catch {
      // Sin internet o servidor caído: se vuelve a intentar al regresar a la app
    } finally {
      this.trabajando = false;
    }
  }

  private actualizarEstado(p: Pendiente | null) {
    if (!p) this.estado.set(null);
    else if (!this.yaPuede(p)) this.estado.set({ tipo: 'programada', desde: new Date(p.desde!), notas: p.notas });
    else this.estado.set({ tipo: 'lista', notas: p.notas });
  }

  private yaPuede(p: Pendiente): boolean {
    return !p.desde || Date.now() >= new Date(p.desde).getTime();
  }

  private leerPendiente(): Pendiente | null {
    try {
      return JSON.parse(localStorage.getItem(CLAVE_PENDIENTE) ?? 'null') as Pendiente | null;
    } catch {
      return null;
    }
  }

  /** La pendiente guardada, si sigue siendo más nueva que la actual y su descarga existe todavía. */
  private async pendienteValida(): Promise<Pendiente | null> {
    const p = this.leerPendiente();
    if (!p) return null;
    if (p.version <= VERSION_WEB) {
      localStorage.removeItem(CLAVE_PENDIENTE); // ya se aplicó
      return null;
    }
    const { bundles } = await CapacitorUpdater.list().catch(() => ({ bundles: [] as { id: string; status: string }[] }));
    if (!bundles.some((b) => b.id === p.id && b.status !== 'error')) {
      localStorage.removeItem(CLAVE_PENDIENTE);
      return null;
    }
    return p;
  }
}
