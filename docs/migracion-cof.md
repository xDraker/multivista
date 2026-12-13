# Migración del Modo COF integrado
Origen, solo lectura: `xDraker/ModoCOF` en `364f886`. Destino inicial: `xDraker/multivista` en `acd4674`. No reutilizar en ejecución el dominio, archivos remotos ni backend de PANEL MODO COF.

| Área | Multivista | Transferencia segura |
|---|---|---|
| Franjas | `js/cof.js`; dos unidades, Nager.Date, clases de alerta | Comparar calendarios y límites; conservar horarios y perfiles |
| Vista | `index.html`; panel, tarjeta de cuadrícula, presentación F11 en `js/f11-layout.js` | Acotar CSS a COF; conservar layout y preferencias de cámaras |
| Reloj | Bloque integrado en `index.html`; SHOA principal, Ledrium de respaldo | Separar lógica temporal sin duplicar intervalo ni quitar controles |
| Meteo | Bloque integrado; EMA por el servicio SHOA y Open-Meteo | Añadir SACLIM en el mismo servicio, luego portar iconos locales y fuentes |
| PiP | `js/app.js`; COF y compositor multimedia comparten ciclo de salida | Tocar solo el dibujado COF; probar liberación y alternancia de PiP |
| PWA | `manifest.webmanifest` e identidad propios, sin service worker raíz | Mantener marca y no cachear transmisiones; el bus y reloj identifican solo COF |
| Proveedores | HLS, WebRTC/WHEP, YouTube, Twitch y Kick en app.js y proxies | No reemplazar app.js ni reconfigurar los orígenes multimedia |
| Infraestructura | El Render primario de Multivista ejecuta `shoa-meteo/server.js`; Blueprint raíz corresponde al proxy Ledrium | No aplicar cambios al Blueprint del proxy ni modificar el backend del otro repositorio |
| CI | No hay workflows versionados en el árbol inicial; Pages despliega desde main | Ejecutar pruebas locales y guardar evidencia por PR |
 
### Puertas de prueba y reversión
- Backend: respuesta legada, SACLIM válido/ausente, SHOA primario y respaldo, sin registrar variables privadas. Validar en Render antes de que el frontend consuma el campo.
- Navegador: laboral/sábado/domingo/feriado, medianoche/cambio horario, 601/600/120/119/0 s; comprobar ambos contadores y primera/segunda franja.
- Vista: 1280×720, 1366×768, 1600×900, 1920×1080, 2560×1440, 3840×2160 y móvil. Probar F11 y pantalla completa por separado.
- PiP: normal y pantalla completa, cierres repetidos, retorno a PiP multimedia y cierre de pistas. Confirmar cámaras, IPTV, YouTube, Twitch, Kick, Ledrium y preferencias sin tocar su configuración.
- Reversión: revertir únicamente el PR afectado en orden inverso. Para el backend, desplegar el último commit sano de Multivista sin alterar variables ni servicios ajenos. La API meteorológica debe admitir ampliaciones sin romper usuarios antiguos.
- No afirmar que un proveedor, un dispositivo o F11 físico funcionó sin evidencias específicas.
