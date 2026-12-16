// Comprobante PDF de 80 mm. Se carga aparte porque jsPDF es pesado.
import { jsPDF } from 'jspdf';
import { formatBs } from '../domain/product.js';

const LINE = 4;

export function downloadReceipt({ code, name, service, detailsLabel, details, lines, total }) {
  // Primero se mide el texto para saber el alto del ticket.
  const measure = new jsPDF({ unit: 'mm' }).setFont('Helvetica', 'normal').setFontSize(8);
  const nameText = measure.splitTextToSize(name, 54);
  const detailText = measure.splitTextToSize(details || '-', 50);
  const items = lines.map(l => ({ ...l, text: measure.splitTextToSize(`${l.qty}x   ${l.title}`, 50) }));
  const textLines = nameText.length + detailText.length + items.reduce((n, i) => n + i.text.length, 0);

  const doc = new jsPDF({ unit: 'mm', format: [80, 86 + textLines * LINE] });
  const margin = 6;
  let y = 12;

  const center = (text, size, style, gap) => {
    doc.setFont('Helvetica', style).setFontSize(size).text(text, 40, y, { align: 'center' });
    y += gap;
  };
  const field = (label, value, indent) => {
    doc.setFont('Helvetica', 'bold').setFontSize(8).text(label, margin, y);
    doc.setFont('Helvetica', 'normal').text(value, margin + indent, y);
    y += (Array.isArray(value) ? value.length : 1) * LINE;
  };
  const separator = () => {
    doc.setLineDashPattern([1, 1], 0).line(margin, y - 1, 74, y - 1);
    y += 4;
  };

  center('RINCÓN SILVESTRE', 13, 'bold', 5);
  center('Carnes a la Parrilla • Sabor & Tradición', 8, 'normal', 6);
  center('DETALLE DE PEDIDO (Por Confirmar)', 9, 'bold', 5);
  separator();
  if (code) field('Pedido:', `#${code}`, 14);
  field('Cliente:', nameText, 14);
  field('Servicio:', service, 14);
  field(`${detailsLabel}:`, detailText, 18);
  field('Fecha:', new Date().toLocaleString('es-BO'), 14);
  y += 1;
  separator();
  doc.setFont('Helvetica', 'bold').text('Cant  Detalle', margin, y);
  doc.text('Total', 74, y, { align: 'right' });
  y += LINE;
  doc.setFont('Helvetica', 'normal');
  for (const item of items) {
    doc.text(item.text, margin, y);
    doc.text(formatBs(item.subtotal), 74, y, { align: 'right' });
    y += item.text.length * LINE;
  }
  y += 1;
  separator();
  doc.setFont('Helvetica', 'bold').setFontSize(11).text('TOTAL ESTIMADO:', margin, y + 1);
  doc.text(formatBs(total), 74, y + 1, { align: 'right' });
  y += 9;
  center('¡Gracias por su preferencia!', 9, 'italic', 5);
  center('Sucre - Bolivia', 8, 'normal', 0);

  const safeName = name.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 40);
  doc.save(`Recibo_Rincon_${safeName}.pdf`);
}
