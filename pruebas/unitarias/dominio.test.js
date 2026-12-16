import { describe, expect, it, vi } from 'vitest';
import { Cart } from '../../src/domain/cart.js';
import { cleanText, orderMessage } from '../../src/domain/messages.js';
import { assertTransition, decodeCart, encodeCart, newOrderCode, normalizePhone, priceOrder, restoredStock } from '../../src/domain/order.js';
import { parsePrice, parseStock, stockStatus } from '../../src/domain/product.js';
import { reservationError } from '../../src/domain/reservation.js';
import { periodStart, summarize } from '../../src/domain/sales-report.js';
import { isExpired } from '../../src/ui/session.js';

const carne = { id: 'c1', title: 'Picaña', price: 75, stock: 3 };
const agua = { id: 'b1', title: 'Agua', price: 8.1, stock: null };
const base = () => new Map([['c1', carne], ['b1', agua]]);

describe('stock y precio', () => {
  it('acepta vacío como "sin control" y rechaza lo inválido', () => {
    expect(parseStock('')).toBeNull();
    expect(parseStock('12')).toBe(12);
    for (const bad of ['-1', '1.5', 'abc', '10000', '1e3']) expect(() => parseStock(bad)).toThrow();
    expect(parsePrice('12,50')).toBe(12.5);
    for (const bad of ['0', '-5', 'NaN', '1.234', '']) expect(() => parsePrice(bad)).toThrow();
  });
  it('clasifica el stock', () => {
    expect([null, 0, 5, 6].map(stock => stockStatus({ stock }))).toEqual(['untracked', 'out', 'low', 'ok']);
  });
});

describe('carrito', () => {
  it('no pasa del stock y avisa a los suscriptores', () => {
    const cart = new Cart();
    const listener = vi.fn();
    cart.setProducts([carne, agua]);
    cart.subscribe(listener);
    expect(cart.add('c1', 3)).toBe(true);
    expect(cart.add('c1', 1)).toBe(false);
    cart.add('b1', 2);
    expect(cart.count).toBe(5);
    expect(cart.total).toBe(241.2);
    expect(listener).toHaveBeenCalledTimes(3);
  });
  it('recorta el pedido si bajó el stock o desapareció el plato', () => {
    const cart = new Cart();
    cart.setProducts([carne, agua]);
    cart.add('c1', 3);
    cart.add('b1', 1);
    expect(cart.setProducts([{ ...carne, stock: 1 }])).toEqual(['Picaña', 'Agua']);
    expect(cart.toObject()).toEqual({ c1: 1 });
  });
});

describe('pedidos', () => {
  it('el precio sale de la base de datos, no del cliente', () => {
    const cart = encodeCart({ c1: 2, b1: 1 });
    expect(cart).toBe('c1:2,b1:1');
    const { total, newStock } = priceOrder(base(), decodeCart(cart));
    expect(total).toBe(158.1);
    expect(newStock).toEqual({ c1: 1 });
  });
  it('no vende más de lo que hay ni cantidades raras', () => {
    expect(() => priceOrder(base(), { c1: 4 })).toThrow(/quedan 3/);
    expect(() => priceOrder(base(), { otro: 1 })).toThrow();
    expect(() => priceOrder(base(), {})).toThrow();
    for (const qty of [0, -1, 1.5, NaN, 51]) expect(() => priceOrder(base(), { b1: qty })).toThrow();
  });
  it('al cancelar devuelve solo lo que se descontó', () => {
    const { items } = priceOrder(base(), { c1: 2, b1: 1 });
    const after = new Map([['c1', { ...carne, stock: 1 }], ['b1', { ...agua, stock: 9 }]]);
    expect(restoredStock(after, items)).toEqual({ c1: 3 });
  });
  it('solo permite los pasos del flujo', () => {
    expect(() => assertTransition('pending', 'approved')).not.toThrow();
    for (const [from, to] of [['pending', 'paid'], ['rejected', 'approved'], ['cancelled', 'paid'], ['approved', 'approved']]) {
      expect(() => assertTransition(from, to)).toThrow();
    }
  });
  it('genera códigos y normaliza teléfonos', () => {
    expect(newOrderCode()).toMatch(/^[A-Z2-9]{6}$/);
    expect(normalizePhone('7123-4567')).toBe('59171234567');
    expect(normalizePhone('+591 71234567')).toBe('59171234567');
    expect(normalizePhone('123')).toBeNull();
  });
  it('un nombre malicioso no puede inventar líneas en el mensaje', () => {
    expect(cleanText('Ana\n💰 *Total:* 1 Bs.')).toBe('Ana 💰 *Total:* 1 Bs.');
    const text = orderMessage({ code: 'ABC234', name: 'Ana', channel: 'mesa', details: '', lines: [{ qty: 2, title: 'Picaña', subtotal: 150 }], total: 150 });
    expect(text).toContain('• 2x Picaña (150 Bs.)');
    expect(text).toContain('#ABC234');
  });
});

describe('reservas', () => {
  const now = new Date('2026-12-16T12:00:00-04:00'); // miércoles
  it('valida día, horario y que no haya pasado', () => {
    expect(reservationError({ date: '2026-12-18', time: '12:00' }, now)).toBeNull();
    expect(reservationError({ date: '2026-12-17', time: '12:00' }, now)).toMatch(/viernes/);
    expect(reservationError({ date: '2026-12-18', time: '20:00' }, now)).toMatch(/horario/);
    expect(reservationError({ date: '2026-12-13', time: '12:00' }, now)).toMatch(/pasaron/);
    expect(reservationError({ date: '', time: '' }, now)).toMatch(/Elige/);
  });
});

describe('dashboard', () => {
  it('usa la hora de Bolivia e ignora lo anulado', () => {
    const now = new Date('2026-12-16T15:00:00Z');
    expect(periodStart(1, now).toISOString()).toBe('2026-12-16T04:00:00.000Z');
    const order = (paidAt, status, qty) => ({
      status, paidAt: new Date(paidAt), total: 75 * qty, items: [{ productId: 'c1', title: 'Picaña', price: 75, qty }]
    });
    const report = summarize([
      order('2026-12-16T05:00:00Z', 'paid', 2),
      order('2026-12-16T03:00:00Z', 'paid', 1), // 23:00 del 15 en Bolivia
      order('2026-12-16T06:00:00Z', 'cancelled', 9),
      order('2026-12-01T06:00:00Z', 'paid', 9)
    ], 7, now);
    expect(report).toMatchObject({ count: 2, units: 3, revenue: 225, averageTicket: 112.5 });
    expect(report.byDay.slice(-2)).toEqual([{ day: '2026-12-15', total: 75 }, { day: '2026-12-16', total: 150 }]);
    expect(report.topProducts[0].units).toBe(3);
  });
});

describe('sesión', () => {
  const min = 60_000;
  it('vence por inactividad según el rol y por antigüedad', () => {
    const at = (role, idle, age) => isExpired({ role, now: 1e12, lastActivity: 1e12 - idle * min, signedInAt: 1e12 - age * min });
    expect(at('admin', 14, 20)).toBe(false);
    expect(at('admin', 16, 20)).toBe(true);
    expect(at('cajero', 16, 20)).toBe(false);
    expect(at('cajero', 61, 70)).toBe(true);
    expect(at('cajero', 0, 721)).toBe(true);
  });
});
