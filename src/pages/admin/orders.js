// Bandeja del cajero: aprobar o rechazar, avisar al cliente y confirmar el pago.
import { CHANNELS } from '../../config/business.js';
import { customerMessage, whatsappUrl } from '../../domain/messages.js';
import { decodeCart } from '../../domain/order.js';
import { formatBs } from '../../domain/product.js';
import { confirmDialog } from '../../ui/dialog.js';
import { $, h, showError, showToast, skeleton, withBusy } from '../../ui/dom.js';

const REFRESH_MS = 15_000;
const timeFormat = new Intl.DateTimeFormat('es-BO', {
  timeZone: 'America/La_Paz', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
});

export function render(container, { orders, catalog, uid }) {
  let products = new Map();
  let rejected = []; // rechazados en esta sesión, para poder avisar al cliente

  const pendingList = h('div', { class: 'order-list' }, skeleton(3));
  const approvedList = h('div', { class: 'order-list' });
  const rejectedList = h('div', { class: 'order-list' });
  const rejectedSection = h('section', { hidden: true }, h('h2', {}, 'Rechazados: falta avisar'), rejectedList);
  container.append(
    h('section', {}, h('h2', {}, 'Por aprobar'), pendingList),
    h('section', {}, h('h2', {}, 'Aprobados, esperando pago'), approvedList),
    rejectedSection);

  const action = (label, style, work, done) => h('button', {
    type: 'button', class: `btn ${style}`, onclick: event => withBusy(event.currentTarget, async () => {
      try {
        await work();
        showToast(done);
      } finally {
        await refresh();
      }
    })
  }, label);

  const notifyLink = order => h('a', {
    class: 'btn btn-whatsapp', href: whatsappUrl(customerMessage(order), order.phone),
    target: '_blank', rel: 'noopener noreferrer'
  }, 'Avisar por WhatsApp');

  function card(order, ...actions) {
    // Pendiente: estimado con los precios de ahora. Aprobado: lo que quedó fijado.
    const items = order.items ?? Object.entries(decodeCart(order.cart)).map(([id, qty]) => {
      const product = products.get(id);
      return { title: product?.title ?? 'Producto desconocido', price: product?.price ?? 0, qty, stock: product?.stock ?? null };
    });
    const total = order.total ?? items.reduce((sum, i) => sum + i.price * i.qty, 0);
    return h('article', { class: 'order-card' },
      h('div', { class: 'order-head' },
        h('strong', {}, `#${order.code}`),
        h('span', { class: 'muted' }, timeFormat.format(order.createdAt))),
      h('p', {}, `${order.name} · +${order.phone}`),
      h('p', { class: 'muted' }, CHANNELS[order.channel] + (order.details ? ` · ${order.details}` : '')),
      h('ul', {}, items.map(i => h('li', {}, `${i.qty}x ${i.title}`,
        i.stock !== undefined && i.stock !== null
          ? h('span', { class: i.stock < i.qty ? 'stock-note short' : 'stock-note' }, ` (stock: ${i.stock})`)
          : null))),
      h('p', { class: 'order-total' }, formatBs(total)),
      h('div', { class: 'order-actions' }, ...actions));
  }

  const fill = (list, cards, empty) =>
    list.replaceChildren(...(cards.length ? cards : [h('p', { class: 'muted' }, empty)]));

  function draw(open) {
    const pending = open.filter(o => o.status === 'pending');
    const approved = open.filter(o => o.status === 'approved');
    $('pending-count').hidden = pending.length === 0;
    $('pending-count').textContent = pending.length;
    document.title = `${pending.length ? `(${pending.length}) ` : ''}Panel | Rincón Silvestre`;

    fill(pendingList, pending.map(order => card(order,
      action('Aprobar', 'btn-primary', () => orders.approve(order.id, uid),
        `Pedido #${order.code} aprobado. Avisa al cliente y envíale el QR.`),
      action('Rechazar', 'btn-outline', async () => {
        await orders.reject(order.id, uid);
        rejected.push({ ...order, status: 'rejected' });
      }, `Pedido #${order.code} rechazado. Avisa al cliente.`))), 'No hay pedidos por aprobar.');

    fill(approvedList, approved.map(order => card(order,
      notifyLink(order),
      h('button', {
        type: 'button', class: 'btn btn-primary', onclick: async event => {
          const button = event.currentTarget;
          const ok = await confirmDialog({
            title: `¿Llegaron los ${formatBs(order.total)}?`,
            text: 'Comprueba el depósito en la app del banco. Una captura del cliente no alcanza.',
            action: 'Sí, llegó el pago'
          });
          if (!ok) return;
          withBusy(button, async () => {
            try {
              await orders.confirmPayment(order.id, uid);
              showToast(`Pago del pedido #${order.code} confirmado.`);
            } finally {
              await refresh();
            }
          });
        }
      }, 'Confirmar pago'),
      action('Cancelar', 'btn-outline', () => orders.cancel(order.id, uid),
        `Pedido #${order.code} cancelado. El stock volvió.`))), 'Ninguno por ahora.');

    rejectedSection.hidden = rejected.length === 0;
    rejectedList.replaceChildren(...rejected.map(order => card(order,
      notifyLink(order),
      h('button', {
        type: 'button', class: 'btn btn-outline', onclick: () => {
          rejected = rejected.filter(o => o !== order);
          draw(open);
        }
      }, 'Listo'))));
  }

  async function refresh() {
    const [open, all] = await Promise.all([orders.listOpen(), catalog.listAll()]);
    products = new Map(all.map(p => [p.id, p]));
    draw(open);
  }

  refresh().catch(showError);
  // Solo consulta con la pestaña a la vista, para no gastar lecturas de Firebase.
  const timer = setInterval(() => {
    if (!document.hidden) refresh().catch(console.error);
  }, REFRESH_MS);
  return () => clearInterval(timer);
}
