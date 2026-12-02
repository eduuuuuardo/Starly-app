/**
 * App de Android (Capacitor): no hay proxy, así que va la URL completa del backend.
 * Se usa con `ng build --configuration android` (angular.json reemplaza environment.ts por este archivo).
 *
 * Hoy: servidor de pruebas en Contabo (funciona desde cualquier red).
 * Para probar contra el backend LOCAL de la PC (mismo Wi-Fi): 'http://192.168.1.75:8000/api'
 */
export const environment = {
  apiUrl: 'http://77.216.139.110:8000/api',
  // Atajos de «Cuentas de prueba» en el login. Ponerlo en false antes de publicar la app.
  cuentasPrueba: true,
  // Minutos sin tocar la app tras los que se cierra la sesión del negocio y del admin (los clientes no).
  // Debe coincidir con `minutos_inactividad` de config/starly.php en el backend.
  minutosInactividad: 15,
  // Actualizaciones a distancia (ActualizacionService): version.json que publica scripts/publicar-web.sh.
  urlActualizaciones: 'http://77.216.139.110:8080/app/version.json',
};
