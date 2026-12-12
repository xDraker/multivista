# Arquitectura actual y objetivo

## Actual
Frontend estático: index.html (interfaz y lógica auxiliar), js/app.js (paneles, reproductores, captura y PiP), js/cof.js (franjas), js/f11-layout.js (layout), css/styles.css y manifest.webmanifest. Configuración local en navegador. Proveedores externos: IPTV HLS/MPEGTS, YouTube, Twitch, Kick, Ledrium WebRTC, SHOA y meteorología.

```mermaid
flowchart TD
  UI[Frontend estático] --> P[Reproductores y paneles]
  UI --> S[Configuración local]
  P --> E[Proveedores multimedia]
  P --> M[Proxy IPTV y WHEP]
  P --> Y[Resolvedor YouTube]
  UI --> H[SHOA y meteorología]
  M --> E
```

Backends Node: whep-proxy, shoa-meteo, youtube-live-test. Experimentos separados: remote-control, proxy-test, pip-composer. Ver [inventario](SERVICE_INVENTORY.md). La captura requiere consentimiento local; PiP y pantalla completa dependen del navegador.

## Objetivo incremental (no implementado)
Separar js/core (estado, eventos, almacenamiento), js/players (adaptadores HLS, MPEGTS, WHEP, YouTube, Twitch, Kick, captura), js/services (hora, meteo, feriados, recuperación), js/ui (paneles, COF, PiP, F11). Mantener app.js como orquestador. Extraer lógica inline progresivamente. Conservar JavaScript sin framework nuevo.

Contrato propuesto de adaptador: iniciar, detener, destruir, consultar estado, recuperar; cancelación de operaciones obsoletas y limpieza idempotente. Estado COF calculado una sola vez y representado en cada modo. Recuperación escalonada por panel con backoff y límite; recarga general como último recurso.

Separar proxy multimedia, servicios de datos y futuro control remoto. Este último tendrá WSS, emparejamiento PIN, sesiones con TTL, revocación, autorización por comando, validación de esquema y límites. No ejecución arbitraria ni acceso al equipo. Mantener experimentos fuera de producción hasta validar seguridad. No mover directorios backend sin coordinar rutas de despliegue y rollback.
