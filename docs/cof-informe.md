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
