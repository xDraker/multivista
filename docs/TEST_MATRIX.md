# Matriz de pruebas de regresión

> **Referencia histórica del 12/12/2026.** No representa el estado actual. Para el seguimiento consolidado al 26/12/2026, consultar [AUDIT_STATUS.md](AUDIT_STATUS.md). Los números del plan son identificadores de intervención, no números de pull requests de GitHub.

Estado inicial: todas pendientes; no son resultados ejecutados. Registrar fecha, commit, navegador/OS, entorno, resultado (PASS/FAIL/BLOCKED), evidencia sin secretos y hallazgo asociado. Ejecutar pruebas aplicables a cada PR y suite completa antes de hitos de producción.

| ID | Caso | Criterio de aceptación |
|---|---|---|
| T01 | IPTV HLS directo | Reproduce y recupera sin afectar otros paneles |
| T02 | IPTV proxy | Manifiestos y segmentos válidos; Range y redirecciones legítimas |
| T03 | TVN | Reproducción autorizada o fallo informado |
| T04 | M3U local/remota | Importación válida y rechazo de datos inválidos |
| T05 | Ledrium WHEP | Negociación, reconexión y cierre de sesión |
| T06 | YouTube | Directo, cambio de ID y recuperación |
| T07 | Twitch | Embed y controles compatibles |
| T08 | Kick | Embed y controles compatibles |
| T09 | MPEGTS | Reproducción y limpieza |
| T10 | Captura y recorte | Consentimiento local, recorte correcto y cierre de pistas |
| T11 | 1–6 paneles | Distribución sin solapamiento |
| T12 | 3 y 5 paneles | Última fila centrada y tamaños coherentes |
| T13 | F11 | Entrada/salida y layout |
| T14 | Tema claro/oscuro | Colores y persistencia |
| T15 | Ajuste imagen | Proporciones correctas |
| T16 | PiP individual | Activación si compatible y salida limpia |
| T17 | PiP compuesto | Fuentes compatibles y liberación de recursos |
| T18 | PiP COF | Colores correctos solo en modo correspondiente |
| T19 | COF unificado | Estado compartido |
| T20 | Recarga normal/forzada | Ambas disponibles y configuración preservada |
| T21 | SHOA | Fuente y sincronización identificadas |
| T22 | Pérdida SHOA | Fallback y antigüedad visibles |
| T23 | DMC | Estación y fecha correctas |
| T24 | Open-Meteo | Estimación diferenciada de observación |
| T25 | Feriados y calendario | Cambio de día y horario Chile |
| T26 | Franjas COF | Solo franjas correspondientes parpadean |
| T27 | Destinos proxy | Rechazar destinos no autorizados en entorno controlado |
| T28 | Cuotas | Límites verificables sin bloquear uso normal |
| T29 | Internet | Recuperación individual con backoff |
| T30 | Reinicio backend | Reconexión y estado coherente |
| T31 | Limpieza | Sin recursos abandonados tras eliminar panel |
| T32 | Persistencia | Configuración válida y recuperación de corrupción |
| T33 | Resistencia | Sin crecimiento sostenido de recursos ni congelación general |

## Resistencia propuesta
Seis cámaras 24h; seis IPTV 24h; mezcla 48h; COF 72h; PiP 8h; 30 ciclos de red; 100 ciclos de panel; 10 reinicios en entorno de pruebas autorizado. Medir CPU, RAM, red, reconexiones y errores; comparar con referencia. No ejecutar carga sobre producción ni terceros sin autorización. Probar navegadores compatibles, documentar restricciones de gestos de usuario y proveedores.

## Validación PR-01
Solo documentación: revisar enlaces relativos, consistencia de los 40 identificadores y alcance del diff. No afirmar que se ejecutaron pruebas multimedia o de seguridad.

