// Registrar lo que se vendió y cobró en el local. Baja el stock y cuenta en el dashboard.
import { CHANNELS } from '../../config/business.js';
import { Cart } from '../../domain/cart.js';
import { formatBs, maxOrderable } from '../../domain/product.js';
import { h, showError, showToast, skeleton, withBusy } from '../../ui/dom.js';

export function render(container, { catalog, orders, uid }) {
  const cart = new Cart();
  const list = h('div', { class: 'rows' }, skeleton(6));
  const total = h('strong', { class: 'order-total' });
  const channel = h('select', { class: 'form-control', 'aria-label': 'Tipo de venta' },
    Object.entries(CHANNELS).map(([value, label]) => h('option', { value }, label)));
  const save = h('button', {
    type: 'button', class: 'btn btn-primary', onclick: () => withBusy(save, async () => {
      const amount = await orders.registerSale({ quantities: cart.toObject(), channel: channel.value }, uid);
      cart.clear();
      showToast(`Venta registrada: ${formatBs(amount)}`);
      await load();
    }).then(update)
  }, 'Registrar venta cobrada');

  function update() {
    total.textContent = formatBs(cart.total);
    save.disabled = cart.isEmpty;
    list.querySelectorAll('input').forEach(input => { input.value = cart.quantity(input.dataset.id); });
  }

  function row(product) {
    const set = qty => {
      if (!cart.set(product.id, qty)) showToast(`Solo hay ${maxOrderable(product)} de ${product.title}.`, 'error');
    };
    const step = amount => () => set(cart.quantity(product.id) + amount);
    return h('div', { class: 'row' },
      h('div', { class: 'row-main' },
        h('strong', {}, product.title),
        h('span', { class: 'muted' }, `${formatBs(product.price)} · Stock: ${product.stock ?? 'sin control'}`)),
      h('div', { class: 'quantity-control' },
        h('button', { type: 'button', class: 'qty-btn', 'aria-label': `Quitar ${product.title}`, onclick: step(-1) }, '−'),
        h('input', {
          class: 'qty-input', inputmode: 'numeric', value: '0', 'data-id': product.id, 'aria-label': `Cantidad de ${product.title}`,
          onchange: event => set(Number.parseInt(event.target.value, 10) || 0)
        }),
        h('button', { type: 'button', class: 'qty-btn', 'aria-label': `Agregar ${product.title}`, onclick: step(1) }, '+')));
  }

  async function load() {
    const products = (await catalog.listAll()).filter(p => p.active);
    list.replaceChildren(...products.map(row));
    cart.setProducts(products);
  }

  cart.subscribe(update);
  container.append(
    h('h2', {}, 'Registrar venta en el local'),
    h('p', { class: 'muted' }, 'Para ventas ya cobradas que no llegaron por la web.'),
    list,
    h('div', { class: 'sale-bar' }, channel, total, save));
  update();
  load().catch(showError);
}
