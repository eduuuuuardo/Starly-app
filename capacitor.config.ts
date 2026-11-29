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
};

export default config;
