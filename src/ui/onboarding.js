// Guía de bienvenida: aparece sola la primera vez y se puede volver a abrir con el botón de ayuda.
// Para cambiar un paso, edita el texto aquí.
import { showGuide } from './dialog.js';

const GUIDES = {
  cliente: [
    { title: 'Elige tus platos', text: 'Toca + para agregar. Si un plato está agotado o quedan pocos, te lo avisamos ahí mismo.' },
    { title: 'Envía tu pedido', text: 'Toca "Hacer pedido", completa tus datos y envía el mensaje que se abre en WhatsApp.' },
    { title: 'Espera la confirmación y paga', text: 'Primero revisamos que haya disponibilidad. Después te mandamos el código QR. No pagues antes.' }
  ],
  cajero: [
    { title: 'Revisa los pedidos nuevos', text: 'Llegan solos a "Por aprobar", con el stock de cada plato al lado. Confirma con cocina si tienes dudas.' },
    { title: 'Aprueba o rechaza', text: 'Al aprobar, el stock queda reservado. Luego toca "Avisar por WhatsApp" y envía el código QR.' },
    { title: 'Confirma el pago', text: 'Mira la app del banco antes de confirmar: las capturas se pueden falsificar. Si no paga, cancela el pedido y el stock vuelve.' },
    { title: 'Registra lo que se vende en el local', text: 'Usa "Registrar venta" para lo que ya se cobró y no llegó por la web. Así el stock siempre está al día.' }
  ],
  admin: [
    { title: 'Pon el stock del día', text: 'En "Stock y precios" escribe cuánto hay de cada plato. Con 0 aparece como agotado.' },
    { title: 'Los pedidos se aprueban antes de cobrar', text: 'Tú o el cajero los aprueban en "Pedidos". Recién entonces se reserva el stock y se envía el código QR.' },
    { title: 'Mira qué se vende más', text: 'El "Dashboard" muestra ingresos, platos más vendidos y qué falta reponer. Solo cuenta lo pagado.' },
    { title: 'Cada persona con su cuenta', text: 'No compartas la tuya. Cada venta y cambio guarda quién lo hizo, y tu sesión se cierra tras 15 minutos sin uso.' }
  ]
};

export const openGuide = name => showGuide(GUIDES[name]);

// user distingue a dos personas que usan el mismo equipo.
export function openGuideOnce(name, user = '') {
  const key = `guia-${name}-${user}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, 'vista');
  } catch {
    return; // sin almacenamiento aparecería en cada visita: mejor no mostrarla
  }
  openGuide(name);
}
