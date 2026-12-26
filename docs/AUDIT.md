# Auditoría de Multivista — 2026-12-12

> **Referencia histórica del 12/12/2026.** No representa el estado actual. Para el seguimiento consolidado al 26/12/2026, consultar [AUDIT_STATUS.md](AUDIT_STATUS.md). Los números del plan son identificadores de intervención, no números de pull requests de GitHub.

Referencia documental: 2904883d486382e775a5f37473609f039142ef50. Auditoría previa principalmente estática de main, ramas experimentales y configuración Render; no implica que el commit desplegado sea idéntico. P0 crítico, P1 alto, P2 medio, P3 bajo, P4 mejora. No se confirmó P0. Las prioridades son preliminares. Estado de todos los hallazgos: pendiente de validación/corrección. No publicar secretos, URLs privadas ni instrucciones de explotación; detalles sensibles se gestionarán de forma privada.

## Backend e infraestructura

| ID | Riesgo | Hallazgo | Acción / PR |
|---|---|---|---|
| MV-SEC-001/008 | P1 | Proxy multimedia público y límites de consumo insuficientes | Cuotas, concurrencia, autenticación según necesidad / 06 |
| MV-SEC-002 | P1 | Protección de destinos de proxy requiere refuerzo; explotación no verificada | Validación de destino y conexión / 05 |
| MV-SEC-003 | P1 | Política de contenido externo insuficiente | Tipos multimedia permitidos / 07 |
| MV-SEC-004 | P1 | Límites de tiempo y respuesta WHEP insuficientes | Cancelación y límites / 08 |
| MV-SEC-005 | P2 | CORS permisivo | Política por servicio; CORS no sustituye autenticación / 09 |
| MV-SEC-006 | P2 | Errores internos visibles | Sanitización / 10 |
| MV-SEC-007 | P2 | Validación NTP insuficiente | Cliente robusto / 24 |
| MV-INF-001 | P2 | Rama de integración usada en producción | Verificar equivalencia y consolidar / 27 |
| MV-INF-002 | P2 | Health checks sin configurar | Configurar rutas / 26 |
| MV-INF-003 | P2 | Riesgo operativo de infraestructura gratuita | Tolerar reinicios / 11, 30 |
| MV-INF-004 | P2 | Validación automática insuficiente | CI / 02 |

## Frontend

| ID | Riesgo | Hallazgo | PR |
|---|---|---|---|
| FE-001 | P2 | CSP no explícita en HTML revisado | 13 |
| FE-002/005 | P2 | Dependencias externas y SRI | 12 |
| FE-003/004 | P2 | Persistencia de URLs y esquema de configuración | 14 |
| FE-006 | P3 | Página experimental en producción | 04 |
| FE-007 | P2 potencial | Entradas dinámicas y DOM requieren revisión; XSS no confirmado | 15 |

## Estabilidad

BUG-001/002/003/006: congelaciones de Ledrium, YouTube, panel/reloj y recarga ineficaz observadas anteriormente; reproducir antes de cerrar (PR 18,19,21). BUG-004/005: colores e intermitencias COF observados anteriormente (23). BUG-007/008: riesgo de recursos residuales y limpieza agrupada (16,17). BUG-009/010: reconstrucción DOM y temporizadores independientes (33,35). BUG-011/012: dependencia de resolución externa y recuperación lenta (19). BUG-013: duplicación NTP (24). BUG-014: restricciones PiP del navegador (40). Prioridad funcional alta para congelaciones y ciclo de vida; media para los demás.

SHOA-001–004: duplicación, validación, concurrencia y reloj de caché (P2/P3; PR 24). MET-001–004: manejo de credenciales según contrato del proveedor, límites de respuesta, formatos y estación fija (P2/P4; PR 25). YT-001–006: protección de recursos, política de reintentos, estado en memoria y nomenclatura (P2–P4; PR 06,19,31).

## Experimentos

- RC-001–014: registro, tokens, expiración, validación de comandos, límites, origen, heartbeat, PIN, persistencia, búsqueda de sesiones y revocación. P1/P2 condicionados a reactivación; mantener suspendido y rediseñar (36–38).
- PIP-001–009: autorización de operaciones, aislamiento del navegador, sesiones, limpieza de procesos, errores, archivos temporales y limitaciones de audio/FPS. P1/P2/P4; aislar primero (04), evaluar después (40).
- CL-001–005: confianza en proxies externos, límites, memoria, protocolos y validez de diagnóstico. P1/P2/P4; mantener suspendido (39).

## Limitaciones

Sin pentest, carga, análisis CVE exhaustivo, revisión completa de historial o secretos, comprobación de variables de entorno, ni validación de todos los despliegues. Revisión frontend parcial. No declarar corregido ningún hallazgo hasta verificarlo. Los errores históricos pueden haber sido corregidos posteriormente. Ver [plan](REMEDIATION_PLAN.md), [inventario](SERVICE_INVENTORY.md) y [pruebas](TEST_MATRIX.md).

