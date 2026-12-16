import { BUSINESS } from '../config/business.js';

// Devuelve un mensaje de error, o null si la reserva es válida.
export function reservationError({ date, time }, now = new Date()) {
  const { openDays, openTime, closeTime } = BUSINESS;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return 'Elige una fecha y una hora.';
  if (!openDays.includes(new Date(`${date}T12:00:00Z`).getUTCDay())) return 'Atendemos de viernes a domingo. Elige otro día.';
  if (time < openTime || time > closeTime) return `Nuestro horario es de ${openTime} a ${closeTime}.`;
  // Bolivia es UTC-4 todo el año.
  if (new Date(`${date}T${time}:00-04:00`) <= now) return 'Esa fecha y hora ya pasaron.';
  return null;
}
