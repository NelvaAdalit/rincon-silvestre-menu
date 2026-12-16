// Textos de WhatsApp, del cliente al restaurante y al revés.
import { BUSINESS, CHANNELS } from '../config/business.js';
import { formatBs } from './product.js';

// Una sola línea y sin caracteres de control, para que nadie falsifique líneas del pedido.
export function cleanText(value, max = 200) {
  return String(value ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export const whatsappUrl = (text, phone = BUSINESS.whatsapp) =>
  `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;

const itemLines = lines => lines.map(l => `• ${l.qty}x ${l.title} (${formatBs(l.subtotal)})`).join('\n');

export function orderMessage({ code, name, channel, details, lines, total }) {
  return [
    '¡Hola Rincón Silvestre! 🔥',
    'Quiero realizar un pedido desde el Menú Web:',
    '',
    ...(code ? [`🧾 *Pedido:* #${code}`] : []),
    `👤 *Cliente:* ${name}`,
    `📍 *Tipo de Servicio:* ${CHANNELS[channel]}`,
    `📋 *Detalle/Dirección:* ${details || '-'}`,
    ...(channel === 'delivery'
      ? ['📍 *Ubicación GPS:* [⚠️ OBLIGATORIO: Adjunte su ubicación en tiempo real/actual aquí en el chat de WhatsApp]']
      : []),
    '',
    '🍖 *PEDIDO:*',
    itemLines(lines),
    '',
    `💰 *Total estimado:* ${formatBs(total)}`,
    '',
    '¿Me confirman disponibilidad de los platos para que pueda realizar el pago por transferencia/QR? ¡Muchas gracias!'
  ].join('\n');
}

export function reservationMessage({ name, date, time, people, location, details, lines, total }) {
  const preOrder = lines.length
    ? ['', '🍖 *PRE-PEDIDO INCLUIDO:*', itemLines(lines), `💰 *Total estimado consumo:* ${formatBs(total)}`]
    : [];
  return [
    '¡Hola Rincón Silvestre! 🔥',
    'Quiero solicitar una reserva de mesa:',
    '',
    `👤 *Nombre:* ${name}`,
    `📅 *Fecha:* ${date}`,
    `⏰ *Hora:* ${time}`,
    `👥 *Personas:* ${people}`,
    `📍 *Ubicación:* ${location}`,
    ...(details ? [`💬 *Comentario adicional:* ${details}`] : []),
    ...preOrder,
    '',
    lines.length
      ? '¿Tienen disponibilidad de mesa y stock de los platos/bebidas solicitados para confirmar? ¡Muchas gracias!'
      : '¿Tienen disponibilidad de mesa para esa fecha y hora? ¡Muchas gracias!'
  ].join('\n');
}

// Mensajes que el cajero envía al cliente según el estado del pedido.
export function customerMessage(order) {
  const greeting = `Hola ${order.name}, te escribimos de Rincón Silvestre.`;
  if (order.status === 'rejected') {
    return `${greeting} Lamentablemente no podemos atender tu pedido #${order.code} porque nos falta disponibilidad. No realices ningún pago. ¿Quieres que te ayudemos a elegir otra opción?`;
  }
  return [
    `${greeting} Tu pedido #${order.code} está confirmado ✅`,
    '',
    ...order.items.map(i => `• ${i.qty}x ${i.title}`),
    `*Total a pagar:* ${formatBs(order.total)}`,
    '',
    'Enseguida te enviamos el código QR para el pago.'
  ].join('\n');
}
