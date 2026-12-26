# Inventario de servicios — referencia 2026-12-12

> **Referencia histórica del 12/12/2026.** No representa el estado actual. Para el seguimiento consolidado al 26/12/2026, consultar [AUDIT_STATUS.md](AUDIT_STATUS.md). Los números del plan son identificadores de intervención, no números de pull requests de GitHub.

Estado administrativo observado en auditoría previa; no equivale a disponibilidad en vivo. No se incluyen secretos, identificadores internos ni URLs privadas.

| Servicio | Rama | Estado | Ruta de salud existente |
|---|---|---|---|
| multivista-ledrium-proxy | integracion-ledrium-whep | Habilitado | /healthz |
| multivista-shoa-meteo | main | Habilitado | /healthz |
| multivista-youtube-resolver | main | Habilitado | /healthz |
| multivista-pip-composer | test-pip-composer | Habilitado experimental | /health |
| multivista-remote-control | feature/remote-control | Suspendido | /health |
| multivista-proxy-chile-test | pruebas-proxy-chile-c13-tvn | Suspendido | Sin ruta dedicada |
| multivista-remote-preview | Por verificar | Preview | No verificado |
| multivista-ledrium-preview | Por verificar | Preview | No verificado |
| multivista-youtube-live-preview | Por verificar | Preview | No verificado |

Seis servicios web: plan gratuito, una instancia, Oregon según revisión previa. HealthCheckPath vacío en los seis; cinco con autodespliegue por commit (excepto proxy chileno). render.yaml declaraba un servicio. Confirmar configuración y commit desplegado antes de cambios. No confundir rama con versión desplegada.

## Destino
Producción: proxy multimedia, SHOA/meteo, resolvedor YouTube. Experimentos protegidos o suspendidos; previews para validación. PR 04 aislamiento, 26 salud, 27 ramas, 28 blueprint, 29 observabilidad, 30 rollback. No reactivar ni modificar servicios en PR-01.

