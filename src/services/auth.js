import {
  browserSessionPersistence, initializeAuth, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut as firebaseSignOut
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore/lite';
import { app, db } from '../config/firebase.js';
import { UserError } from '../domain/errors.js';

// La sesión se cierra al cerrar la pestaña: el panel suele abrirse en equipos compartidos.
const auth = initializeAuth(app, { persistence: browserSessionPersistence });

export const onChange = listener => onAuthStateChanged(auth, listener);
export const signOut = () => firebaseSignOut(auth);

export async function signIn(email, password) {
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    if (error.code === 'auth/too-many-requests') {
      throw new UserError('Demasiados intentos. Espera unos minutos y vuelve a probar.');
    }
    if (error.code === 'auth/network-request-failed') {
      throw new UserError('No hay conexión. Revisa tu internet.');
    }
    // Mismo mensaje siempre, para no revelar qué correos existen.
    throw new UserError('Correo o contraseña incorrectos.');
  }
}

export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    if (error.code === 'auth/network-request-failed') throw new UserError('No hay conexión. Revisa tu internet.');
    // Cualquier otro fallo se calla: no se revela si el correo existe.
  }
}

// 'admin', 'cajero' o null. Solo decide qué mostrar: quien protege los datos es firestore.rules.
export async function getRole(uid) {
  const snap = await getDoc(doc(db, 'staff', uid));
  return snap.exists() ? snap.data().role : null;
}
