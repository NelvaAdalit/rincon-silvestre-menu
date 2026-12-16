import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }, info) => {
  // La guía de bienvenida tiene su propia prueba; en el resto se da por vista.
  if (!info.title.startsWith('guía')) {
    await context.addInitScript(() => {
      for (const key of ['guia-cliente-', 'guia-admin-admin', 'guia-cajero-cajero']) localStorage.setItem(key, 'vista');
    });
  }
  // No se sale a internet: ni WhatsApp ni fotos externas.
  await context.route(url => url.hostname !== 'localhost', route => route.abort());
});

async function login(page, user) {
  await page.goto('/admin.html');
  await page.getByLabel('Correo').fill(`${user}@prueba.test`);
  await page.getByLabel('Contraseña').fill('cualquiera');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.locator('#panel-view')).toBeVisible();
}

async function placeOrder(page, dish, qty) {
  await page.goto('/');
  for (let i = 0; i < qty; i++) await page.getByRole('button', { name: `Agregar ${dish}` }).click();
  await page.getByRole('button', { name: 'Hacer pedido' }).click();
  await page.locator('#checkout-name').fill('Ana <b>Rojas</b>');
  await page.locator('#checkout-phone').fill('71234567');
  await page.locator('#checkout-details').fill('Mesa en el patio');
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Enviar pedido' }).click();
  await (await popup).close(); // si queda abierta, la página del menú pasa a segundo plano
  await expect(page.getByRole('link', { name: 'Abrir WhatsApp otra vez' })).toHaveAttribute('href', /phone=59173418452/);
}

test('pedido completo: cliente, aprobación, pago y dashboard', async ({ page }) => {
  await placeOrder(page, 'Ojo de Bife', 2); // stock inicial: 4
  await login(page, 'admin');

  const card = page.locator('.order-card');
  await expect(card).toContainText('2x Ojo de Bife (stock: 4)');
  await expect(card).toContainText('Ana <b>Rojas</b>'); // se muestra como texto, no como HTML
  await card.getByRole('button', { name: 'Aprobar' }).click();

  await expect(card.getByRole('link', { name: 'Avisar por WhatsApp' })).toHaveAttribute('href', /phone=59171234567/);
  await card.getByRole('button', { name: 'Confirmar pago' }).click();
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(card).toHaveCount(1); // "Volver" no cobra
  await card.getByRole('button', { name: 'Confirmar pago' }).click();
  await page.getByRole('button', { name: 'Sí, llegó el pago' }).click();
  await expect(card).toHaveCount(0);

  await page.getByRole('button', { name: 'Stock y precios' }).click();
  await expect(page.getByLabel('Stock de Ojo de Bife')).toHaveValue('2');

  await page.getByRole('button', { name: 'Dashboard' }).click();
  await expect(page.locator('.row').first()).toContainText('130 Bs.');
  await page.getByRole('button', { name: 'Anular' }).first().click();
  await page.getByRole('button', { name: 'Anular venta' }).click();
  await expect(page.getByText('Anulada', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Stock y precios' }).click();
  await expect(page.getByLabel('Stock de Ojo de Bife')).toHaveValue('4');
});

test('dos clientes piden lo último: solo se aprueba uno', async ({ page }) => {
  await placeOrder(page, 'Ojo de Bife', 3);
  await placeOrder(page, 'Ojo de Bife', 3);
  await login(page, 'cajero');
  await page.getByRole('button', { name: 'Aprobar' }).first().click();
  await expect(page.getByRole('button', { name: 'Aprobar' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Aprobar' }).click();
  await expect(page.locator('#toast')).toContainText('No alcanza el stock de Ojo de Bife: quedan 1');
  await page.getByRole('button', { name: 'Rechazar' }).click();
  await expect(page.getByRole('heading', { name: 'Rechazados: falta avisar' })).toBeVisible();
});

test('el cliente ve lo agotado y no pasa del stock', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.menu-card', { hasText: 'Bife de Chorizo' })).toContainText('Agotado');
  await expect(page.getByRole('button', { name: 'Agregar Bife de Chorizo' })).toHaveCount(0);
  const add = page.getByRole('button', { name: 'Agregar Ojo de Bife' });
  for (let i = 0; i < 5; i++) await add.click();
  await expect(page.locator('#cart-count-val')).toHaveText('4 ítems');
});

test('el cajero registra ventas pero no ve stock ni dashboard', async ({ page }) => {
  await login(page, 'cajero');
  await expect(page.getByRole('button', { name: 'Stock y precios' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Dashboard' })).toBeHidden();
  await page.getByRole('button', { name: 'Registrar venta' }).click();
  await page.getByRole('button', { name: 'Agregar Ojo de Bife' }).click();
  await page.getByRole('button', { name: 'Registrar venta cobrada' }).click();
  await expect(page.locator('#toast')).toContainText('Venta registrada: 65 Bs.');
  await expect(page.locator('.row', { hasText: 'Ojo de Bife' })).toContainText('Stock: 3');
});

test('el admin cambia stock y precio, y el menú lo muestra', async ({ page }) => {
  await login(page, 'admin');
  await page.getByRole('button', { name: 'Stock y precios' }).click();
  const row = page.locator('.stock-row', { hasText: 'Bife de Chorizo' });
  await row.getByLabel('Stock de').fill('-3');
  await row.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('#toast')).toContainText('número entero');
  await row.getByLabel('Stock de').fill('2');
  await row.getByLabel('Precio de').fill('62,50');
  await row.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('#toast')).toContainText('guardado');
  await page.goto('/');
  const card = page.locator('.menu-card', { hasText: 'Bife de Chorizo' });
  await expect(card).toContainText('Quedan 2');
  await expect(card).toContainText('62.50 Bs.');
});

test('la sesión de admin se cierra por inactividad', async ({ page }) => {
  await page.clock.install();
  await login(page, 'admin');
  await page.clock.fastForward('16:00');
  await expect(page.getByText('Cerramos tu sesión por seguridad')).toBeVisible();
});

test('con internet lento muestra la parrilla y un aviso', async ({ page }) => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  await page.route('**/demo.js*', async route => { await wait; await route.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByText('Encendiendo la parrilla')).toBeVisible();
  await expect(page.getByText('Tu internet está lento')).toBeVisible({ timeout: 10_000 });
  release();
  await expect(page.getByRole('heading', { name: 'Ojo de Bife' })).toBeVisible();
  await expect(page.locator('#menu-loader')).toBeHidden();
});

test('si se corta el internet, muestra el último menú guardado', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ojo de Bife' })).toBeVisible();
  await page.route('**/demo.js*', route => route.abort());
  await page.reload();
  await expect(page.getByText('Sin conexión')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ojo de Bife' })).toBeVisible();
});

test('guía de bienvenida: una sola vez por persona, y se puede reabrir', async ({ page }) => {
  const guide = page.locator('dialog');
  await page.goto('/');
  await expect(guide).toContainText('Paso 1 de 3');
  await guide.getByRole('button', { name: 'Siguiente' }).click();
  await guide.getByRole('button', { name: 'Siguiente' }).click();
  await guide.getByRole('button', { name: 'Entendido' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ojo de Bife' })).toBeVisible();
  await expect(guide).toHaveCount(0);
  await page.getByRole('button', { name: '¿Cómo hago mi pedido?' }).click();
  await expect(guide).toContainText('Paso 1 de 3');

  for (const [user, text] of [['cajero', 'Revisa los pedidos nuevos'], ['admin', 'Pon el stock del día']]) {
    await login(page, user);
    await expect(guide).toContainText(text);
    await guide.getByRole('button', { name: 'Saltar guía' }).click();
    await page.getByRole('button', { name: 'Salir' }).click();
  }
});
