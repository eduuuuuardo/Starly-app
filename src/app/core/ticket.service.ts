/**
 * Tickets imprimibles de compras (VT-000123) y canjes (CJ-000123).
 * El cajero no escribe folios: el sistema los genera y, solo si alguien lo pide, aquí se imprime el ticket.
 * En la app Android se usa el diálogo de impresión del sistema (plugin nativo "Impresora", que también
 * permite guardar como PDF); en el navegador, window.print(). En pantalla el ticket nunca se ve.
 */
import { Injectable } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { formatearDinero, formatearFecha, formatearFechaHora, formatearPuntos } from './formato';
import type { CorteDia } from './modelos';

interface ImpresoraPlugin {
  imprimir(opciones: { titulo: string }): Promise<void>;
}
const Impresora = registerPlugin<ImpresoraPlugin>('Impresora');

export interface DatosTicket {
  negocio: string;
  folio: string;
  fecha: string;
  cliente: string;
  /** "Compra" o "Canje: 20% de descuento" */
  concepto: string;
  puntos: number;
  /** Total pagado (compras) o descuento aplicado con puntos. */
  monto?: number | null;
  /** Usuario de la caja que lo registró. */
  atendio?: string | null;
}

@Injectable({ providedIn: 'root' })
export class TicketService {
  imprimir(t: DatosTicket) {
    return this.mandar(htmlTicket(t), `Ticket ${t.folio}`);
  }

  /** Corte del día: totales y detalle por folio. */
  imprimirCorte(c: CorteDia, negocio: string, usuario: string | null = null) {
    return this.mandar(htmlCorte(c, negocio, usuario), `Corte ${c.fecha}`);
  }

  private async mandar(html: string, titulo: string) {
    let contenedor = document.getElementById('ticket-impresion');
    if (!contenedor) {
      contenedor = document.createElement('div');
      contenedor.id = 'ticket-impresion';
      document.body.appendChild(contenedor);
    }
    contenedor.innerHTML = html;

    if (Capacitor.isNativePlatform()) {
      await Impresora.imprimir({ titulo });
    } else {
      window.print();
    }
    // El ticket se queda oculto en la página: en Android el sistema lo lee mientras está abierto su diálogo.
  }
}

function esc(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function htmlTicket(t: DatosTicket): string {
  const esCompra = t.puntos > 0;
  const fila = (etiqueta: string, valor: string) =>
    `<div class="tk-fila"><span>${esc(etiqueta)}</span><span>${esc(valor)}</span></div>`;
  return `
    <p class="tk-negocio">${esc(t.negocio)}</p>
    <p class="tk-titulo">${esCompra ? 'Ticket de compra' : 'Comprobante de canje'}</p>
    <hr />
    ${fila('Folio', t.folio)}
    ${fila('Fecha', formatearFechaHora(t.fecha))}
    ${fila('Cliente', t.cliente)}
    ${t.atendio ? fila('Atendió', t.atendio) : ''}
    <hr />
    ${fila('Concepto', t.concepto)}
    ${t.monto != null ? fila(esCompra ? 'Total' : 'Descuento', formatearDinero(t.monto)) : ''}
    ${fila(esCompra ? 'Puntos ganados' : 'Puntos usados', (esCompra ? '+' : '-') + formatearPuntos(Math.abs(t.puntos)))}
    <hr />
    <p class="tk-pie">Gracias por tu visita · Starly</p>
  `;
}

function htmlCorte(c: CorteDia, negocio: string, usuario: string | null): string {
  const fila = (etiqueta: string, valor: string) =>
    `<div class="tk-fila"><span>${esc(etiqueta)}</span><span>${esc(valor)}</span></div>`;
  const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  const detalle = c.movimientos
    .map((m) => {
      const valor = m.monto != null ? (m.puntos > 0 ? formatearDinero(m.monto) : '-' + formatearDinero(m.monto)) : `${m.puntos} pts`;
      const marca = m.anulado ? ' (ANULADO)' : '';
      return fila(`${hora(m.fecha)} ${m.folio ?? ''}${marca}`, valor) + `<p style="margin:0 0 4px">${esc(m.titulo)} · ${esc(m.puntos > 0 && m.tipo !== 'ANULACION' ? 'Compra' : m.descripcion)}</p>`;
    })
    .join('');
  return `
    <p class="tk-negocio">${esc(negocio)}</p>
    <p class="tk-titulo">Corte Starly · ${esc(formatearFecha(c.fecha))}</p>
    ${usuario ? `<p class="tk-titulo">${esc(usuario)}</p>` : ''}
    <hr />
    ${fila(`Ventas con puntos (${c.ventas.cantidad})`, formatearDinero(c.ventas.monto))}
    ${fila('Puntos dados', '+' + formatearPuntos(c.ventas.puntos))}
    ${fila(`Descuentos con puntos (${c.descuentos.cantidad})`, '-' + formatearDinero(c.descuentos.monto))}
    ${fila(`Recompensas entregadas`, String(c.recompensas.cantidad))}
    ${fila('Puntos usados', formatearPuntos(c.descuentos.puntos + c.recompensas.puntos))}
    ${c.anulaciones ? fila('Movimientos anulados', String(c.anulaciones)) : ''}
    <hr />
    ${detalle || '<p>Sin movimientos.</p>'}
    <hr />
    <p class="tk-pie">Impreso ${esc(formatearFechaHora(new Date().toISOString()))}</p>
  `;
}
