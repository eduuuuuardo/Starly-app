// Proxy del servidor de desarrollo de Angular (ng serve).
// El frontend llama a "/api/..." (mismo origen, sin CORS) y aquí se reenvía a Laravel.
// En Docker API_TARGET = http://backend:8000 (docker-compose.yml); fuera de Docker usa localhost.
const target = process.env.API_TARGET ?? 'http://localhost:8000';

export default {
  '/api': { target, secure: false, changeOrigin: true },
  '/up': { target, secure: false, changeOrigin: true },
};
