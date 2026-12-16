import {
  addDoc, collection, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, Timestamp, where
} from 'firebase/firestore/lite';
import { db } from '../config/firebase.js';
import { UserError } from '../domain/errors.js';
import { assertTransition, decodeCart, encodeCart, newOrderCode, priceOrder, restoredStock } from '../domain/order.js';

export const MAX_PAID = 2000; // tope de lecturas por consulta
const MAX_OPEN = 200;

const orders = collection(db, 'orders');
const productRef = id => doc(db, 'products', id);

function toOrder(snap) {
  const data = snap.data();
  return { ...data, id: snap.id, createdAt: data.createdAt.toDate(), paidAt: data.paidAt?.toDate() ?? null };
}

// ---------- Cliente ----------

export const place = order => addDoc(orders, { ...order, status: 'pending', createdAt: serverTimestamp() });

// ---------- Cajero y admin ----------

export async function listOpen() {
  const snap = await getDocs(query(orders, where('status', 'in', ['pending', 'approved']), limit(MAX_OPEN)));
  return snap.docs.map(toOrder).sort((a, b) => a.createdAt - b.createdAt);
}

export async function listPaidSince(date) {
  const snap = await getDocs(query(
    orders, where('paidAt', '>=', Timestamp.fromDate(date)), orderBy('paidAt', 'desc'), limit(MAX_PAID)
  ));
  return snap.docs.map(toOrder);
}

async function readProducts(tx, ids) {
  const snaps = await Promise.all(ids.map(id => tx.get(productRef(id))));
  return new Map(snaps.filter(s => s.exists()).map(s => [s.id, s.data()]));
}

const stamp = uid => ({ updatedAt: serverTimestamp(), updatedBy: uid });

function writeStock(tx, newStock, uid) {
  for (const [id, stock] of Object.entries(newStock)) tx.update(productRef(id), { stock, ...stamp(uid) });
}

// Cambia el estado dentro de una transacción: el pedido y el stock cambian juntos o no cambia nada.
function transition(id, to, uid, work = async () => ({})) {
  return runTransaction(db, async tx => {
    const ref = doc(orders, id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new UserError('Ese pedido ya no existe.');
    const order = snap.data();
    assertTransition(order.status, to);
    const extra = await work(tx, order);
    tx.update(ref, { ...extra, status: to, ...stamp(uid) });
  });
}

export const approve = (id, uid) => transition(id, 'approved', uid, async (tx, order) => {
  const quantities = decodeCart(order.cart);
  const { items, total, newStock } = priceOrder(await readProducts(tx, Object.keys(quantities)), quantities);
  writeStock(tx, newStock, uid);
  return { items, total };
});

export const reject = (id, uid) => transition(id, 'rejected', uid);

export const confirmPayment = (id, uid) =>
  transition(id, 'paid', uid, async () => ({ paidAt: serverTimestamp() }));

export const cancel = (id, uid) => transition(id, 'cancelled', uid, async (tx, order) => {
  const products = await readProducts(tx, order.items.map(i => i.productId));
  writeStock(tx, restoredStock(products, order.items), uid);
  return {};
});

// Venta en el local, ya cobrada.
export function registerSale({ quantities, channel }, uid) {
  return runTransaction(db, async tx => {
    const { items, total, newStock } = priceOrder(await readProducts(tx, Object.keys(quantities)), quantities);
    writeStock(tx, newStock, uid);
    tx.set(doc(orders), {
      code: newOrderCode(), name: 'Venta en el local', phone: '', channel, details: '',
      cart: encodeCart(quantities), items, total, status: 'paid',
      createdAt: serverTimestamp(), paidAt: serverTimestamp(), ...stamp(uid)
    });
    return total;
  });
}
