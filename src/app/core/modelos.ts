/**
 * Modelos de la API de Starly (mismos campos que el JSON de Laravel y que Modelos.kt de la app Kotlin).
 * Fechas: "2026-11-27" (solo fecha) o ISO 8601 con hora. Colores: "#RRGGBB".
 */

export type Rol = 'CLIENTE' | 'EMPRESA' | 'ADMIN';
export type TipoRecompensa = 'PRODUCTO_GRATIS' | 'DESCUENTO';
export type EstadoSuscripcion = 'ACTIVA' | 'VENCIDA' | 'SUSPENDIDA';
export type PlanId = 'BASICO' | 'PREMIUM';
export type MetodoPagoId = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA';

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  empresaId: number | null;
  codigo: string | null;
}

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
  /** Comprobante del canje (CJ-000123); null en compras. */
  folio?: string | null;
  /** Folio del ticket de la caja del restaurante en compras. */
  ticket?: string | null;
  fecha: string;
}

export interface ClienteEmpresa {
  id: number;
  nombre: string;
  email: string;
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
  recompensa: string;
  puntos: number;
  /** ISO 8601 */
  expiraEn: string;
}

export interface ResultadoRegistro {
  clienteId: number;
  nombre: string;
  /** false = el correo ya tenía cuenta Starly (por este u otro negocio); nunca se duplica. */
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

/**
 * Los puntos los calcula el backend a partir del monto de la compra (config starly.pesos_por_punto):
 * 1 punto por cada PESOS_POR_PUNTO pesos, sin fracciones. Aquí solo se usa para la vista previa.
 */
export const PESOS_POR_PUNTO = 10;
export const MONTO_MAXIMO_COMPRA = 50000;

export function puntosPorCompra(monto: number): number {
  return monto > 0 ? Math.floor(Math.round(monto * 100) / 100 / PESOS_POR_PUNTO) : 0;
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
  esPremium: boolean;
  beneficios: string[];
}[] = [
  {
    id: 'BASICO',
    etiqueta: 'Básico',
    precioMensual: 499,
    limiteRecompensas: 3,
    esPremium: false,
    beneficios: ['Clientes ilimitados', 'Hasta 3 recompensas activas', 'Soporte técnico (respuesta en 48 h)'],
  },
  {
    id: 'PREMIUM',
    etiqueta: 'Premium',
    precioMensual: 999,
    limiteRecompensas: null,
    esPremium: true,
    beneficios: [
      'Clientes y recompensas ilimitados',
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
