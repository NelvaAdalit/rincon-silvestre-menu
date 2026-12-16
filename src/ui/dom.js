import { UserError } from '../domain/errors.js';

export const $ = id => document.getElementById(id);

// Crea elementos sin innerHTML: todo texto entra como texto, así no hay XSS posible.
// h('button', { class: 'btn', onclick: fn }, 'Guardar')
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value);
  }
  el.append(...children.flat().filter(child => child !== null && child !== false));
  return el;
}

let toastTimer;
export function showToast(message, type = 'success') {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.toggle('error', type === 'error');
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 4500);
}

// Muestra errores conocidos tal cual y oculta los técnicos.
export function showError(error) {
  if (!(error instanceof UserError)) console.error(error);
  showToast(error instanceof UserError ? error.message : 'Algo salió mal. Vuelve a intentarlo.', 'error');
}

// Desactiva el botón mientras corre la acción: evita registrar dos veces por doble clic.
export async function withBusy(button, action) {
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    await action();
  } catch (error) {
    showError(error);
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

// Barras grises que ocupan el lugar de la lista mientras llegan los datos.
export const skeleton = (rows = 4) =>
  Array.from({ length: rows }, () => h('div', { class: 'skeleton', 'aria-hidden': 'true' }));
