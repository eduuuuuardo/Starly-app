import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import {
  ClienteEmpresa,
  CodigoCanjeCliente,
  Empresa,
  EmpresaAdmin,
  EstadisticasAdmin,
  EstadisticasAvanzadas,
  EstadisticasEmpresa,
  Membresia,
  MetodoPagoId,
  Movimiento,
  NuevaEmpresa,
  Novedad,
  RespuestaNotificaciones,
  Pago,
  PuntosEnEmpresa,
  Recompensa,
  RecompensaForm,
  RespuestaLogin,
  ResultadoRegistro,
  Usuario,
  ViaCodigo,
} from './modelos';

/**
 * Cliente de la API de Laravel (starly-backend/routes/api.php).
 * El token se agrega en authInterceptor; aquí solo están los endpoints.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  // ----- Cuenta -----
  login(email: string, password: string) {
    return this.http.post<RespuestaLogin>(`${this.url}/auth/login`, { email, password });
  }
  activar(email: string, password: string) {
    return this.http.post<RespuestaLogin>(`${this.url}/auth/activar`, { email, password });
  }
  me() {
    return this.http.get<Usuario>(`${this.url}/auth/me`);
  }
  logout() {
    return this.http.post<{ message: string }>(`${this.url}/auth/logout`, {});
  }

  // ----- Campanita (todos los roles) -----
  notificaciones() {
    return this.http.get<RespuestaNotificaciones>(`${this.url}/notificaciones`);
  }
  marcarNotificacionesVistas() {
    return this.http.post<{ nuevas: number }>(`${this.url}/notificaciones/vistas`, {});
  }
  borrarNotificacion(id: number) {
    return this.http.delete<{ message: string }>(`${this.url}/notificaciones/${id}`);
  }
  borrarNotificaciones() {
    return this.http.delete<{ message: string }>(`${this.url}/notificaciones`);
  }
  novedadesAdmin() {
    return this.http.get<Novedad[]>(`${this.url}/admin/novedades`);
  }
  publicarNovedad(titulo: string, mensaje: string, para: Novedad['para']) {
    return this.http.post<{ id: number; message: string }>(`${this.url}/admin/novedades`, { titulo, mensaje, para });
  }

  // ----- Negocio (público con sesión) -----
  empresa(id: number) {
    return this.http.get<Empresa>(`${this.url}/empresas/${id}`);
  }
  recompensasDeEmpresa(id: number) {
    return this.http.get<Recompensa[]>(`${this.url}/empresas/${id}/recompensas`);
  }

  // ----- Cliente -----
  membresias() {
    return this.http.get<Membresia[]>(`${this.url}/cliente/membresias`);
  }
  puntosEnEmpresa(empresaId: number) {
    return this.http.get<PuntosEnEmpresa>(`${this.url}/cliente/empresas/${empresaId}/puntos`);
  }
  canjear(recompensaId: number) {
    return this.http.post<{ puntosRestantes: number }>(`${this.url}/cliente/canjes`, { recompensaId });
  }
  /** Códigos que un negocio pidió para canjear en caja (el cliente se los dicta al cajero). */
  codigosCanje() {
    return this.http.get<CodigoCanjeCliente[]>(`${this.url}/cliente/codigos-canje`);
  }
  historialCliente() {
    return this.http.get<Movimiento[]>(`${this.url}/cliente/historial`);
  }

  // ----- Empresa -----
  estadisticasEmpresa() {
    return this.http.get<EstadisticasEmpresa>(`${this.url}/empresa/estadisticas`);
  }
  estadisticasAvanzadas() {
    return this.http.get<EstadisticasAvanzadas>(`${this.url}/empresa/estadisticas/avanzadas`);
  }
  exportarClientes() {
    return this.http.get(`${this.url}/empresa/clientes/exportar`, { responseType: 'blob' });
  }
  actividadEmpresa() {
    return this.http.get<Movimiento[]>(`${this.url}/empresa/actividad`);
  }
  recompensasEmpresa() {
    return this.http.get<Recompensa[]>(`${this.url}/empresa/recompensas`);
  }
  crearRecompensa(datos: RecompensaForm) {
    return this.http.post<Recompensa>(`${this.url}/empresa/recompensas`, datos);
  }
  actualizarRecompensa(id: number, datos: RecompensaForm) {
    return this.http.put<Recompensa>(`${this.url}/empresa/recompensas/${id}`, datos);
  }
  eliminarRecompensa(id: number) {
    return this.http.delete<{ message: string }>(`${this.url}/empresa/recompensas/${id}`);
  }
  clientesEmpresa() {
    return this.http.get<ClienteEmpresa[]>(`${this.url}/empresa/clientes`);
  }
  registrarCliente(nombre: string, email: string) {
    return this.http.post<ResultadoRegistro>(`${this.url}/empresa/clientes`, { nombre, email });
  }
  clienteEmpresa(id: number) {
    return this.http.get<ClienteEmpresa>(`${this.url}/empresa/clientes/${id}`);
  }
  movimientosCliente(id: number) {
    return this.http.get<Movimiento[]>(`${this.url}/empresa/clientes/${id}/movimientos`);
  }
  /**
   * Canje en caja: Starly genera un código que aparece en la app del cliente (APP) o llega a su
   * correo (CORREO); el cliente se lo dicta al negocio.
   */
  solicitarCodigoCanje(clienteId: number, recompensaId: number, via: ViaCodigo) {
    return this.http.post<{ via: ViaCodigo; enviadoA: string | null; minutos: number }>(
      `${this.url}/empresa/clientes/${clienteId}/canjes/codigo`,
      { recompensaId, via },
    );
  }
  /** El cajero canceló: el código pendiente se anula y desaparece de la app del cliente (no toca puntos). */
  cancelarCodigoCanje(clienteId: number) {
    return this.http.delete<{ anulados: number; message: string }>(`${this.url}/empresa/clientes/${clienteId}/canjes/codigo`);
  }
  confirmarCanje(clienteId: number, recompensaId: number, codigo: string) {
    return this.http.post<{ puntosRestantes: number; folio: string; fecha: string; message: string }>(`${this.url}/empresa/clientes/${clienteId}/canjes`, {
      recompensaId,
      codigo,
    });
  }
  /** El backend calcula los puntos a partir del monto; el negocio no los elige. */
  /** ticket = folio del ticket de la caja del restaurante (opcional; no se puede repetir en el negocio). */
  registrarCompra(clienteId: number, monto: number, concepto: string, ticket: string) {
    return this.http.post<{ puntos: number; message: string }>(`${this.url}/empresa/clientes/${clienteId}/compras`, {
      monto,
      concepto,
      ticket,
    });
  }

  // ----- Administrador -----
  estadisticasAdmin() {
    return this.http.get<EstadisticasAdmin>(`${this.url}/admin/estadisticas`);
  }
  empresasAdmin() {
    return this.http.get<EmpresaAdmin[]>(`${this.url}/admin/empresas`);
  }
  empresaAdmin(id: number) {
    return this.http.get<EmpresaAdmin>(`${this.url}/admin/empresas/${id}`);
  }
  pagosEmpresa(id: number) {
    return this.http.get<Pago[]>(`${this.url}/admin/empresas/${id}/pagos`);
  }
  altaEmpresa(datos: NuevaEmpresa) {
    return this.http.post<{ empresaId: number }>(`${this.url}/admin/empresas`, datos);
  }
  registrarPago(empresaId: number, metodo: MetodoPagoId, referencia: string) {
    return this.http.post<{ message: string }>(`${this.url}/admin/empresas/${empresaId}/pagos`, {
      metodo,
      referencia,
    });
  }
  cambiarSuspension(empresaId: number, suspendida: boolean) {
    return this.http.patch<{ message: string }>(`${this.url}/admin/empresas/${empresaId}`, { suspendida });
  }
}
