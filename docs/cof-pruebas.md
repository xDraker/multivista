# Verificación de COF en Multivista

Desde la raíz: `node --test tests/cof-{saclim,weather,shoa,independencia}.cjs`. Para navegador usa Node 22 y Playwright: instala Chromium con `npx playwright install chromium`, ejecuta `node tests/cof-layout.cjs` y `node tests/cof-pip-browser.cjs`. Se admite `CHROMIUM_PATH`.

- Casos automatizados: DMC principal/fallback/sin conexión, SHOA principal/respaldo/recuperación, los umbrales de alerta, la vista a siete tamaños y la operación de PiP con dos vídeos sintéticos reales de navegador.
- No se añade una CSP restrictiva: la respuesta de Pages revisada no trae una política de página y la aplicación usa scripts externos e iframes para vídeo; una política futura necesita inventario y ensayo proveedor por proveedor.
- Sin service worker raíz: no interceptamos ni almacenamos transmisiones multimedia. La caché HTTP de iconos y JS se separa por versión.
- Las pruebas de red no usan credenciales. La observación oficial se comprueba en el backend ya configurado de Multivista, y el frontend nunca recibe la clave.
- El evento F11 de la aplicación no equivalía a pulsar F11 físico en Windows. Los vídeos sintéticos no certifican los streams reales de YouTube, Ledrium, IPTV, cámaras, Twitch o Kick. No se midió rendimiento prolongado de un puesto con seis transmisiones activas.

## Escala de Modo COF

Se conservan los niveles 100, 125, 150, 175, 200, 250 y 300 % y la preferencia local existente. En F11, las vistas flotantes aumentan el ancho del panel dentro de los límites de pantalla para que la escala del reloj integrado y las cuentas regresivas pueda crecer sin alterar las posiciones de las transmisiones. Si una celda de la cuadrícula o la pantalla no ofrece espacio suficiente, se muestra el porcentaje real de los números principales y se mantiene el ajuste solicitado. La información secundaria se adapta por separado. El panel adicional no hereda tamaños de texto de la vista flotante; en pantallas estrechas conserva la selección y utiliza automáticamente la presentación flotante. PiP mantiene su composición de vídeo independiente: su tamaño de ventana depende del navegador.

La regresión `tests/cof-layout.cjs` recorre los siete niveles en las tres presentaciones de escritorio, compara el tamaño calculado de las cuentas y la geometría de una fuente sintética, verifica ajuste móvil, recuperación del panel adicional y persistencia tras recargar. Las pruebas no sustituyen la validación física de F11 ni de fuentes multimedia autorizadas.
