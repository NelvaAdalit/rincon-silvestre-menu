import { LOW_STOCK } from '../config/business.js';
import { UserError } from './errors.js';

export const MAX_STOCK = 9999;
export const MAX_PER_ORDER = 50;

export function stockStatus(product) {
  if (product.stock === null) return 'untracked';
  if (product.stock <= 0) return 'out';
  return product.stock <= LOW_STOCK ? 'low' : 'ok';
}

export function maxOrderable(product) {
  return product.stock === null ? MAX_PER_ORDER : Math.min(product.stock, MAX_PER_ORDER);
}

// Vacío = sin control de stock.
export function parseStock(text) {
  const value = String(text).trim();
  if (value === '') return null;
  if (!/^\d{1,4}$/.test(value)) {
    throw new UserError(`El stock debe ser un número entero entre 0 y ${MAX_STOCK}.`);
  }
  return Number(value);
}

export function parsePrice(text) {
  const value = String(text).trim().replace(',', '.');
  const price = Number(value);
  if (!/^\d+(\.\d{1,2})?$/.test(value) || price <= 0 || price > 10000) {
    throw new UserError('El precio debe ser mayor a 0, con máximo dos decimales.');
  }
  return price;
}

// Evita errores de coma flotante al sumar precios (0.1 + 0.2).
export const roundMoney = value => Math.round(value * 100) / 100;

export const formatBs = value => `${Number.isInteger(value) ? value : value.toFixed(2)} Bs.`;
