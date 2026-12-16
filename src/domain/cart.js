import { maxOrderable, roundMoney } from './product.js';

// Carrito con patrón Observer: avisa a quien se suscriba cada vez que cambia,
// así la lógica no necesita saber nada de la pantalla.
export class Cart {
  #products = new Map();
  #quantities = new Map();
  #listeners = new Set();

  subscribe(listener) {
    this.#listeners.add(listener);
  }

  #notify() {
    this.#listeners.forEach(listener => listener(this));
  }

  // Cambia el catálogo y recorta lo que ya no alcanza. Devuelve los nombres ajustados.
  setProducts(products) {
    const previous = this.#products;
    this.#products = new Map(products.map(p => [p.id, p]));
    const adjusted = [];
    for (const [id, qty] of this.#quantities) {
      const product = this.#products.get(id);
      const allowed = product ? Math.min(qty, maxOrderable(product)) : 0;
      if (allowed < qty) {
        adjusted.push((product ?? previous.get(id)).title);
        this.#store(id, allowed);
      }
    }
    this.#notify();
    return adjusted;
  }

  #store(id, qty) {
    if (qty > 0) this.#quantities.set(id, qty);
    else this.#quantities.delete(id);
  }

  quantity(id) {
    return this.#quantities.get(id) ?? 0;
  }

  // Devuelve false si no había stock suficiente.
  set(id, qty) {
    const product = this.#products.get(id);
    if (!product) return false;
    const allowed = Math.max(0, Math.min(qty, maxOrderable(product)));
    this.#store(id, allowed);
    this.#notify();
    return allowed === Math.max(0, qty);
  }

  add(id, amount) {
    return this.set(id, this.quantity(id) + amount);
  }

  clear() {
    this.#quantities.clear();
    this.#notify();
  }

  get lines() {
    return [...this.#quantities].map(([id, qty]) => {
      const { title, price } = this.#products.get(id);
      return { id, title, qty, subtotal: roundMoney(price * qty) };
    });
  }

  get count() {
    return [...this.#quantities.values()].reduce((sum, qty) => sum + qty, 0);
  }

  get total() {
    return roundMoney(this.lines.reduce((sum, line) => sum + line.subtotal, 0));
  }

  get isEmpty() {
    return this.#quantities.size === 0;
  }

  toObject() {
    return Object.fromEntries(this.#quantities);
  }
}
