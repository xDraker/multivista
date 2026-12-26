# Plan de saneamiento v1.0

> **Referencia histórica del 12/12/2026.** No representa el estado actual. Para el seguimiento consolidado al 26/12/2026, consultar [AUDIT_STATUS.md](AUDIT_STATUS.md). Los números del plan son identificadores de intervención, no números de pull requests de GitHub.

40 intervenciones propuestas en 8 etapas. Los números son identificadores del plan, no números reales de GitHub. PR-01 documental; todos los demás pendientes. Cada rama nace de main actualizado, un objetivo por PR, revisión, pruebas aplicables, rollback y aprobación antes de fusionar. No modificar Render sin autorización. Priorizar incidentes reales sobre el orden previsto.

| PR | Rama | Entregable |
|---|---|---|
| 01 (00 Preparación) | docs/audit-baseline | Documentación base |
| 02 (00 Preparación) | ci/basic-validation | CI sintaxis y pruebas básicas |
| 03 (00 Preparación) | security/secrets-review | Revisión historial y dependencias |
| 04 (00 Preparación) | infra/experimental-isolation | Aislar experimentos |
| 05 (01 Seguridad backend) | security/ssrf-hardening | Validación efectiva de destinos |
| 06 (01 Seguridad backend) | security/rate-limiting | Cuotas y concurrencia |
| 07 (01 Seguridad backend) | security/media-content-policy | Política MIME |
| 08 (01 Seguridad backend) | security/whep-hardening | Límites y cancelación WHEP |
| 09 (01 Seguridad backend) | security/cors-headers | CORS y cabeceras |
| 10 (01 Seguridad backend) | security/error-sanitization | Errores y logs seguros |
| 11 (01 Seguridad backend) | security/upstream-resilience | Timeout y circuit breaker |
| 12 (02 Seguridad frontend) | security/frontend-dependencies | Versiones y SRI |
| 13 (02 Seguridad frontend) | security/content-security-policy | CSP compatible |
| 14 (02 Seguridad frontend) | security/storage-validation | Esquema y migración |
| 15 (02 Seguridad frontend) | security/frontend-inputs | DOM y URLs |
| 16 (03 Estabilidad) | fix/player-lifecycle | Limpieza independiente |
| 17 (03 Estabilidad) | fix/async-player-races | Cancelar operaciones obsoletas |
| 18 (03 Estabilidad) | fix/ledrium-recovery | Reconexión individual |
| 19 (03 Estabilidad) | fix/youtube-recovery | Resolución y reintentos |
| 20 (03 Estabilidad) | fix/iptv-recovery | HLS y MPEGTS |
| 21 (03 Estabilidad) | fix/reload-recovery | Recarga normal y forzada |
| 22 (04 COF y datos) | refactor/cof-state | Motor único |
| 23 (04 COF y datos) | fix/cof-visual-consistency | Colores e intermitencia |
| 24 (04 COF y datos) | security/shoa-clock | Validación NTP |
| 25 (04 COF y datos) | fix/weather-resilience | Caché y antigüedad |
| 26 (05 Infraestructura) | infra/health-checks | Salud de procesos |
| 27 (05 Infraestructura) | infra/production-branches | Consolidar main |
| 28 (05 Infraestructura) | infra/render-blueprint | Infraestructura declarativa |
| 29 (05 Infraestructura) | infra/observability | Métricas y logs |
| 30 (05 Infraestructura) | infra/deployment-validation | Validación y rollback |
| 31 (06 Arquitectura) | refactor/player-adapters | Adaptadores |
| 32 (06 Arquitectura) | refactor/application-state | Estado central |
| 33 (06 Arquitectura) | refactor/ui-modules | Interfaz modular |
| 34 (06 Arquitectura) | refactor/configuration | Configuración central |
| 35 (06 Arquitectura) | perf/resource-optimization | Medir y optimizar |
| 36 (07 Evolución) | feature/remote-secure-pairing | PIN y sesiones |
| 37 (07 Evolución) | feature/remote-command-api | Comandos autorizados |
| 38 (07 Evolución) | feature/remote-interface | Interfaz remota |
| 39 (07 Evolución) | feature/chilean-egress | Salida chilena confiable |
| 40 (07 Evolución) | feature/pip-composition | Composición avanzada |

## Puertas de salida
- 00: referencia, CI y exposición experimental controlada.
- 01: pruebas negativas y reproducción legítima conservada.
- 02: proveedores compatibles, configuraciones válidas y entradas seguras.
- 03: recuperación por panel sin interrumpir otros.
- 04: reglas COF preservadas, hora y datos con estado de vigencia.
- 05: despliegues trazables y reversibles.
- 06: equivalencia funcional y mediciones comparativas.
- 07: autorización, expiración, revocación y pruebas de viabilidad antes de activar.

## Política de PR
Registrar hallazgos, archivos, cambios, riesgos, pruebas ejecutadas y pendientes, impacto Render y rollback. No eliminar funciones sin aprobación. Mantener ambos botones de recarga. No migrar de framework ni contratar infraestructura sin decisión expresa. Si aparece una credencial comprometida, revocar/rotar de inmediato con autorización y gestionar divulgación privada. El aislamiento urgente de experimentos puede adelantarse. Ver [auditoría](AUDIT.md) y [matriz](TEST_MATRIX.md).

