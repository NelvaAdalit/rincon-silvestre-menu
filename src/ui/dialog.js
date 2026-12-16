// Ventanas creadas desde el código, sobre <dialog>: el navegador ya se encarga
// de Escape, de bloquear el fondo y de mantener el foco adentro.
import { h } from './dom.js';

function open(dialog) {
  document.body.append(dialog);
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue);
    });
    dialog.showModal();
  });
}

// const ok = await confirmDialog({ title, text, action: 'Anular venta' })
export async function confirmDialog({ title, text, action }) {
  const dialog = h('dialog', { class: 'dialog', 'aria-labelledby': 'dialog-title' });
  const button = (label, value, style) =>
    h('button', { type: 'button', class: `btn ${style}`, onclick: () => dialog.close(value) }, label);
  dialog.append(
    h('h3', { id: 'dialog-title' }, title),
    h('p', {}, text),
    h('div', { class: 'dialog-actions' }, button('Volver', '', 'btn-outline'), button(action, 'ok', 'btn-primary')));
  return (await open(dialog)) === 'ok';
}

// Guía paso a paso. steps: [{ title, text }]
export function showGuide(steps) {
  let index = 0;
  const title = h('h3', { id: 'dialog-title' });
  const text = h('p', { class: 'guide-text' });
  const progress = h('p', { class: 'muted', role: 'status' });
  const back = h('button', { type: 'button', class: 'btn btn-outline', onclick: () => move(-1) }, 'Anterior');
  const next = h('button', { type: 'button', class: 'btn btn-primary', onclick: () => move(1) });
  const skip = h('button', { type: 'button', class: 'link-btn', onclick: () => dialog.close() }, 'Saltar guía');
  const dialog = h('dialog', { class: 'dialog', 'aria-labelledby': 'dialog-title' },
    progress, title, text, h('div', { class: 'dialog-actions' }, skip, back, next));

  function move(amount) {
    index += amount;
    if (index >= steps.length) return dialog.close();
    const isLast = index === steps.length - 1;
    progress.textContent = `Paso ${index + 1} de ${steps.length}`;
    title.textContent = steps[index].title;
    text.textContent = steps[index].text;
    back.hidden = index === 0;
    skip.hidden = isLast;
    next.textContent = isLast ? 'Entendido' : 'Siguiente';
  }
  move(0);
  const closed = open(dialog);
  next.focus();
  return closed;
}
