# Informe de migración COF · Candidata 1.2.0

La migración toma como referencia PANEL MODO COF en `364f886` y parte de Multivista en `acd4674`. El repositorio de origen y su backend Render permanecieron en solo lectura.

| Etapa | PR de GitHub | Estado y merge | Archivos principales |
|---|---|---|---|
| 01 | [#7](https://github.com/xDraker/multivista/pull/7) | Fusionado `7bdf1e3` | `docs/migracion-cof.md` |
| 02 | [#8](https://github.com/xDraker/multivista/pull/8) | Fusionado `46e3e71` | `shoa-meteo/server.js`, `tests/cof-saclim.cjs` |
| 03 | [#9](https://github.com/xDraker/multivista/pull/9) | Fusionado `9ccf0a8` | `index.html`, `js/cof-weather.js`, `assets/weather/`, pruebas meteorológicas |
| 04 | [#10](https://github.com/xDraker/multivista/pull/10) | Fusionado `9ef0e9a` | `index.html`, CSS COF, prueba de diseño |
| 05 | [#11](https://github.com/xDraker/multivista/pull/11) | Fusionado `67e2b91` | `js/cof.js`, fase y regresión de alertas |
| 06 | [#12](https://github.com/xDraker/multivista/pull/12) | Fusionado `15426ca` | módulo SHOA y prueba de respaldo |
| 07 | [#13](https://github.com/xDraker/multivista/pull/13) | Fusionado `cc25b37` | `js/app.js` (PiP COF), prueba nativa |
| 08 | [#14](https://github.com/xDraker/multivista/pull/14) | Fusionado `2cd6c99` | icono COF, versiones de recursos; PWA de Multivista intacta |
| 09 | [#15](https://github.com/xDraker/multivista/pull/15) | Fusionado `edfcb4f` | CI, prueba de independencia y guía |
| 10 | PR de esta rama | Candidata sin fusionar | README, versión, changelog e informe |

## En producción (13-12-2026)
- El dominio `multivista.isroot.in` mostró ambas unidades, reloj SHOA sincronizado, temperatura EMA y **Mayormente nublado** observado por SACLIM a las 07:00 Santiago. El botón de PiP COF abrió y cerró la vista.
- El Render existente desplegó el backend desde Multivista; respondió con EMA y SACLIM de Quinta Normal. Verificados SHOA primario y respaldo Ledrium. No se crearon servicios, no se cambiaron variables ni se modificó el Render de PANEL MODO COF.
- No se modificaron manifiesto, favicon o CNAME original. No se añadió un service worker que pudiera interceptar transmisiones.
- Las etapas iniciales se probaron localmente: no existía CI versionado. La etapa 09 añadió el workflow que [pasó en GitHub](https://github.com/xDraker/multivista/actions/runs/49098172804).

## Matriz
| Control | Estado |
|---|---|
| SHOA principal/respaldo | Confirmados en endpoints, recuperación y reloj referencial simulados |
| EMA y SACLIM | Confirmados en backend y UI; fallback Open-Meteo y dato vencido simulados |
| U4 y U14/U15 | Horarios conservados, umbrales e independencia comprobados en Chromium |
| Resoluciones, iconos | Siete resoluciones y SVG locales; sin desbordamiento horizontal |
| PiP COF y multimedia | COF confirmado en vivo; PiP nativo normal, fullscreen, evento F11 y compositor probados con vídeo sintético |
| Preferencias, recarga y PWA | Identidad y claves de Multivista no se reemplazaron; no se certificó instalación en otros dispositivos |
| Proveedores y dispositivos | Pendiente F11 físico en Multivista, validación en iPhone Safari si aplica, y reproducción de transmisiones reales del puesto (IPTV/cámara, Ledrium, YouTube/Twitch/Kick) |
| Rendimiento | Se verificaron pistas detenidas, temporizador único de SHOA y ausencia de peticiones meteorológicas con COF inactivo; falta medición sostenida con seis transmisiones reales |
| CSP | No se impuso política nueva que pudiera bloquear vídeo; futura política requiere validación por proveedor |

Errores evitados: precedencia de CSS ocultaba la fuente meteorológica; se corrigió dentro del panel. La actualización de filas reiniciaba la fase de alerta; ahora se conservan los nodos y se comparte una fase por unidad. Sin datos válidos no se muestra una estimación como observación oficial. No se ha creado release ni se ha publicado la versión 1.2.0 hasta cerrar la verificación de puesto.

## Actualización de candidata · 26-12-2026

Base actual: `0d9782d0b14a0defab0918a986d23d7b076c651d` (PR #28). Se conservan íntegramente todos los cambios fusionados de main. El único cambio en código de la candidata es el texto de versión del pie en index.html; README, changelog e informe de aceptación se actualizan por separado. No se modifican CSS, JS, activos, workflows, configuración Render, PWA, calendarios, franjas ni servicios. No se incorporan los PR experimentales #21 y #4.

| Verificación | Resultado previo de main |
|---|---|
| Auditoría visual #19–#25 | 294 combinaciones (7 anchos × 7 cantidades de paneles × 2 temas × 3 motores); iconos, teclado y axe |
| Escalas COF #26 | 21 escenarios (siete escalas × tres presentaciones), adaptación móvil, persistencia, geometría sintética |
| Compactación #27 | CTA visible completo en 320 × 568; cuatro controles de 44 px; opciones accesibles |
| Jerarquía #28 | Impeccable 4.13.20: flat-type-hierarchy corregido en escritorio y móvil; Inter conservado |
| CI main #28 | [51980853211](https://github.com/xDraker/multivista/actions/runs/51980853211), cuatro trabajos aprobados |
| Publicación main #28 | [51980851894](https://github.com/xDraker/multivista/actions/runs/51980851894), archivos del sitio verificados |

Informes: [auditoría final UI/UX](audits/ui-ux-final.md), [compactación móvil](audits/ui-ux-mobile-compact.md), [jerarquía tipográfica](audits/ui-ux-type-hierarchy.md), [plan técnico consolidado](AUDIT_STATUS.md). La cobertura automatizada no demuestra funcionamiento sostenido con señales reales, seguridad integral ni compatibilidad física de cada navegador.

### Pruebas locales de la candidata

Se cotejaron los 55 archivos de código, estilos, activos, pruebas, configuración y README de la copia base contra sus blobs de main: 55 coincidencias. El cambio HTML de la candidata se limita al texto de versión del pie. Se ejecutaron en Chromium 98 combinaciones de la matriz completa (7 anchos × 7 cantidades × 2 temas), además de las pruebas de menús, iconos, accesibilidad axe, teclado, persistencia, 7 pruebas unitarias COF, 21 combinaciones de escala y PiP/F11 sintéticos. Todas aprobaron. Falta comprobar el CI del commit actualizado en GitHub y la validación física.

### Validación física antes de autorizar el merge

Dado que la aplicación publicada 1.1.0 contiene exactamente el mismo código funcional que esta candidata, estas pruebas pueden realizarse en [Multivista](https://multivista.isroot.in/) sin desplegar el borrador. Usar exclusivamente señales a las que el usuario tenga acceso autorizado; no divulgar URL privadas, credenciales ni capturas de información de trabajo.

- [ ] Windows: abrir las transmisiones habituales, comprobar imagen/audio y que cada panel mantenga su ajuste.
- [ ] Activar Modo COF desde Opciones. Verificar reloj SHOA (estado observado, no asumir sincronización), clima y ambas unidades U4 / U14-U15. Comprobar alertas independientes cerca del límite de franja si se presenta la ocasión.
- [ ] Abrir y cerrar PiP COF **antes de F11** sin detener las transmisiones; luego alternar F11, PiP y pantalla normal.
- [ ] En F11, probar las presentaciones separada/integrada/panel adicional y las siete escalas. Comprobar que el texto queda legible, que el porcentaje efectivo se informa si hay límites de espacio, que se preservan los vídeos y que posición/tamaño manual funciona.
- [ ] Captura autorizada: comprobar selección de pestaña/ventana y que el recorte permanezca estable al redimensionar.
- [ ] Guardar vista; recarga normal y forzada, verificar preferencias y escala persistentes. Una captura de pantalla requiere autorización del navegador al volver a cargar.
- [ ] iPhone: revisar tema claro/oscuro, botón de agregar, controles, reproducción compatible y PiP solo si la plataforma lo admite.
- [ ] Confirmar al responsable cualquier fallo y las condiciones de reproducción. No declarar una prueba física aprobada sin confirmación.

Pendiente de autorización explícita para fusionar #16 y, de forma independiente, para crear etiqueta y release v1.2.0. Los servicios de Render y la versión pública siguen sin cambios por este PR.
