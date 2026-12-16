// Reglas de un pedido, sin saber de Firebase ni de la pantalla.
//
//   pending ──aprobar──> approved ──pago confirmado──> paid
//      │                    │                            │
//   rechazar             cancelar                  anular (solo admin)
//      ▼                    ▼                            ▼
//   rejected            cancelled                    cancelled
//
// El stock se descuenta al aprobar y se devuelve al cancelar.
import { UserError } from './errors.js';
import { MAX_PER_ORDER, roundMoney } from './product.js';

const TRANSITIONS = {
  pending: ['approved', 'rejected'],
  approved: ['paid', 'cancelled'],
  paid: ['cancelled']
};

export function assertTransition(from, to) {
  if (!TRANSITIONS[from]?.includes(to)) {
    throw new UserError('Otra persona ya cambió este pedido. Se actualizó la lista.');
  }
}

// El carrito viaja como texto, "c1:2,b3:1", porque así firestore.rules puede validarlo entero.
// No lleva precios: los pone el sistema al aprobar, nunca el cliente.
export const encodeCart = quantities =>
  Object.entries(quantities).map(([id, qty]) => `${id}:${qty}`).join(',');

export function decodeCart(text) {
  return Object.fromEntries(text.split(',').map(part => {
    const [id, qty] = part.split(':');
    return [id, Number(qty)];
  }));
}

// Sin letras ni números que se confundan (0/O, 1/I).
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newOrderCode = () =>
  [...crypto.getRandomValues(new Uint8Array(6))].map(n => CODE_CHARS[n % 32]).join('');

// Devuelve el número con código de país, o null si no es válido. 8 dígitos = celular de Bolivia.
export function normalizePhone(text) {
  const digits = String(text).replace(/\D/g, '');
  if (/^[67]\d{7}$/.test(digits)) return `591${digits}`;
  return /^\d{10,15}$/.test(digits) ? digits : null;
}

// products: Map id -> producto recién leído de la base. quantities: { id: cantidad }
export function priceOrder(products, quantities) {
  const entries = Object.entries(quantities);
  if (!entries.length) throw new UserError('Agrega al menos un producto.');

  const items = [];
  const newStock = {};
  for (const [id, qty] of entries) {
    const product = products.get(id);
    if (!product) throw new UserError('Uno de los productos ya no existe.');
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_PER_ORDER) throw new UserError('Hay una cantidad inválida.');
    if (product.stock !== null) {
      if (product.stock < qty) {
        throw new UserError(`No alcanza el stock de ${product.title}: quedan ${product.stock}.`);
      }
      newStock[id] = product.stock - qty;
    }
    items.push({ productId: id, title: product.title, price: product.price, qty, tracked: product.stock !== null });
  }
  return { items, total: roundMoney(items.reduce((sum, i) => sum + i.price * i.qty, 0)), newStock };
}

// Stock que se devuelve al cancelar. Solo lo que de verdad se descontó.
export function restoredStock(products, items) {
  const newStock = {};
  for (const { productId, qty, tracked } of items) {
    const product = products.get(productId);
    if (tracked && product && product.stock !== null) newStock[productId] = product.stock + qty;
  }
  return newStock;
}
