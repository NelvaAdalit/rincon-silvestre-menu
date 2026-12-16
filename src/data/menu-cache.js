// Guarda el último menú en el celular del cliente: la próxima visita lo muestra al instante
// mientras llega el actualizado. Solo son datos públicos.
const KEY = 'menu-v1';
const MAX_AGE = 3 * 24 * 60 * 60 * 1000;

export function readMenu() {
  try {
    const { savedAt, products } = JSON.parse(localStorage.getItem(KEY));
    return Date.now() - savedAt < MAX_AGE && Array.isArray(products) ? products : null;
  } catch {
    return null; // vacío, dañado o bloqueado por el navegador
  }
}

export function saveMenu(products) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), products }));
  } catch {
    // Sin espacio o en modo privado: el menú funciona igual.
  }
}
