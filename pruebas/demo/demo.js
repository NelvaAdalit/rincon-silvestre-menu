// Base de datos de mentira para "npm run demo" y las pruebas E2E. No entra en producción.
// Vive en el localStorage del navegador: para reiniciarla, borra los datos del sitio.
import { UserError } from '../../src/domain/errors.js';
import { assertTransition, decodeCart, encodeCart, newOrderCode, priceOrder, restoredStock } from '../../src/domain/order.js';
import { SEED_PRODUCTS } from '../../src/data/seed-catalog.js';

const KEY = 'rincon-demo';

function initialState() {
  const products = SEED_PRODUCTS.map((p, i) => ({ ...p, stock: [20, 4, 0, null][i % 4] }));
  const noStock = new Map(products.map(p => [p.id, { ...p, stock: null }]));
  const ids = products.map(p => p.id);
  // Ventas de ejemplo, siempre iguales, en los últimos 30 días.
  const orders = Array.from({ length: 60 }, (_, i) => {
    const quantities = { [ids[(i * i) % 4]]: 1 + (i % 3), [ids[4 + (i % 8)]]: 1 + (i % 2) };
    const date = new Date(Date.now() - (i * 12 + (i % 5)) * 3_600_000).toISOString();
    const { items, total } = priceOrder(noStock, quantities);
    return {
      id: `demo-${i}`, code: `DEMO${String(i).padStart(2, '0')}`, name: 'Venta de ejemplo', phone: '', details: '',
      channel: ['mesa', 'llevar', 'delivery'][i % 3], cart: encodeCart(quantities), items, total,
      status: 'paid', createdAt: date, paidAt: date
    };
  });
  return { products, orders };
}

const read = () => JSON.parse(localStorage.getItem(KEY)) ?? initialState();

// Lee, modifica y guarda. Si algo lanza un error, no se guarda nada (como una transacción).
async function change(work) {
  const state = read();
  const result = work(state, new Map(state.products.map(p => [p.id, p])));
  localStorage.setItem(KEY, JSON.stringify(state));
  return result;
}

const setStock = (products, newStock) =>
  Object.entries(newStock).forEach(([id, stock]) => { products.get(id).stock = stock; });
const toOrder = o => ({ ...o, createdAt: new Date(o.createdAt), paidAt: o.paidAt ? new Date(o.paidAt) : null });
const now = () => new Date().toISOString();

const transition = (id, to, work = () => {}) => change((state, products) => {
  const order = state.orders.find(o => o.id === id);
  assertTransition(order.status, to);
  work(order, products);
  order.status = to;
});

export const catalog = {
  listActive: async () => read().products.filter(p => p.active),
  listAll: async () => read().products,
  seed: async () => {},
  update: (id, changes, expectedStock) => change((_, products) => {
    const product = products.get(id);
    if ('stock' in changes && product.stock !== expectedStock) {
      throw new UserError('El stock cambió mientras editabas. Revisa el valor actualizado.');
    }
    Object.assign(product, changes);
  })
};

export const orders = {
  MAX_PAID: 2000,
  place: order => change(state => {
    state.orders.push({ ...order, id: crypto.randomUUID(), status: 'pending', createdAt: now() });
  }),
  listOpen: async () => read().orders.filter(o => ['pending', 'approved'].includes(o.status)).map(toOrder),
  listPaidSince: async date =>
    read().orders.map(toOrder).filter(o => o.paidAt >= date && o.paidAt).sort((a, b) => b.paidAt - a.paidAt),
  approve: id => transition(id, 'approved', (order, products) => {
    const { items, total, newStock } = priceOrder(products, decodeCart(order.cart));
    setStock(products, newStock);
    Object.assign(order, { items, total });
  }),
  reject: id => transition(id, 'rejected'),
  confirmPayment: id => transition(id, 'paid', order => { order.paidAt = now(); }),
  cancel: id => transition(id, 'cancelled', (order, products) =>
    setStock(products, restoredStock(products, order.items))),
  registerSale: ({ quantities, channel }) => change((state, products) => {
    const { items, total, newStock } = priceOrder(products, quantities);
    setStock(products, newStock);
    state.orders.push({
      id: crypto.randomUUID(), code: newOrderCode(), name: 'Venta en el local', phone: '', details: '', channel,
      cart: encodeCart(quantities), items, total, status: 'paid', createdAt: now(), paidAt: now()
    });
    return total;
  })
};

// Entra con cualquier contraseña. Un correo que empieza con "cajero" entra como cajero; el resto, como admin.
let notify = () => {};
export const auth = {
  onChange: listener => { notify = listener; listener(null); },
  signIn: async email => notify({ uid: email.startsWith('cajero') ? 'cajero' : 'admin', email, metadata: { lastSignInTime: new Date().toISOString() } }),
  signOut: async () => notify(null),
  resetPassword: async () => {},
  getRole: async uid => uid
};
