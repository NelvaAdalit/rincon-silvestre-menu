# Seguridad (OWASP Top 10:2025)

Idea central: **todo lo que corre en el navegador se puede manipular**. Por eso cada permiso se comprueba en `firestore.rules`, dentro de Google, y no en la pantalla.

| Categoría | Cómo estaba | Qué se hizo |
|---|---|---|
| A01 Control de acceso | No había panel | Roles `admin` y `cajero`, solo asignables desde la consola. Un cliente no puede leer ni modificar ningún pedido, ni el suyo, aunque conozca el id |
| A02 Configuración insegura | Sin cabeceras de seguridad. Se publicaba el código fuente completo (*source maps*) | CSP estricta, HSTS, bloqueo de iframes, permisos mínimos. Sin *source maps* |
| A03 Cadena de suministro | `lucide@latest` se cargaba desde otro sitio sin versión fija. `npm audit`: 5 avisos, 4 altos | Librerías con versión fija y servidas desde tu dominio. `npm audit`: 0 avisos. Revisión en cada cambio y aviso mensual de actualizaciones |
| A04 Criptografía | HTTPS de Cloudflare | HSTS. Las contraseñas las guarda Firebase, nunca este código |
| A05 Inyección | Los platos se insertaban como HTML | Todo entra como texto (`h()` en `ui/dom.js`). Los saltos de línea se limpian para que nadie falsifique líneas del pedido |
| A06 Diseño inseguro | Sin control de stock | El cliente manda solo producto y cantidad, **nunca precios**. Se aprueba antes de cobrar. Stock y pedido cambian juntos o no cambia nada |
| A07 Autenticación | No había login | Cierre por inactividad (admin 15 min, cajero 60 min). Sesión máxima de 12 horas, exigida también por la base de datos. Los mensajes no revelan qué correos existen |
| A08 Integridad | Scripts externos sin verificar | Ya no hay scripts externos. Pruebas automáticas antes de publicar |
| A09 Registro | Nada | Cada pedido, venta y cambio guarda quién y cuándo. Los ajustes manuales de stock quedan en `stockMovements`, que no se puede editar ni borrar |
| A10 Manejo de errores | Errores sin control | Mensajes claros, sin datos técnicos. Si algo falla a mitad, no se guarda nada |

## Lo que todavía depende de ti

1. **Pedidos falsos.** Como los clientes no tienen cuenta, alguien podría enviar muchos pedidos basura. No afectan el stock ni las ventas, pero llenan la bandeja y gastan la cuota de Firebase. La defensa es **Firebase App Check**: conviene activarlo antes de difundir mucho la página.
2. **Confianza en el cajero.** Un cajero con conocimientos técnicos podría modificar el stock o aprobar con otro total saltándose la pantalla. Queda registrado con su usuario, pero no se impide. Evitarlo requiere un servidor propio.
3. **Capturas de pago.** Se falsifican fácil. Confirma siempre en la app del banco.
4. **Datos personales.** Los pedidos guardan nombre, teléfono y dirección. Borra los antiguos desde la consola cuando ya no los necesites.
5. **Una cuenta por persona**, nunca compartida, y verificación en dos pasos en tus cuentas de Google, GitHub y Cloudflare.
6. La `apiKey` de Firebase es pública por diseño. Una **cuenta de servicio** (archivo `.json` con `private_key`) nunca debe subirse al repositorio.
