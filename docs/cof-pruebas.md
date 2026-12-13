# Verificación de COF en Multivista

Desde la raíz: `node --test tests/cof-{saclim,weather,shoa,independencia}.cjs`. Para navegador usa Node 22 y Playwright: instala Chromium con `npx playwright install chromium`, ejecuta `node tests/cof-layout.cjs` y `node tests/cof-pip-browser.cjs`. Se admite `CHROMIUM_PATH`.

- Casos automatizados: DMC principal/fallback/sin conexión, SHOA principal/respaldo/recuperación, los umbrales de alerta, la vista a siete tamaños y la operación de PiP con dos vídeos sintéticos reales de navegador.
- No se añade una CSP restrictiva: la respuesta de Pages revisada no trae una política de página y la aplicación usa scripts externos e iframes para vídeo; una política futura necesita inventario y ensayo proveedor por proveedor.
- Sin service worker raíz: no interceptamos ni almacenamos transmisiones multimedia. La caché HTTP de iconos y JS se separa por versión.
- Las pruebas de red no usan credenciales. La observación oficial se comprueba en el backend ya configurado de Multivista, y el frontend nunca recibe la clave.
- El evento F11 de la aplicación no equivalía a pulsar F11 físico en Windows. Los vídeos sintéticos no certifican los streams reales de YouTube, Ledrium, IPTV, cámaras, Twitch o Kick. No se midió rendimiento prolongado de un puesto con seis transmisiones activas.
