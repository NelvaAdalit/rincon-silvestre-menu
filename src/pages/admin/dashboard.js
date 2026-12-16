// Qué se vendió, cuánto y cuándo. Solo admin.
import { formatBs, stockStatus } from '../../domain/product.js';
import { periodStart, summarize } from '../../domain/sales-report.js';
import { confirmDialog } from '../../ui/dialog.js';
import { h, showError, showToast, skeleton, withBusy } from '../../ui/dom.js';

const PERIODS = [[1, 'Hoy'], [7, '7 días'], [30, '30 días'], [90, '90 días']];
const dayLabel = key => `${key.slice(8)}/${key.slice(5, 7)}`;
const timeFormat = new Intl.DateTimeFormat('es-BO', {
  timeZone: 'America/La_Paz', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
});

const tile = (label, value) =>
  h('div', { class: 'tile' }, h('span', { class: 'muted' }, label), h('strong', {}, value));

function topProducts(products) {
  const max = products[0]?.units ?? 1;
  return h('div', { class: 'bars' }, products.map(p => {
    const bar = h('div', { class: 'bar' });
    bar.style.width = `${(p.units / max) * 100}%`;
    return h('div', { class: 'bar-row', title: `${p.title}: ${p.units} unidades, ${formatBs(p.revenue)}` },
      h('span', { class: 'bar-name' }, p.title),
      h('div', { class: 'bar-track' }, bar),
      h('span', { class: 'bar-value' }, `${p.units} u. · ${formatBs(p.revenue)}`));
  }));
}

function salesByDay(days) {
  const max = Math.max(...days.map(d => d.total), 1);
  const best = days.reduce((a, b) => (b.total > a.total ? b : a));
  const detail = h('p', { class: 'muted chart-detail', role: 'status' });
  const show = d => { detail.textContent = `${dayLabel(d.day)}: ${formatBs(d.total)}`; };
  detail.textContent = `Mejor día: ${dayLabel(best.day)}, ${formatBs(best.total)}`;
  const columns = days.map(d => {
    const fill = h('div', { class: 'column-fill' });
    fill.style.height = `${(d.total / max) * 100}%`;
    return h('button', {
      type: 'button', class: 'column', 'aria-label': `${dayLabel(d.day)}: ${formatBs(d.total)}`,
      onpointerenter: () => show(d), onfocus: () => show(d), onclick: () => show(d)
    }, fill);
  });
  return h('div', {}, detail,
    h('div', { class: days.length > 31 ? 'columns dense' : 'columns' }, columns),
    h('div', { class: 'axis muted' }, h('span', {}, dayLabel(days[0].day)), h('span', {}, dayLabel(days.at(-1).day))));
}

export function render(container, { orders, catalog, uid }) {
  let days = 7;
  let request = 0;
  const body = h('div', { class: 'rows' }, skeleton(5));
  const filters = h('div', { class: 'filters', role: 'group', 'aria-label': 'Periodo' }, PERIODS.map(([value, label]) =>
    h('button', { type: 'button', class: 'tab-btn', 'data-days': String(value), onclick: () => { days = value; load().catch(showError); } }, label)));
  container.append(h('h2', {}, 'Dashboard de ventas'), filters, body);

  function recentSale(order) {
    const isPaid = order.status === 'paid';
    return h('div', { class: 'row' },
      h('div', { class: 'row-main' },
        h('strong', {}, `#${order.code} · ${formatBs(order.total)}`),
        h('span', { class: 'muted' },
          `${timeFormat.format(order.paidAt)} · ${order.items.map(i => `${i.qty}x ${i.title}`).join(', ')}`)),
      isPaid
        ? h('button', {
          type: 'button', class: 'btn btn-outline', onclick: async event => {
            const button = event.currentTarget;
            const ok = await confirmDialog({
              title: `¿Anular la venta #${order.code}?`,
              text: 'El stock volverá y dejará de contar en el dashboard. No se puede deshacer.',
              action: 'Anular venta'
            });
            if (!ok) return;
            withBusy(button, async () => {
              await orders.cancel(order.id, uid);
              showToast('Venta anulada.');
              await load();
            });
          }
        }, 'Anular')
        : h('span', { class: 'stock-badge out' }, 'Anulada'));
  }

  async function load() {
    const current = ++request;
    filters.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.days) === days);
      b.setAttribute('aria-pressed', String(Number(b.dataset.days) === days));
    });
    const [paid, products] = await Promise.all([orders.listPaidSince(periodStart(days)), catalog.listAll()]);
    if (current !== request) return; // ya se eligió otro periodo

    const report = summarize(paid, days);
    const low = products.filter(p => p.active && ['low', 'out'].includes(stockStatus(p))).sort((a, b) => a.stock - b.stock);

    body.replaceChildren(
      ...(paid.length >= orders.MAX_PAID
        ? [h('p', { class: 'warning' }, `Hay más de ${orders.MAX_PAID} ventas en este periodo: solo se suman las más recientes.`)] : []),
      h('div', { class: 'tiles' },
        tile('Ingresos', formatBs(report.revenue)),
        tile('Ventas', String(report.count)),
        tile('Ticket promedio', formatBs(report.averageTicket)),
        tile('Unidades vendidas', String(report.units))),
      h('section', { class: 'card' }, h('h3', {}, 'Lo más vendido'),
        report.count ? topProducts(report.topProducts) : h('p', { class: 'muted' }, 'Todavía no hay ventas en este periodo.')),
      ...(days > 1 && report.count
        ? [h('section', { class: 'card' }, h('h3', {}, 'Ingresos por día'), salesByDay(report.byDay))] : []),
      h('section', { class: 'card' }, h('h3', {}, 'Para reponer'),
        low.length
          ? h('ul', { class: 'low-list' }, low.map(p => h('li', {}, h('span', {}, p.title),
            h('span', { class: `stock-badge ${stockStatus(p)}` }, p.stock ? `Quedan ${p.stock}` : 'Agotado'))))
          : h('p', { class: 'muted' }, 'Ningún plato con poco stock.')),
      h('section', {}, h('h3', {}, 'Últimas ventas'),
        h('div', { class: 'rows' }, paid.slice(0, 20).map(recentSale))));
  }

  load().catch(showError);
}
