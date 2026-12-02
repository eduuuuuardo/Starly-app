import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.starly.app',
  appName: 'Starly',
  webDir: 'dist/starly-app/browser',
  // El backend de desarrollo corre en HTTP (http://77.216.139.110:8000): la app se sirve también por http
  // para que Android no bloquee las llamadas como contenido mixto, y se permite tráfico sin TLS.
  // En producción, con el backend en HTTPS, quitar ambas opciones.
  server: {
    androidScheme: 'http',
    cleartext: true,
  },
  plugins: {
    // Actualizaciones a distancia en modo manual (las decide ActualizacionService con version.json de nuestro
    // servidor). Sin nube de Capgo: autoUpdate apagado y sin estadísticas (por defecto las manda a plugin.capgo.app).
    CapacitorUpdater: {
      autoUpdate: false,
      statsUrl: '',
      appReadyTimeout: 10000,
      // Al instalar una APK nueva se borran las versiones descargadas y se usa la que trae la APK
      resetWhenUpdate: true,
      // PENDIENTE: el servidor todavía no tiene HTTPS. En HTTP alguien en la misma red podría cambiar la
      // actualización por otra (igual que hoy puede leer la API). Con dominio + HTTPS: quitar esta línea.
      httpsOnly: false,
    },
  },
};

export default config;
