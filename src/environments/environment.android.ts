/**
 * App de Android (Capacitor): no hay proxy, así que va la URL completa del backend.
 * Se usa con `ng build --configuration android` (angular.json reemplaza environment.ts por este archivo).
 * 192.168.1.75 = IP de la PC en la red Wi-Fi; el celular debe estar en la misma red.
 */
export const environment = {
  apiUrl: 'http://192.168.1.75:8000/api',
};
