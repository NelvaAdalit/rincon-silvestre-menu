// Único lugar donde se inicializa Firebase.
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore/lite';

const env = import.meta.env;

export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID
});

// "lite" pesa mucho menos que el SDK completo y alcanza para leer y hacer transacciones.
export const db = getFirestore(app);
