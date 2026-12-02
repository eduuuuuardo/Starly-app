import { Injectable } from '@angular/core';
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
}

/** No revisar el servidor más seguido que esto. */
const REVISAR_CADA_MS = 5 * 60_000;

/**
 * Actualización a distancia de las pantallas (sin Google Play ni cable), con @capgo/capacitor-updater en modo manual:
 *  1. Al abrir y al volver a la app se pide `environment.urlActualizaciones` (version.json en el servidor de Starly).
 *  2. Si hay una versión más nueva, se descarga el .zip en segundo plano y queda lista.
 *  3. El plugin la aplica en cuanto la app pasa a segundo plano (botón de inicio, otra app); al volver ya está la
 *     nueva. La sesión no se pierde (está en localStorage), pero sí lo que estuviera a medio escribir.
 *  4. Si la versión nueva truena y no llega a `notifyAppReady()` en 10 s, el plugin regresa solo a la anterior.
 * Los cambios nativos (plugins, permisos, ícono) siguen necesitando APK nueva: para eso es `apkMinima`.
 */
@Injectable({ providedIn: 'root' })
export class ActualizacionService {
  private ultimaRevision = 0;
  private trabajando = false;
  /** Versión ya descargada que espera a aplicarse: no volver a bajarla. */
  private listaVersion: string | null = null;

  async iniciar() {
    if (!Capacitor.isNativePlatform() || !environment.urlActualizaciones) return;
    // Primero que nada: "esta versión sí arrancó". Sin esto el plugin regresa a la anterior.
    await CapacitorUpdater.notifyAppReady().catch(() => {});

    App.addListener('resume', () => this.revisar());
    this.revisar();
  }

  private async revisar() {
    if (this.trabajando || Date.now() - this.ultimaRevision < REVISAR_CADA_MS) return;
    this.trabajando = true;
    this.ultimaRevision = Date.now();
    try {
      const r = await fetch(`${environment.urlActualizaciones}?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.json()) as VersionPublicada;
      if (!v.version || !v.url || v.version <= VERSION_WEB || v.version === this.listaVersion) return;
      if (v.apkMinima && Number((await App.getInfo()).build) < v.apkMinima) return; // necesita APK nueva

      const bundle = await CapacitorUpdater.download({ url: v.url, version: v.version, ...(v.sha256 ? { checksum: v.sha256 } : {}) });
      await CapacitorUpdater.next({ id: bundle.id });
      this.listaVersion = v.version;
    } catch {
      // Sin internet o servidor caído: se vuelve a intentar al regresar a la app
    } finally {
      this.trabajando = false;
    }
  }
}
