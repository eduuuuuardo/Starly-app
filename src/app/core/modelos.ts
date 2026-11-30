/**
 * Modelos de la API de Starly (mismos campos que el JSON de Laravel y que Modelos.kt de la app Kotlin).
 * Fechas: "2026-11-27" (solo fecha) o ISO 8601 con hora. Colores: "#RRGGBB".
 */

/** EMPRESA = dueño del negocio; CAJERO = usuario de caja del negocio. */
export type Rol = 'CLIENTE' | 'EMPRESA' | 'CAJERO' | 'ADMIN';
export type TipoRecompensa = 'PRODUCTO_GRATIS' | 'DESCUENTO';
export type EstadoSuscripcion = 'ACTIVA' | 'VENCIDA' | 'SUSPENDIDA';
export type PlanId = 'BASICO' | 'PREMIUM';
export type MetodoPagoId = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA';

export interface Usuario {
  id: number;
  nombre: string;
  /** null en clientes registrados en caja (solo nombre y teléfono). */
  email: string | null;
  telefono: string | null;
  rol: Rol;
  empresaId: number | null;
  codigo: string | null;
  /** Nombre de usuario (cajeros). */
  usuario?: string | null;
  /** Permisos del usuario de un negocio (el dueño los tiene todos; al cajero se los da el dueño). */
  permisos?: Permiso[];
}

/** Permisos que el dueño le puede dar a un cajero además de atender la caja (User::PERMISOS en Laravel). */
export type Permiso =
  | 'VENTAS'
  | 'CANJES'
  | 'CLIENTES_REGISTRAR'
  | 'CORTE_TODOS'
  | 'ANULAR'
  | 'RECOMPENSAS'
  | 'REGLA_PUNTOS'
  | 'ESTADISTICAS'
  | 'EXPORTAR_CLIENTES'
  | 'BITACORA'
  | 'USUARIOS';

export interface RespuestaLogin {
  token: string;
  usuario: Usuario;
}

export interface Empresa {
  id: number;
  nombre: string;
  categoria: string;
  color: string;
  plan: string;
  /** Regla de puntos del negocio: "por cada $monto, el cliente gana puntos". */
  reglaPuntos: ReglaPuntos;
}

export interface ReglaPuntos {
  monto: number;
  puntos: number;
  /** Cuánto vale cada punto en pesos cuando el cliente lo usa como descuento. */
  valorPunto: number;
}

export interface Recompensa {
  id: number;
  empresaId: number;
  nombre: string;
  descripcion: string;
  puntos: number;
  tipo: TipoRecompensa;
  activa: boolean;
}

export type RecompensaForm = Pick<Recompensa, 'nombre' | 'descripcion' | 'puntos' | 'tipo' | 'activa'>;

export interface Vencimiento {
  puntos: number;
  fecha: string;
  dias: number;
}

export interface Membresia {
  empresa: Empresa;
  puntos: number;
  proxima: Recompensa | null;
  disponibles: number;
  vencimiento: Vencimiento | null;
}

export interface PuntosEnEmpresa {
  puntos: number;
  vencimiento: Vencimiento | null;
}

export interface Movimiento {
  id: number;
  titulo: string;
  descripcion: string;
  puntos: number;
  /** Folio que genera el sistema: compra (VT-000123) o canje (CJ-000123). Es el número del ticket impreso. */
  folio?: string | null;
  /** Total pagado (solo compras). */
  monto?: number | null;
  /** Usuario de la caja que lo registró (dueño o cajero). */
  registradoPor?: string | null;
  registradoPorId?: number | null;
  /** El dueño lo anuló (se creó un movimiento contrario AN-000123). */
  anulado?: boolean;
  motivoAnulacion?: string | null;
  /** Compra, canje o descuento que todavía se puede anular. */
  anulable?: boolean;
  /** Folio de caja que se capturaba antes a mano (registros antiguos). */
  ticket?: string | null;
  fecha: string;
}

export interface ClienteEmpresa {
  id: number;
  nombre: string;
  /** null en clientes registrados en caja: solo se piden nombre y teléfono. */
  email: string | null;
  /** Solo dígitos; identifica al cliente en Starly. Puede faltar en registros antiguos. */
  telefono: string | null;
  codigo: string;
  puntos: number;
  activo: boolean;
  vencimiento: Vencimiento | null;
}

/** Aviso de la campanita (GET /notificaciones). */
export interface Notificacion {
  id: number;
  tipo: 'PUNTOS' | 'CANJE' | 'RECOMPENSA' | 'CLIENTE' | 'PAGO' | 'CUENTA' | 'NOVEDAD';
  titulo: string;
  mensaje: string;
  /** Pantalla de la app que se abre al tocarla. */
  ruta: string | null;
  esNovedad: boolean;
  /** ISO 8601 */
  fecha: string;
  nueva: boolean;
}

export interface RespuestaNotificaciones {
  nuevas: number;
  notificaciones: Notificacion[];
}

/** Novedad publicada por el administrador (GET /admin/novedades). */
export interface Novedad {
  id: number;
  titulo: string;
  mensaje: string;
  para: 'TODOS' | 'CLIENTE' | 'EMPRESA';
  fecha: string;
}

/** Por dónde recibe el cliente el código de canje en caja. */
export type ViaCodigo = 'APP' | 'CORREO';

/** GET /cliente/codigos-canje */
export interface CodigoCanjeCliente {
  id: number;
  codigo: string;
  empresaId: number;
  negocio: string;
  tipo: 'RECOMPENSA' | 'DESCUENTO';
  /** "Café americano gratis" o "Descuento de $50.00" */
  concepto: string;
  puntos: number;
  /** Descuento en pesos (solo tipo DESCUENTO). */
  monto: number | null;
  recompensaId: number | null;
  /** ISO 8601 */
  expiraEn: string;
}

/** Dueño y cajeros del negocio (GET /empresa/usuarios). */
export interface UsuarioEmpresa {
  id: number;
  nombre: string;
  usuario: string | null;
  email: string | null;
  rol: 'EMPRESA' | 'CAJERO';
  activo: boolean;
  permisos: Permiso[];
  /** Código de 8 dígitos con el que entra el empleado ("4821 7730"); solo lo ve quien lo puede administrar. */
  codigo: string | null;
}

export interface ListaUsuariosEmpresa {
  usuarios: UsuarioEmpresa[];
  cajerosActivos: number;
  limiteCajeros: number;
  plan: string;
  permisosDisponibles: { id: Permiso; descripcion: string }[];
}

export interface RegistroBitacora {
  id: number;
  accion: string;
  descripcion: string;
  usuario: string;
  usuarioId: number | null;
  fecha: string;
}

export interface PaginaBitacora {
  registros: RegistroBitacora[];
  pagina: number;
  hayMas: boolean;
  diasDisponibles: number;
}

/** GET /empresa/corte: lo que pasó con los puntos en un día, para cuadrar la caja. */
export interface CorteDia {
  fecha: string;
  /** Si es el corte de un solo usuario (el cajero, o el que filtró el dueño). */
  usuario: number | null;
  ventas: { cantidad: number; monto: number; puntos: number };
  /** Descuentos con puntos: dinero que se restó del cobro en caja. */
  descuentos: { cantidad: number; monto: number; puntos: number };
  recompensas: { cantidad: number; puntos: number };
  /** Movimientos anulados ese día (no suman en los totales). */
  anulaciones: number;
  movimientos: (Movimiento & { tipo: 'VENTA' | 'DESCUENTO' | 'RECOMPENSA' | 'PUNTOS' | 'ANULACION' })[];
}

/** Lo que autoriza un código, como lo ve la caja al verificarlo. */
export interface ResumenCanje {
  tipo: 'RECOMPENSA' | 'DESCUENTO';
  concepto: string;
  puntos: number;
  monto: number | null;
  recompensaId: number | null;
}

export interface ResultadoRegistro {
  clienteId: number;
  nombre: string;
  /** false = el teléfono ya tenía cuenta Starly (por este u otro negocio); nunca se duplica. */
  esNuevo: boolean;
  /** true = ya era cliente de este negocio; se devuelve su registro para asignarle puntos. */
  yaRegistrado: boolean;
}

export interface EstadisticasEmpresa {
  clientes: number;
  puntosOtorgados: number;
  canjes: number;
}

/** Estadísticas del plan Premium (GET /empresa/estadisticas/avanzadas). */
export interface EstadisticasAvanzadas {
  clientesActivos: number;
  clientesInactivos: number;
  nuevosEsteMes: number;
  diasInactivo: number;
  topClientes: { id: number; nombre: string; puntos: number }[];
  topRecompensas: { nombre: string; canjes: number }[];
  /** Últimos 6 meses, del más antiguo al actual; mes = "2026-11". */
  tendencia: { mes: string; puntos: number; canjes: number }[];
}

export interface EmpresaAdmin {
  empresa: Empresa;
  email: string | null;
  estado: EstadoSuscripcion;
  pagadoHasta: string | null;
  diasRestantes: number;
  clientes: number;
}

export interface Pago {
  id: number;
  monto: number;
  metodo: string;
  referencia: string;
  fecha: string;
  cubreHasta: string;
}

export interface EstadisticasAdmin {
  empresasActivas: number;
  empresasVencidas: number;
  clientes: number;
  ingresosMes: number;
}

export interface NuevaEmpresa {
  nombre: string;
  categoria: string;
  color: string;
  plan: PlanId;
  email: string;
  password: string;
  metodoPago: MetodoPagoId;
  referencia: string;
}

/** Error de negocio de la API: { codigo, mensaje }. */
export interface ErrorApi {
  codigo: string;
  mensaje: string;
}

// ----- Catálogos (mismos valores que los enums de Kotlin y Laravel) -----

export const MESES_VIGENCIA_PUNTOS = 3;

/** Regla con la que arranca todo negocio: 1 punto por cada $10. Cada negocio puede cambiarla. */
export const REGLA_PREDETERMINADA: ReglaPuntos = { monto: 10, puntos: 1, valorPunto: 1 };
export const MONTO_MAXIMO_COMPRA = 50000;

/**
 * Puntos de una compra con la regla del negocio: proporcional y sin fracciones (misma cuenta que
 * Empresa::puntosPorCompra en Laravel, que es quien los da de verdad). Aquí solo es la vista previa.
 */
export function puntosPorCompra(monto: number, regla: ReglaPuntos = REGLA_PREDETERMINADA): number {
  const centavos = Math.round(monto * 100);
  return centavos > 0 ? Math.floor((centavos * regla.puntos) / (regla.monto * 100)) : 0;
}

/**
 * Descuento de hasta $pesos con puntos: [puntos, descuento real]. Hacia abajo, para que el descuento sea
 * siempre puntos × valor exacto (misma cuenta que Empresa::descuentoConPuntos en Laravel).
 */
export function descuentoConPuntos(pesos: number, regla: ReglaPuntos = REGLA_PREDETERMINADA): [number, number] {
  const centavosPunto = Math.round(regla.valorPunto * 100);
  const puntos = Math.floor(Math.round(pesos * 100) / centavosPunto);
  return [puntos, (puntos * centavosPunto) / 100];
}

/** Lo que tiene que gastar el cliente para juntar esos puntos. */
export function gastoParaPuntos(puntos: number, regla: ReglaPuntos = REGLA_PREDETERMINADA): number {
  return Math.ceil((puntos * regla.monto * 100) / regla.puntos) / 100;
}

export const TIPOS_RECOMPENSA: { id: TipoRecompensa; etiqueta: string }[] = [
  { id: 'PRODUCTO_GRATIS', etiqueta: 'Producto gratis' },
  { id: 'DESCUENTO', etiqueta: 'Descuento' },
];

/**
 * Mismos valores que App\Enums\Plan del backend (precio, límite de recompensas, funciones Premium).
 * Los clientes son ilimitados y hay soporte técnico en ambos planes.
 */
export const PLANES: {
  id: PlanId;
  etiqueta: string;
  precioMensual: number;
  /** Recompensas activas a la vez; null = sin límite. */
  limiteRecompensas: number | null;
  /** Cajeros activos además del dueño. */
  limiteCajeros: number;
  /** Días de bitácora que puede consultar el dueño. */
  diasBitacora: number;
  esPremium: boolean;
  beneficios: string[];
}[] = [
  {
    id: 'BASICO',
    etiqueta: 'Básico',
    precioMensual: 499,
    limiteRecompensas: 3,
    limiteCajeros: 2,
    diasBitacora: 30,
    esPremium: false,
    beneficios: [
      'Clientes ilimitados',
      'Dueño + 2 cajeros',
      'Hasta 3 recompensas activas',
      'Regla de puntos, descuentos, corte del día y tickets',
      'Bitácora de los últimos 30 días',
      'Soporte técnico (respuesta en 48 h)',
    ],
  },
  {
    id: 'PREMIUM',
    etiqueta: 'Premium',
    precioMensual: 999,
    limiteRecompensas: null,
    limiteCajeros: 10,
    diasBitacora: 365,
    esPremium: true,
    beneficios: [
      'Clientes y recompensas ilimitados',
      'Dueño + 10 cajeros',
      'Bitácora de 12 meses',
      'Estadísticas avanzadas',
      'Exportar clientes a Excel',
      'Soporte técnico prioritario (mismo día)',
    ],
  },
];

export const METODOS_PAGO: { id: MetodoPagoId; etiqueta: string }[] = [
  { id: 'EFECTIVO', etiqueta: 'Efectivo' },
  { id: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
  { id: 'TARJETA', etiqueta: 'Tarjeta' },
];

export function planDesde(etiqueta: string) {
  return PLANES.find((p) => p.etiqueta === etiqueta) ?? PLANES[0];
}

export function etiquetaTipo(tipo: TipoRecompensa) {
  return TIPOS_RECOMPENSA.find((t) => t.id === tipo)?.etiqueta ?? tipo;
}
