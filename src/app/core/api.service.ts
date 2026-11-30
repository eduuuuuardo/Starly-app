import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import {
  ClienteEmpresa,
  CodigoCanjeCliente,
  CorteDia,
  ListaUsuariosEmpresa,
  Permiso,
  PaginaBitacora,
  UsuarioEmpresa,
  ResumenCanje,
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
  /** usuario = teléfono o correo. */
  login(usuario: string, password: string) {
    return this.http.post<RespuestaLogin>(`${this.url}/auth/login`, { usuario, password });
  }
  /** Empleados: solo su código de 8 dígitos. */
  loginEmpleado(codigo: string) {
    return this.http.post<RespuestaLogin>(`${this.url}/auth/empleado`, { codigo });
  }
  activar(telefono: string, password: string) {
    return this.http.post<RespuestaLogin>(`${this.url}/auth/activar`, { telefono, password });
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
  /** El cliente elige qué usar (recompensa o descuento) y genera el código que le dicta al cajero. */
  generarCodigoCanje(empresaId: number, que: QueCanjea) {
    return this.http.post<CodigoCanjeCliente>(`${this.url}/cliente/codigos-canje`, { empresaId, ...cuerpoCanje(que) });
  }
  cancelarMiCodigo(id: number) {
    return this.http.delete<{ anulados: number }>(`${this.url}/cliente/codigos-canje/${id}`);
  }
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
  /** "Por cada $monto de compra, el cliente gana puntos"; devuelve la empresa actualizada. */
  cambiarReglaPuntos(monto: number, puntos: number, valorPunto: number) {
    return this.http.put<Empresa>(`${this.url}/empresa/regla-puntos`, { monto, puntos, valorPunto });
  }
  clientesEmpresa() {
    return this.http.get<ClienteEmpresa[]>(`${this.url}/empresa/clientes`);
  }
  /**
   * Búsqueda en el servidor (nombre, código, correo o 3+ dígitos del teléfono; máx. 20). Los empleados sin
   * EXPORTAR_CLIENTES reciben los teléfonos enmascarados, así que buscar por teléfono solo funciona aquí.
   */
  buscarClientesEmpresa(q: string) {
    return this.http.get<ClienteEmpresa[]>(`${this.url}/empresa/clientes`, { params: { q } });
  }
  registrarCliente(nombre: string, telefono: string) {
    return this.http.post<ResultadoRegistro>(`${this.url}/empresa/clientes`, { nombre, telefono });
  }
  clienteEmpresa(id: number) {
    return this.http.get<ClienteEmpresa>(`${this.url}/empresa/clientes/${id}`);
  }
  movimientosCliente(id: number) {
    return this.http.get<Movimiento[]>(`${this.url}/empresa/clientes/${id}/movimientos`);
  }
  /**
   * Canje en caja: Starly genera un código que aparece en la app del cliente (APP); el cliente se lo
   * dicta al negocio. (CORREO solo existe para registros antiguos con correo.)
   */
  /** Código escrito directo en Ventas: de quién es y qué autoriza (sin buscar antes al cliente). */
  verificarCodigoEnCaja(codigo: string) {
    return this.http.post<ResumenCanje & { clienteId: number; cliente: string }>(`${this.url}/empresa/canjes/verificar`, { codigo });
  }
  /** fecha = "YYYY-MM-DD"; usuario = id de un cajero (solo el dueño puede filtrar). */
  corte(fecha: string, usuario?: number | null) {
    const params: Record<string, string> = { fecha };
    if (usuario) params['usuario'] = String(usuario);
    return this.http.get<CorteDia>(`${this.url}/empresa/corte`, { params });
  }
  /** Solo el dueño: anula una compra, canje o descuento mal registrado. */
  anularMovimiento(id: number, motivo: string) {
    return this.http.post<{ folio: string; puntos: number; message: string }>(`${this.url}/empresa/movimientos/${id}/anular`, { motivo });
  }
  // ----- Usuarios del negocio y bitácora (solo dueño) -----
  usuariosEmpresa() {
    return this.http.get<ListaUsuariosEmpresa>(`${this.url}/empresa/usuarios`);
  }
  /** El empleado entra con el código de 8 dígitos que viene en la respuesta (no hay contraseña). */
  crearCajero(nombre: string, permisos: Permiso[]) {
    return this.http.post<UsuarioEmpresa>(`${this.url}/empresa/usuarios`, { nombre, permisos });
  }
  editarCajero(id: number, cambios: { nombre?: string; regenerarCodigo?: boolean; activo?: boolean; permisos?: Permiso[] }) {
    return this.http.put<UsuarioEmpresa>(`${this.url}/empresa/usuarios/${id}`, cambios);
  }
  /** Filtros vacíos se omiten. */
  bitacora(filtros: { usuario?: string; accion?: string; desde?: string; pagina?: string }) {
    const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => !!v)) as Record<string, string>;
    return this.http.get<PaginaBitacora>(`${this.url}/empresa/bitacora`, { params });
  }
  /** La caja revisa qué autoriza el código que le dicta el cliente (no lo usa todavía). */
  verificarCanje(clienteId: number, codigo: string) {
    return this.http.post<ResumenCanje>(`${this.url}/empresa/clientes/${clienteId}/canjes/verificar`, { codigo });
  }
  /** Confirma el canje: puntos y monto salen del código que generó el cliente. */
  confirmarCanje(clienteId: number, codigo: string) {
    return this.http.post<ResumenCanje & { puntosRestantes: number; folio: string; fecha: string; message: string }>(
      `${this.url}/empresa/clientes/${clienteId}/canjes`,
      { codigo },
    );
  }
  /** El backend calcula los puntos a partir del monto; el negocio no los elige. */
  /** El cajero solo manda el total; concepto y folio (VT-000123) los pone el sistema. */
  registrarCompra(clienteId: number, monto: number) {
    return this.http.post<{ puntos: number; folio: string | null; message: string }>(
      `${this.url}/empresa/clientes/${clienteId}/compras`,
      { monto },
    );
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

/** Lo que el cliente decide usar: una recompensa o sus puntos como descuento en dinero. */
export type QueCanjea = { recompensaId: number } | { descuento: number };

function cuerpoCanje(que: QueCanjea) {
  return 'recompensaId' in que ? { recompensaId: que.recompensaId } : { descuento: que.descuento };
}
