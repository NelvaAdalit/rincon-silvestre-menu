// Ataca firestore.rules como lo haría alguien con la consola del navegador abierta.
// Necesita Java. Se ejecuta con: npm run test:rules
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env;
const nowSeconds = () => Math.floor(Date.now() / 1000);
const as = (uid, auth_time = nowSeconds()) => env.authenticatedContext(uid, { auth_time }).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const stamp = uid => ({ updatedAt: serverTimestamp(), updatedBy: uid });

const product = {
  category: 'cortes', title: 'Picaña', desc: 'Rica', price: 75, image: '/logo.webp', order: 0, stock: 5, active: true,
  updatedAt: new Date(), updatedBy: 'jefa'
};
const order = {
  code: 'ABC234', name: 'Ana', phone: '59171234567', channel: 'mesa', details: 'Patio', cart: 'c1:2,b1:1', status: 'pending'
};
const items = [{ productId: 'c1', title: 'Picaña', price: 75, qty: 2, tracked: true }];
const place = (db, changes = {}, id = 'nuevo') =>
  setDoc(doc(db, 'orders', id), { ...order, createdAt: serverTimestamp(), ...changes });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rincon', firestore: { rules: readFileSync('firestore.rules', 'utf8') }
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    const saved = { ...order, createdAt: new Date() };
    await Promise.all([
      setDoc(doc(db, 'staff/jefa'), { role: 'admin' }),
      setDoc(doc(db, 'staff/caja'), { role: 'cajero' }),
      setDoc(doc(db, 'products/c1'), product),
      setDoc(doc(db, 'products/oculto'), { ...product, active: false }),
      setDoc(doc(db, 'orders/pendiente'), saved),
      setDoc(doc(db, 'orders/aprobado'), { ...saved, status: 'approved', items, total: 150 }),
      setDoc(doc(db, 'orders/pagado'), { ...saved, status: 'paid', items, total: 150, paidAt: new Date() })
    ]);
  });
});

describe('cliente sin cuenta', () => {
  it('ve el menú, pero no lo oculto', async () => {
    await assertSucceeds(getDocs(query(collection(anon(), 'products'), where('active', '==', true))));
    await assertFails(getDocs(collection(anon(), 'products')));
    await assertFails(getDoc(doc(anon(), 'products/oculto')));
  });
  it('puede dejar un pedido pendiente', () => assertSucceeds(place(anon())));
  it('no puede ver, cambiar ni borrar pedidos, aunque sepa el id', async () => {
    await assertFails(getDoc(doc(anon(), 'orders/pendiente')));
    await assertFails(getDocs(collection(anon(), 'orders')));
    await assertFails(place(anon(), { name: 'Otro' }, 'pendiente'));
    await assertFails(updateDoc(doc(anon(), 'orders/pendiente'), { cart: 'c1:9' }));
    await assertFails(deleteDoc(doc(anon(), 'orders/pendiente')));
  });
  it('no puede poner su precio ni darse por pagado', async () => {
    await assertFails(place(anon(), { total: 1 }));
    await assertFails(place(anon(), { items }));
    await assertFails(place(anon(), { status: 'approved' }));
    await assertFails(place(anon(), { status: 'paid', phone: '', items, total: 1, paidAt: serverTimestamp(), ...stamp('jefa') }));
  });
  it('no puede mandar cantidades ni textos tramposos', async () => {
    for (const cart of ['c1:-1', 'c1:0', 'c1:100', 'c1:1.5', 'c1', '', 'c1:1,', 'c1:1;b1:1']) {
      await assertFails(place(anon(), { cart }));
    }
    await assertFails(place(anon(), { name: 'x'.repeat(61) }));
    await assertFails(place(anon(), { phone: '<script>' }));
    await assertFails(place(anon(), { createdAt: new Date(0) }));
  });
  it('no puede tocar precios ni stock', async () => {
    await assertFails(updateDoc(doc(anon(), 'products/c1'), { price: 1 }));
    await assertFails(updateDoc(doc(anon(), 'products/c1'), { stock: 0 }));
  });
});

describe('cuenta sin permiso', () => {
  it('no puede nombrarse admin ni leer datos', async () => {
    await assertFails(setDoc(doc(as('intruso'), 'staff/intruso'), { role: 'admin' }));
    await assertFails(getDoc(doc(as('intruso'), 'staff/jefa')));
    await assertFails(getDocs(collection(as('intruso'), 'orders')));
    await assertFails(updateDoc(doc(as('intruso'), 'products/c1'), { price: 1, ...stamp('intruso') }));
  });
});

describe('cajero', () => {
  const move = (id, changes, uid = 'caja') => updateDoc(doc(as(uid), 'orders', id), { ...changes, ...stamp(uid) });

  it('aprueba descontando stock en la misma operación', async () => {
    const db = as('caja');
    const batch = writeBatch(db);
    batch.update(doc(db, 'products/c1'), { stock: 3, ...stamp('caja') });
    batch.update(doc(db, 'orders/pendiente'), { status: 'approved', items, total: 150, ...stamp('caja') });
    await assertSucceeds(batch.commit());
  });
  it('rechaza, cobra y cancela', async () => {
    await assertSucceeds(move('pendiente', { status: 'rejected' }));
    await assertSucceeds(move('aprobado', { status: 'paid', paidAt: serverTimestamp() }));
  });
  it('no se salta pasos ni cambia el total al cobrar', async () => {
    await assertFails(move('pendiente', { status: 'paid', paidAt: serverTimestamp() }));
    await assertFails(move('aprobado', { status: 'paid', total: 1, paidAt: serverTimestamp() }));
    await assertFails(move('aprobado', { status: 'paid', phone: '59170000000', paidAt: serverTimestamp() }));
  });
  it('no anula ventas cobradas, no cambia precios, ni se asciende', async () => {
    await assertFails(move('pagado', { status: 'cancelled' }));
    await assertFails(updateDoc(doc(as('caja'), 'products/c1'), { price: 1, ...stamp('caja') }));
    await assertFails(updateDoc(doc(as('caja'), 'staff/caja'), { role: 'admin' }));
  });
  it('no firma a nombre de otra persona', () =>
    assertFails(updateDoc(doc(as('caja'), 'orders/pendiente'), { status: 'rejected', ...stamp('jefa') })));
  it('registra una venta en el local', () =>
    assertSucceeds(place(as('caja'), { phone: '', status: 'paid', items, total: 150, paidAt: serverTimestamp(), ...stamp('caja') })));
  it('pierde el acceso 12 horas después de ingresar', () =>
    assertFails(getDocs(collection(as('caja', nowSeconds() - 13 * 3600), 'orders'))));
});

describe('admin', () => {
  it('cambia stock y precio, y anula ventas', async () => {
    const db = as('jefa');
    await assertSucceeds(updateDoc(doc(db, 'products/c1'), { stock: 9, price: 80, ...stamp('jefa') }));
    await assertSucceeds(updateDoc(doc(db, 'products/c1'), { stock: null, ...stamp('jefa') }));
    await assertSucceeds(updateDoc(doc(db, 'orders/pagado'), { status: 'cancelled', ...stamp('jefa') }));
  });
  it('tampoco puede guardar datos inválidos ni borrar historial', async () => {
    const db = as('jefa');
    for (const bad of [{ stock: -1 }, { stock: 1.5 }, { price: 0 }, { image: 'javascript:alert(1)' }, { extra: 1 }]) {
      await assertFails(updateDoc(doc(db, 'products/c1'), { ...bad, ...stamp('jefa') }));
    }
    await assertFails(deleteDoc(doc(db, 'products/c1')));
    await assertFails(deleteDoc(doc(db, 'orders/pagado')));
  });
});
