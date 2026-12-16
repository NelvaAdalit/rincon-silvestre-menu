// Stock, precio y visibilidad de cada producto. Solo admin.
import { CATEGORIES, LOW_STOCK } from '../../config/business.js';
import { parsePrice, parseStock, stockStatus } from '../../domain/product.js';
import { h, showError, showToast, skeleton, withBusy } from '../../ui/dom.js';

const STATUS = { untracked: 'Sin control', out: 'Agotado', low: 'Poco stock', ok: 'Disponible' };

export function render(container, { catalog, uid }) {
  const list = h('div', { class: 'rows' }, skeleton(6));
  container.append(
    h('h2', {}, 'Stock y precios'),
    h('p', { class: 'muted' },
      `Con 0 el plato aparece como agotado, y desde ${LOW_STOCK} se avisa que quedan pocos. Deja el stock vacío para no controlarlo.`),
    list);

  function row(product) {
    const stock = h('input', { class: 'form-control', inputmode: 'numeric', value: String(product.stock ?? ''), placeholder: 'Sin control', 'aria-label': `Stock de ${product.title}` });
    const price = h('input', { class: 'form-control', inputmode: 'decimal', value: String(product.price), 'aria-label': `Precio de ${product.title}` });
    const active = h('input', { type: 'checkbox' });
    active.checked = product.active;

    const save = async button => withBusy(button, async () => {
      const next = { stock: parseStock(stock.value), price: parsePrice(price.value), active: active.checked };
      const changes = Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== product[key]));
      if (!Object.keys(changes).length) return showToast('No hay cambios para guardar.');
      let updated = product;
      try {
        await catalog.update(product.id, changes, product.stock, uid);
        showToast(`${product.title}: guardado.`);
      } finally {
        // Trae el valor real sin borrar lo que se esté editando en otras filas.
        updated = (await catalog.listAll()).find(p => p.id === product.id) ?? product;
        form.replaceWith(row(updated));
      }
    });

    const status = stockStatus(product);
    const form = h('form', {
      class: 'row stock-row', onsubmit: event => {
        event.preventDefault();
        save(event.submitter);
      }
    },
      h('div', { class: 'row-main' },
        h('strong', {}, product.title),
        h('span', { class: `stock-badge ${status}` }, STATUS[status])),
      h('label', {}, 'Stock', stock),
      h('label', {}, 'Precio (Bs.)', price),
      h('label', { class: 'check' }, active, 'Visible'),
      h('button', { type: 'submit', class: 'btn btn-primary' }, 'Guardar'));
    return form;
  }

  async function load() {
    const products = await catalog.listAll();
    if (!products.length) {
      const button = h('button', {
        type: 'button', class: 'btn btn-primary', onclick: () => withBusy(button, async () => {
          await catalog.seed(uid);
          showToast('Catálogo cargado. Ahora pon el stock de cada plato.');
          await load();
        })
      }, 'Cargar los 12 productos del menú');
      return list.replaceChildren(h('p', {}, 'La base de datos está vacía.'), button);
    }
    list.replaceChildren(...Object.entries(CATEGORIES).map(([key, label]) =>
      h('section', {}, h('h3', {}, label),
        h('div', { class: 'rows' }, products.filter(p => p.category === key).map(row)))));
  }

  load().catch(showError);
}
