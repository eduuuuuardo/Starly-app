/**
 * App de Android (Capacitor): no hay proxy, así que va la URL completa del backend.
 * Se usa con `ng build --configuration android` (angular.json reemplaza environment.ts por este archivo).
 *
 * Hoy: backend LOCAL en la PC (192.168.1.75 = IP de la PC en la red Wi-Fi; el celular debe estar en la misma red).
 * Servidor de desarrollo en Contabo (funciona desde cualquier red): 'http://77.216.139.110:8000/api'
 */
export const environment = {
  apiUrl: 'http://192.168.1.75:8000/api',
  // Atajos de «Cuentas de prueba» en el login. Ponerlo en false antes de publicar la app.
  cuentasPrueba: true,
};
