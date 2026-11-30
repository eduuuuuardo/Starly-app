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

function aRgb(hex: string): number[] {
  const limpio = hex.replace('#', '');
  const n = parseInt(limpio.length === 6 ? limpio : '5B3DF5', 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Color oscurecido un t% (lerp hacia negro, como gradienteEmpresa en Kotlin). */
function oscurecerRgb(rgb: number[], t: number): number[] {
  return rgb.map((v) => Math.round(v * (1 - t)));
}

/** Contraste WCAG del texto blanco sobre el color. */
function contrasteConBlanco(rgb: number[]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

/**
 * Degradado a partir del color de marca de una empresa. El color lo elige cada negocio, así que si es
 * claro se oscurece lo necesario para que el texto encima se lea: 5.8:1 para el blanco deja también
 * el texto secundario (blanco al 82%, --blanco-suave) por arriba del mínimo de 4.5:1.
 */
export function gradienteEmpresa(color: string): string {
  let inicio = aRgb(color);
  for (let t = 0.05; contrasteConBlanco(inicio) < 5.8 && t <= 0.6; t += 0.05) {
    inicio = oscurecerRgb(aRgb(color), t);
  }
  const fin = oscurecerRgb(inicio, 0.35);
  return `linear-gradient(to bottom right, rgb(${inicio.join(' ')}), rgb(${fin.join(' ')}))`;
}

export function generarPassword(): string {
  return `Starly${Math.floor(1000 + Math.random() * 9000)}`;
}

/** "5512345678" -> "55 1234 5678"; otros largos se muestran tal cual. */
export function formatearTelefono(tel: string | null | undefined): string {
  if (!tel) return '';
  return tel.length === 10 ? `${tel.slice(0, 2)} ${tel.slice(2, 6)} ${tel.slice(6)}` : tel;
}

/** Minúsculas y sin acentos, para comparar nombres ("María" ~ "maria"). */
export function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
