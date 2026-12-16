// Ventana modal: se cierra con la X, con Escape o tocando afuera.
export function createModal(overlay) {
  let opener = null;
  const close = () => {
    overlay.classList.remove('active');
    opener?.focus();
  };
  overlay.addEventListener('click', event => {
    if (event.target === overlay || event.target.closest('.modal-close')) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && overlay.classList.contains('active')) close();
  });
  return {
    close,
    open() {
      opener = document.activeElement;
      overlay.classList.add('active');
      overlay.querySelector('input, select, a.btn')?.focus();
    }
  };
}
