// Cierra la sesión por falta de uso o por antigüedad. Es la parte visible:
// firestore.rules además rechaza cualquier sesión de más de 12 horas.
const MINUTE = 60_000;
const IDLE_LIMIT = { admin: 15 * MINUTE, cajero: 60 * MINUTE };
const MAX_SESSION = 12 * 60 * MINUTE;
const KEY = 'ultima-actividad';

export function isExpired({ role, lastActivity, signedInAt, now }) {
  return now - lastActivity > IDLE_LIMIT[role] || now - signedInAt > MAX_SESSION;
}

// Devuelve una función para dejar de vigilar. Compara horas reales en vez de usar un
// temporizador largo, que se detiene si el equipo entra en suspensión.
export function watchSession({ role, signedInAt, onExpire }) {
  // Al recargar conserva la última actividad; un ingreso nuevo empieza de cero.
  let lastActivity = Math.max(Number(sessionStorage.getItem(KEY)) || 0, signedInAt);
  const check = () => {
    if (!isExpired({ role, lastActivity, signedInAt, now: Date.now() })) return false;
    stop();
    onExpire();
    return true;
  };
  const touch = () => {
    if (check()) return;
    lastActivity = Date.now();
    sessionStorage.setItem(KEY, String(lastActivity));
  };
  const events = ['pointerdown', 'keydown'];
  const timer = setInterval(check, MINUTE / 2);
  events.forEach(type => document.addEventListener(type, touch, true));
  document.addEventListener('visibilitychange', check);
  function stop() {
    clearInterval(timer);
    events.forEach(type => document.removeEventListener(type, touch, true));
    document.removeEventListener('visibilitychange', check);
  }
  check();
  return stop;
}
