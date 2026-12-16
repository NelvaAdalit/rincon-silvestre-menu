# Rincón Silvestre: menú y panel

Menú digital con pedidos y reservas por WhatsApp, y un panel para el personal.

- **Menú** (`/`): el cliente elige platos, ve qué está agotado y envía su pedido.
- **Panel** (`/admin`): el cajero aprueba pedidos y registra ventas. El admin también maneja stock, precios y el dashboard.

Tecnología: JavaScript con Vite, Vercel (hosting) y Firebase (login y base de datos).

## Probar en tu computadora

Necesitas Node 22.

```bash
npm install
npm run demo   # sin Firebase, con datos de mentira
```

Abre http://localhost:3000 y http://localhost:3000/admin.html. En modo demo sirve cualquier contraseña: un correo que empiece con `cajero` entra como cajero y cualquier otro como admin.

## Cómo funciona un pedido

```
pendiente ──aprobar──> aprobado ──pago confirmado──> pagado
    │                     │                             │
 rechazar              cancelar                 anular (solo admin)
```

El cliente **no paga** hasta que el cajero aprueba. Al aprobar se reserva el stock, y al cancelar vuelve. Solo lo pagado cuenta en el dashboard.

## Configurar Firebase

Haz esto dos veces, con dos proyectos: uno para pruebas (`rincon-stg`) y otro para el real (`rincon-prod`). Así nunca pruebas con datos de verdad.

1. En https://console.firebase.google.com crea el proyecto y, dentro, una app **Web**. Guarda los datos que te muestra.
2. **Authentication**: activa *Correo electrónico/contraseña*. En *Configuración*:
   - desactiva que los usuarios puedan **crear cuentas** por su cuenta;
   - deja activada la **protección contra enumeración de correos**;
   - exige contraseñas de 12 caracteres o más.
3. **Authentication > Usuarios**: crea una cuenta por persona, con su correo real (ahí llega el enlace de "Olvidé mi contraseña"). Copia el **UID** de cada una.
4. **Firestore Database**: créala en modo de **producción**.
5. En Firestore crea la colección `staff`. Por cada persona, un documento cuyo **ID es su UID**, con el campo de texto `role` = `admin` o `cajero`.
6. Publica las reglas de seguridad. **Sin este paso el panel no funciona:**

   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules --project ID-DE-TU-PROYECTO
   ```

7. Copia `.env.example` como `.env.local` y complétalo con los datos de **pruebas**. Corre `npm run dev`, entra a `/admin.html` y en *Stock y precios* pulsa **Cargar los 12 productos**.

Para quitarle el acceso a alguien, borra su documento en `staff`: pierde el permiso al instante.

## Ramas y publicación

| Rama | Para qué | Dónde se ve | Firebase |
|---|---|---|---|
| `main` | La versión oficial | Tu dominio | `rincon-prod` |
| `stg` | Probar antes de publicar | Vista previa de Vercel | `rincon-stg` |
| `feature/...` | Un cambio en desarrollo | Tu computadora | `rincon-stg` |

Vercel ya está conectado al repositorio: cada rama que subes genera su vista previa, y `main` es la versión oficial. El build y las cabeceras de seguridad están en `vercel.json`.

En Vercel, en *Settings > Environment Variables*, carga las 4 variables de `.env.example` dos veces: en **Production** con los datos de `rincon-prod` y en **Preview** con los de `rincon-stg`. Después vuelve a desplegar para que se apliquen.

Para hacer un cambio:

```bash
git switch stg && git pull
git switch -c feature/mi-cambio
# ...programas y pruebas...
git push -u origin feature/mi-cambio
```

1. Abre un Pull Request hacia `stg`. GitHub corre todas las pruebas solo.
2. Míralo en la vista previa de `stg`.
3. Si todo está bien, abre otro Pull Request de `stg` a `main`. Eso publica.

Si algo sale mal, en Vercel entra a *Deployments* y vuelve a la versión anterior (*Instant Rollback*). Si cambiaste `firestore.rules`, publícalas también en cada proyecto.

Conviene proteger `main` en GitHub (*Settings > Branches*) para que solo acepte Pull Requests con las pruebas en verde.

## Orden del código

```
src/
  config/     Datos del negocio y conexión a Firebase
  domain/     Las reglas: carrito, pedidos, stock, reportes. No conoce pantallas ni base de datos
  data/       Leer y guardar. index.js decide de dónde salen los datos
  services/   Login y recibo PDF
  ui/         Piezas de pantalla reutilizables. Los textos de la guía de bienvenida están en onboarding.js
  pages/      menu.js y el panel (admin/), con un archivo por pestaña
  styles/
pruebas/      Todo lo que es prueba vive aquí y nunca llega a producción
  unitarias/  Las reglas de domain/          npm test
  reglas/     Ataques a firestore.rules      npm run test:rules   (necesita Java 21)
  e2e/        Navegador real (Playwright)    npm run test:e2e     (necesita Chrome)
  demo/       Base de datos de mentira
firestore.rules   Quién puede hacer qué. Es la seguridad de verdad
vercel.json       Build y cabeceras de seguridad
```

**Para agregar algo:** la regla va en `domain/` con su prueba, la lectura o escritura en `data/`, la pantalla en `pages/`, y el permiso en `firestore.rules`. Una pestaña nueva del panel es un archivo en `pages/admin/` con una función `render`, más su línea en `VIEWS` (`admin/index.js`) y su botón en `admin.html`.

**¿Por qué no microservicios?** Son varios servidores que hay que publicar, vigilar y pagar por separado. Sirven cuando hay varios equipos. Aquí los módulos ya están separados, y Vercel y Firebase crecen solos. Si un día hace falta un servidor (por ejemplo, para cobros automáticos), se agrega esa única pieza.

**Fotos:** se aceptan de Cloudinary, Unsplash o `public/`. Para otro sitio, agrégalo en `vercel.json` **y** en `firestore.rules`.

Ver también [docs/SEGURIDAD.md](docs/SEGURIDAD.md).
