/** Formatos de la app (mismos que Componentes.kt y Fechas.kt). */

/** 1370 -> "1,370" */
export function formatearPuntos(n: number): string {
  const miles = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return n < 0 ? `-${miles}` : miles;
}

/** 999 -> "$999 MXN" */
export function formatearDinero(pesos: number): string {
  return `$${formatearPuntos(pesos)} MXN`;
}

const dos = (n: number) => n.toString().padStart(2, '0');

/** "2026-11-27" (o ISO con hora) -> "27/11/2026" */
export function formatearFecha(valor: string | null | undefined): string {
  if (!valor) return '—';
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (soloFecha) return `${soloFecha[3]}/${soloFecha[2]}/${soloFecha[1]}`;
  const d = new Date(valor);
  if (isNaN(d.getTime())) return valor;
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** ISO 8601 -> "27/11/2026 17:10" */
export function formatearFechaHora(valor: string | null | undefined): string {
  if (!valor) return '—';
  const d = new Date(valor);
  if (isNaN(d.getTime())) return formatearFecha(valor);
  return `${formatearFecha(valor)} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Hoy y dentro de un mes, "dd/MM/yyyy" (vigencia de una suscripción nueva). */
export function vigenciaDeUnMes(): [string, string] {
  const hoy = new Date();
  const hasta = new Date(hoy);
  hasta.setMonth(hasta.getMonth() + 1);
  if (hasta.getDate() !== hoy.getDate()) hasta.setDate(0); // 31 ene -> 28/29 feb (como addMonthNoOverflow)
  const f = (d: Date) => `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`;
  return [f(hoy), f(hasta)];
}

const patronCorreo = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export function esCorreoValido(correo: string): boolean {
  return patronCorreo.test(correo.trim());
}

/** "#8D5B4C" -> mismo color oscurecido un 35% (lerp hacia negro, como gradienteEmpresa en Kotlin). */
function oscurecer(hex: string, t = 0.35): string {
  const limpio = hex.replace('#', '');
  const n = parseInt(limpio.length === 6 ? limpio : '5B3DF5', 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - t)));
  return `rgb(${c.join(' ')})`;
}

/** Degradado a partir del color de marca de una empresa. */
export function gradienteEmpresa(color: string): string {
  return `linear-gradient(to bottom right, ${color}, ${oscurecer(color)})`;
}

export function generarPassword(): string {
  return `Starly${Math.floor(1000 + Math.random() * 9000)}`;
}
