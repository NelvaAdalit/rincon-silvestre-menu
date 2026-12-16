import '@fontsource/shrikhand';
import '@fontsource-variable/hanken-grotesk';
import '../styles/main.css';
import { CHANNELS } from '../config/business.js';
import { loadPublicServices } from '../data/index.js';
import { readMenu, saveMenu } from '../data/menu-cache.js';
import { Cart } from '../domain/cart.js';
import { cleanText, orderMessage, reservationMessage, whatsappUrl } from '../domain/messages.js';
import { encodeCart, newOrderCode, normalizePhone } from '../domain/order.js';
import { formatBs, maxOrderable, stockStatus } from '../domain/product.js';
import { reservationError } from '../domain/reservation.js';
import { dayKey } from '../domain/sales-report.js';
import { $, h, showToast } from '../ui/dom.js';
import { renderIcons } from '../ui/icons.js';
import { createModal } from '../ui/modal.js';
import { openGuide, openGuideOnce } from '../ui/onboarding.js';

const SECTIONS = ['cortes', 'guarniciones', 'bebidas'];
const LOCATIONS = { adentro: 'Mesa adentro (Salón)', afuera: 'Mesa afuera (Patio / Jardín)' };

const cart = new Cart();
let services;

// ---------- Catálogo ----------

function stockBadge(product) {
  const status = stockStatus(product);
  if (status === 'out') return h('span', { class: 'stock-badge out' }, 'Agotado');
  if (status === 'low') return h('span', { class: 'stock-badge low' }, `Quedan ${product.stock}`);
  return null;
}

function productImage({ image, title }) {
  const img = h('img', {
    class: 'menu-card-image', alt: title, loading: 'lazy', decoding: 'async', width: '300', height: '300',
    // Si la foto no llega, queda el logo en vez de un ícono roto.
    onerror: () => { if (!img.src.endsWith('/logo.webp')) img.src = '/logo.webp'; }
  });
  img.src = image;
  return img;
}

function productCard(product) {
  const change = amount => {
    if (!cart.add(product.id, amount)) showToast(`Solo hay ${maxOrderable(product)} de ${product.title}.`, 'error');
  };
  const isOut = stockStatus(product) === 'out';
  return h('div', { class: `menu-card${isOut ? ' is-out' : ''}` },
    productImage(product),
    h('div', { class: 'menu-card-details' },
      h('div', {},
        h('h4', { class: 'menu-item-title' }, product.title),
        h('p', { class: 'menu-item-desc' }, product.desc)),
      h('div', { class: 'menu-item-bottom' },
        h('span', { class: 'menu-item-price' }, formatBs(product.price)),
        stockBadge(product),
        isOut ? null : h('div', { class: 'quantity-control' },
          h('button', { type: 'button', class: 'qty-btn minus', 'aria-label': `Quitar ${product.title}`, onclick: () => change(-1) }, '−'),
          h('span', { class: 'qty-val', 'data-qty': product.id }, '0'),
          h('button', { type: 'button', class: 'qty-btn plus', 'aria-label': `Agregar ${product.title}`, onclick: () => change(1) }, '+')))));
}

let shown = ''; // lo que ya está en pantalla, para no redibujar si nada cambió

function showProducts(products) {
  $('menu-loader').hidden = true;
  $('menu-status').hidden = products.length > 0;
  $('menu-status').textContent = 'Estamos actualizando el menú. Escríbenos por WhatsApp para hacer tu pedido.';
  const snapshot = JSON.stringify(products);
  if (snapshot === shown) return;
  shown = snapshot;
  for (const category of SECTIONS) {
    const items = products.filter(p => p.category === category);
    $(`items-${category}`).replaceChildren(...items.map(productCard));
    $(`sec-${category}`).hidden = items.length === 0;
  }
  const adjusted = cart.setProducts(products);
  if (adjusted.length) showToast(`Cambió la disponibilidad de: ${adjusted.join(', ')}. Revisa tu pedido.`, 'error');
}

async function refreshCatalog() {
  const products = await services.catalog.listActive();
  saveMenu(products);
  showProducts(products);
}

const SLOW_AFTER = 4000;

async function loadMenu() {
  $('menu-status').hidden = true;
  const saved = readMenu();
  if (saved?.length) showProducts(saved);
  else $('menu-loader').hidden = false;

  const slow = setTimeout(() => {
    $('loader-text').textContent = 'Tu internet está lento. Seguimos cargando el menú...';
  }, SLOW_AFTER);
  try {
    services ??= await loadPublicServices();
    await refreshCatalog();
    openGuideOnce('cliente');
  } catch (error) {
    console.error(error);
    $('menu-loader').hidden = true;
    $('menu-status').hidden = false;
    $('menu-status').replaceChildren(
      saved?.length
        ? 'Sin conexión. Este es el último menú que viste: los precios y el stock pueden haber cambiado. '
        : 'No pudimos cargar el menú. Revisa tu internet. ',
      h('button', { type: 'button', class: 'btn btn-outline', onclick: loadMenu }, 'Reintentar'));
  } finally {
    clearTimeout(slow);
  }
}

function renderCart() {
  $('cart-count-val').textContent = `${cart.count} ${cart.count === 1 ? 'ítem' : 'ítems'}`;
  $('cart-total-val').textContent = formatBs(cart.total);
  $('btn-checkout').disabled = cart.isEmpty;
  $('checkout-summary').replaceChildren(
    ...cart.lines.map(l => h('li', {}, h('span', {}, `${l.qty}x ${l.title}`), h('span', {}, formatBs(l.subtotal)))),
    h('li', { class: 'summary-total' }, h('span', {}, 'Total estimado'), h('span', {}, formatBs(cart.total))));
  document.querySelectorAll('[data-qty]').forEach(el => { el.textContent = cart.quantity(el.dataset.qty); });
}

function setupTabs() {
  const tabs = [...document.querySelectorAll('.tab-btn')];
  const activate = target => tabs.forEach(t => t.classList.toggle('active', t.dataset.target === target));
  tabs.forEach(tab => tab.addEventListener('click', () => {
    activate(tab.dataset.target);
    $(tab.dataset.target).scrollIntoView({ behavior: 'smooth' });
  }));
  window.addEventListener('scroll', () => {
    const position = window.scrollY + 120;
    const current = SECTIONS.map(c => $(`sec-${c}`)).find(
      s => position >= s.offsetTop && position < s.offsetTop + s.offsetHeight);
    if (current) activate(current.id);
  }, { passive: true });
}

// ---------- Envío por WhatsApp ----------

let receipt; // se descarga al abrir el modal para que esté listo al enviar
const preloadReceipt = () => { import('../services/receipt.js').then(m => { receipt = m; }, console.error); };

function saveReceipt(data) {
  try {
    receipt?.downloadReceipt(data);
  } catch (error) {
    console.error('No se pudo generar el recibo PDF:', error);
  }
}

// Debe llamarse directo desde el clic: si se espera algo antes, el navegador bloquea la ventana.
const openWhatsapp = text => window.open(whatsappUrl(text), '_blank', 'noopener');

function setupReservation() {
  const modal = createModal($('modal-reservas'));
  const form = $('reservation-form');
  $('btn-reservar').addEventListener('click', () => {
    $('res-date').min = dayKey(new Date());
    if (!cart.isEmpty) preloadReceipt();
    modal.open();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = {
      name: cleanText($('res-name').value, 60),
      date: $('res-date').value,
      time: $('res-time').value,
      people: $('res-qty').selectedOptions[0].textContent,
      location: LOCATIONS[$('res-location').value],
      details: cleanText($('res-details').value, 200),
      lines: cart.lines,
      total: cart.total
    };
    const problem = data.name ? reservationError(data) : 'Escribe tu nombre.';
    if (problem) return showToast(problem, 'error');

    if (data.lines.length) saveReceipt({ ...data, service: `Reserva - ${data.location}`, detailsLabel: 'Detalle' });
    openWhatsapp(reservationMessage(data));
    showToast('¡Redirigiendo reserva a WhatsApp!');
    modal.close();
    form.reset();
    cart.clear();
  });
}

const DETAILS = {
  mesa: { label: 'Ubicación de la Mesa', short: 'Mesa', placeholder: 'Ej. Mesa adentro / Mesa en el patio', required: true },
  llevar: { label: 'Detalle Adicional (Opcional)', short: 'Detalle', placeholder: 'Ej. Pasar a recoger a las 14:00', required: false },
  delivery: { label: 'Dirección de Envío y Referencia (usa el GPS)', short: 'Dirección', placeholder: 'Ej. Calle Calvo #456, portón verde', required: true }
};

function renderDetailsField() {
  const channel = $('checkout-service-type').value;
  const { label, placeholder, required } = DETAILS[channel];
  $('checkout-details-label').textContent = label;
  $('checkout-details').placeholder = placeholder;
  $('checkout-details').required = required;
  $('btn-get-location').hidden = channel !== 'delivery';
}

function requestLocation() {
  const button = $('btn-get-location');
  if (!navigator.geolocation) return showToast('Este navegador no permite obtener tu ubicación.', 'error');
  button.disabled = true;
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const input = $('checkout-details');
      const url = `https://www.google.com/maps?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`;
      // Conserva la referencia que el cliente ya había escrito.
      const reference = input.value.replace(/https:\/\/www\.google\.com\/maps\S*/g, '').trim();
      input.value = `${url} ${reference}`.trim();
      showToast('¡Ubicación lista! Agrega una referencia de tu casa.');
      button.disabled = false;
    },
    () => {
      showToast('No se pudo obtener la ubicación. Escríbela manualmente.', 'error');
      button.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 10000 });
}

function setupCheckout() {
  const modal = createModal($('modal-checkout'));
  const sentModal = createModal($('modal-enviado'));
  const form = $('checkout-form');
  $('btn-checkout').addEventListener('click', () => {
    preloadReceipt();
    modal.open();
    // Vuelve a mirar el stock: pudo cambiar mientras el cliente elegía.
    services && refreshCatalog().then(() => { if (cart.isEmpty) modal.close(); }, console.error);
  });
  $('checkout-service-type').addEventListener('change', renderDetailsField);
  $('btn-get-location').addEventListener('click', requestLocation);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (cart.isEmpty) return;
    const channel = $('checkout-service-type').value;
    const data = {
      name: cleanText($('checkout-name').value, 60),
      channel,
      details: cleanText($('checkout-details').value, 250),
      lines: cart.lines,
      total: cart.total
    };
    if (!data.name) return showToast('Escribe tu nombre.', 'error');
    const phone = normalizePhone($('checkout-phone').value);
    if (!phone) return showToast('Revisa tu número de WhatsApp.', 'error');

    // Llega al panel del cajero. Si fallara, el pedido igual sale por WhatsApp.
    if (services?.orders) {
      data.code = newOrderCode();
      services.orders.place({
        code: data.code, name: data.name, phone, channel, details: data.details, cart: encodeCart(cart.toObject())
      }).catch(console.error);
    }
    saveReceipt({ ...data, service: CHANNELS[channel], detailsLabel: DETAILS[channel].short });
    const message = orderMessage(data);
    openWhatsapp(message);
    modal.close();
    $('sent-code').textContent = data.code ? `Pedido #${data.code}` : '';
    $('sent-link').href = whatsappUrl(message);
    sentModal.open();
    form.reset();
    renderDetailsField();
    cart.clear();
  });
}

for (const id of ['whatsapp-joinchat', 'whatsapp-header']) {
  $(id).href = whatsappUrl('Hola Rincón Silvestre, tengo una consulta...');
}
$('btn-help').addEventListener('click', () => openGuide('cliente'));
cart.subscribe(renderCart);
renderIcons();
setupTabs();
setupReservation();
setupCheckout();
loadMenu();
