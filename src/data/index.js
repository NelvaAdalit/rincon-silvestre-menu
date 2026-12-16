// Fábrica: decide de dónde salen los datos. Las páginas solo conocen estos métodos,
// así que cambiar de base de datos significa escribir otro archivo como estos, nada más.
//
// Menú público:  catalog.listActive()   orders.place(order)
// Panel:         catalog.{listAll, seed, update}
//                orders.{listOpen, listPaidSince, approve, reject, confirmPayment, cancel, registerSale}
//                auth.{onChange, signIn, signOut, resetPassword, getRole}
const env = import.meta.env;

// El modo demo solo existe al desarrollar: nunca entra en el build de producción.
const isDemo = import.meta.env.DEV && import.meta.env.VITE_DEMO === 'true';

export const isFirebaseConfigured = Boolean(
  env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID
);

const loadDemo = import.meta.env.DEV ? () => import('../../pruebas/demo/demo.js') : null;

export async function loadPublicServices() {
  if (isDemo) return loadDemo();
  if (isFirebaseConfigured) {
    const [catalog, orders] = await Promise.all([
      import('./firestore-catalog.js'),
      import('./firestore-orders.js')
    ]);
    return { catalog, orders };
  }
  // Sin Firebase el menú funciona como siempre: los pedidos van solo por WhatsApp.
  const { SEED_PRODUCTS } = await import('./seed-catalog.js');
  return { catalog: { listActive: async () => SEED_PRODUCTS }, orders: null };
}

// Devuelve null si falta configurar Firebase.
export async function loadStaffServices() {
  if (isDemo) return loadDemo();
  if (!isFirebaseConfigured) return null;
  const [catalog, orders, auth] = await Promise.all([
    import('./firestore-catalog.js'),
    import('./firestore-orders.js'),
    import('../services/auth.js')
  ]);
  return { catalog, orders, auth };
}
