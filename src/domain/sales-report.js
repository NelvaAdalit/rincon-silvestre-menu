import { BUSINESS } from '../config/business.js';
import { roundMoney } from './product.js';

const DAY = 86_400_000;
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS.timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
});

export const dayKey = date => dayFormat.format(date); // "2026-12-16"

// Medianoche en Bolivia de hace (days - 1) días: "7 días" incluye hoy.
export function periodStart(days, now = new Date()) {
  return new Date(new Date(`${dayKey(now)}T00:00:00-04:00`).getTime() - (days - 1) * DAY);
}

// Resume los pedidos pagados para el dashboard. Los anulados no cuentan.
export function summarize(orders, days, now = new Date()) {
  const start = periodStart(days, now);
  const byDay = new Map();
  for (let i = 0; i < days; i++) byDay.set(dayKey(new Date(start.getTime() + i * DAY)), 0);

  const products = new Map();
  let revenue = 0;
  let units = 0;
  let count = 0;

  for (const order of orders) {
    const key = dayKey(order.paidAt);
    if (order.status !== 'paid' || !byDay.has(key)) continue;
    count += 1;
    revenue += order.total;
    byDay.set(key, byDay.get(key) + order.total);
    for (const { productId, title, price, qty } of order.items) {
      const entry = products.get(productId) ?? { productId, title, units: 0, revenue: 0 };
      entry.units += qty;
      entry.revenue = roundMoney(entry.revenue + price * qty);
      products.set(productId, entry);
      units += qty;
    }
  }

  return {
    count,
    units,
    revenue: roundMoney(revenue),
    averageTicket: count ? roundMoney(revenue / count) : 0,
    topProducts: [...products.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue),
    byDay: [...byDay].map(([day, total]) => ({ day, total: roundMoney(total) }))
  };
}
