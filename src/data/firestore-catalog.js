import {
  collection, doc, getDocs, query, runTransaction, serverTimestamp, where, writeBatch
} from 'firebase/firestore/lite';
import { db } from '../config/firebase.js';
import { UserError } from '../domain/errors.js';
import { SEED_PRODUCTS } from './seed-catalog.js';

const products = collection(db, 'products');
const toProduct = snap => ({ id: snap.id, ...snap.data() });
const byOrder = (a, b) => a.category.localeCompare(b.category) || a.order - b.order;

export async function listActive() {
  const snap = await getDocs(query(products, where('active', '==', true)));
  return snap.docs.map(toProduct).sort(byOrder);
}

export async function listAll() {
  const snap = await getDocs(products);
  return snap.docs.map(toProduct).sort(byOrder);
}

export async function seed(uid) {
  if ((await listAll()).length) throw new UserError('El catálogo ya tiene productos.');
  const batch = writeBatch(db);
  for (const { id, ...data } of SEED_PRODUCTS) {
    batch.set(doc(products, id), { ...data, updatedAt: serverTimestamp(), updatedBy: uid });
  }
  await batch.commit();
}

// changes: { stock?, price?, active? }. expectedStock es el que el admin veía en pantalla:
// si entretanto hubo una venta, se rechaza en vez de pisar el dato nuevo.
export async function update(id, changes, expectedStock, uid) {
  await runTransaction(db, async tx => {
    const ref = doc(products, id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new UserError('Ese producto ya no existe.');
    const current = snap.data();

    if ('stock' in changes) {
      if (current.stock !== expectedStock) {
        throw new UserError('El stock cambió mientras editabas. Revisa el valor actualizado.');
      }
      tx.set(doc(collection(db, 'stockMovements')), {
        productId: id,
        title: current.title,
        before: current.stock,
        after: changes.stock,
        at: serverTimestamp(),
        by: uid
      });
    }
    tx.update(ref, { ...changes, updatedAt: serverTimestamp(), updatedBy: uid });
  });
}
