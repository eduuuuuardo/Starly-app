export const environment = {
  // Navegador (ng serve / Docker): "/api" va al mismo origen y el proxy de Angular
  // (proxy.conf.mjs) lo reenvía al backend Laravel, así no hay problemas de CORS.
  //
  // App de Android (Capacitor): no hay proxy; usa la URL completa del backend, por ejemplo
  //   'http://192.168.1.50:8000/api'  (IP de tu PC en la red local)
  //   'http://10.0.2.2:8000/api'      (emulador de Android Studio)
  apiUrl: '/api',
  // Atajos de «Cuentas de prueba» en el login. Ponerlo en false antes de publicar la app.
  cuentasPrueba: true,
  // Minutos sin tocar la app tras los que se cierra la sesión del negocio y del admin (los clientes no).
  // Debe coincidir con `minutos_inactividad` de config/starly.php en el backend.
  minutosInactividad: 15,
  // Actualizaciones a distancia (ActualizacionService). Vacío en el navegador: ahí siempre se carga lo último.
  urlActualizaciones: '',
};
