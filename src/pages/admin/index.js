// Entrada del panel: sesión, permisos y pestañas. Cada pestaña es un módulo con
// render(container, context) que puede devolver una función para detenerse al salir.
// Para agregar una sección: crea el módulo, súmalo a VIEWS y pon su botón en admin.html.
import '@fontsource/shrikhand';
import '@fontsource-variable/hanken-grotesk';
import '../../styles/main.css';
import '../../styles/admin.css';
import { loadStaffServices } from '../../data/index.js';
import { $, showError, showToast, withBusy } from '../../ui/dom.js';
import { openGuide, openGuideOnce } from '../../ui/onboarding.js';
import { watchSession } from '../../ui/session.js';
import * as dashboard from './dashboard.js';
import * as orders from './orders.js';
import * as sale from './sale.js';
import * as stock from './stock.js';

const VIEWS = { pedidos: orders, ventas: sale, stock, dashboard };

let services;
let context = null;
let stopView = null;
let stopSession = null;
let expired = false;

function showLogin(message = '', { form = true, leave = false } = {}) {
  stopView?.();
  stopSession?.();
  stopView = stopSession = context = null;
  document.querySelectorAll('dialog').forEach(dialog => dialog.close());
  $('view').replaceChildren();
  $('panel-loader').hidden = true;
  $('panel-view').hidden = true;
  $('login-view').hidden = false;
  $('login-form').hidden = !form;
  $('btn-leave').hidden = !leave;
  $('login-message').textContent = message;
}

function openView(name) {
  stopView?.();
  document.querySelectorAll('[data-view]').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.view === name);
  });
  // Contenedor nuevo por pestaña: si una carga lenta termina tarde, no pisa la pestaña actual.
  const container = document.createElement('div');
  $('view').replaceChildren(container);
  stopView = VIEWS[name].render(container, context) ?? null;
}

async function onSession(user) {
  if (!user) {
    showLogin(expired ? 'Cerramos tu sesión por seguridad. Vuelve a ingresar.' : '');
    expired = false;
    return;
  }
  try {
    const role = await services.auth.getRole(user.uid);
    if (role !== 'admin' && role !== 'cajero') {
      return showLogin(`Esta cuenta todavía no tiene permiso. Su UID es: ${user.uid}`, { form: false, leave: true });
    }
    context = { ...services, uid: user.uid, isAdmin: role === 'admin' };
    document.querySelectorAll('[data-admin]').forEach(tab => { tab.hidden = !context.isAdmin; });
    $('user-label').textContent = `${user.email} (${role})`;
    $('panel-loader').hidden = true;
    $('login-view').hidden = true;
    $('panel-view').hidden = false;
    openView('pedidos');
    $('btn-help').onclick = () => openGuide(role);
    openGuideOnce(role, user.uid);
    stopSession = watchSession({
      role,
      signedInAt: Date.parse(user.metadata.lastSignInTime),
      onExpire: () => {
        expired = true;
        services.auth.signOut().catch(showError);
      }
    });
  } catch (error) {
    showLogin('No pudimos comprobar tus permisos. Sal y vuelve a ingresar.', { form: false, leave: true });
    showError(error);
  }
}

async function start() {
  services = await loadStaffServices();
  if (!services) {
    return showLogin('Falta configurar Firebase. Sigue los pasos del README.', { form: false });
  }
  const { auth } = services;

  $('login-form').addEventListener('submit', event => {
    event.preventDefault();
    withBusy(event.submitter, async () => {
      const password = $('login-password').value;
      $('login-password').value = '';
      await auth.signIn($('login-email').value.trim(), password);
    });
  });
  $('btn-reset').addEventListener('click', event => {
    const email = $('login-email');
    if (!email.value || !email.checkValidity()) return showToast('Escribe primero tu correo.', 'error');
    withBusy(event.currentTarget, async () => {
      await auth.resetPassword(email.value.trim());
      showToast('Si el correo está registrado, recibirás un enlace para cambiar la contraseña.');
    });
  });
  for (const id of ['btn-logout', 'btn-leave']) {
    $(id).addEventListener('click', event => withBusy(event.currentTarget, () => auth.signOut()));
  }
  document.querySelectorAll('[data-view]').forEach(tab =>
    tab.addEventListener('click', () => openView(tab.dataset.view)));

  auth.onChange(onSession);
}

start().catch(error => {
  showLogin('No se pudo abrir el panel. Recarga la página.', { form: false });
  console.error(error);
});
