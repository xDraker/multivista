# Multivista: seguimiento técnico consolidado

Fecha: 26/12/2026. Revisión de solo lectura de código, pruebas ejecutadas y configuración administrativa del proyecto. Base actual: `bdf5a46f1feaf552c291d8297ba7d54e022be0b0`. Referencia original: [AUDIT.md](AUDIT.md), [REMEDIATION_PLAN.md](REMEDIATION_PLAN.md), [ARCHITECTURE.md](ARCHITECTURE.md), [SERVICE_INVENTORY.md](SERVICE_INVENTORY.md) y [TEST_MATRIX.md](TEST_MATRIX.md) (12/12/2026; se preservan como histórico). Auditoría visual concluida en [ui-ux-final.md](audits/ui-ux-final.md), seis etapas #19, #20, #22–#25. Esta actualización no cambia código, workflows, configuraciones ni servicios.

## Estado comprobado

- GitHub: main en la revisión indicada. CI [51938237583](https://github.com/xDraker/multivista/actions/runs/51938237583), cuatro trabajos verdes, 294 combinaciones de navegador/ancho/cantidad/tema y contratos en ambos temas; publicación [51938235842](https://github.com/xDraker/multivista/actions/runs/51938235842) aprobada. La suite previa de COF, layout, accesibilidad y PiP sintético también está incluida. Estos resultados no certifican servicios externos o seguridad integral.
- La estructura incorpora módulos de escala, reloj y meteorología COF, estilos acotados, iconos SVG y pruebas. El frontend conserva `js/app.js` como orquestador; no hay nuevo framework. La configuración es local y no se introduce service worker raíz.
- Seguridad: se revisaron archivos actuales de los servicios y la configuración de CI; existen controles defensivos previos. Queda verificar su cobertura y eficacia con fixtures aislados, no con ataques o carga a producción. No se realizó auditoría de secretos, vulnerabilidades o dependencias exhaustiva. Los hallazgos preliminares de seguridad no equivalen a explotación confirmada.
- Los PR #4 (control remoto), #16 (candidata COF 1.2.0) y #21 (TVN experimental) son independientes y permanecen abiertos. #6 es documental, no una autorización de release.

## Inventario administrativo actualizado

| Servicio | Rama observada | Estado administrativo / despliegue registrado |
|---|---|---|
| multivista-ledrium-proxy | integracion-ledrium-whep | habilitado; live 4565691; su server.js coincide con el de main |
| multivista-shoa-meteo | main | habilitado; live bdf5a46 |
| multivista-youtube-resolver | main | habilitado; live bdf5a46 |
| multivista-pip-composer | test-pip-composer | habilitado experimental; live 1b83b51 |
| multivista-remote-control | feature/remote-control | suspendido |
| multivista-proxy-chile-test | pruebas-proxy-chile-c13-tvn | suspendido |

Los seis servicios web siguen plan free, Oregon y health check HTTP no configurado. Las rutas de salud existentes en código no equivalen a un monitor configurado. Hay previews y staging separados, fuera de este cambio. No se hicieron peticiones multimedia ni se verificó salud individual en esta revisión. Los servicios SHOA/meteo y YouTube tienen autodespliegue desde main: incluso un merge documental puede generar redeploy; confirmar estado tras merge si se autoriza. No modificar la configuración de Render, el proyecto ModoCOF autónomo ni sus servicios.

## Estado de las 40 intervenciones originales

**V**: alcance documental o automatizado del criterio verificado. **P**: progreso parcial, con cobertura pendiente. **A**: pendiente de revisión/prueba; no declarar resuelto. **E**: experimento separado, no activar. No se suman los estados UI/UX como si fueran validación funcional de todas las fuentes.

| ID | Estado | Evidencia o siguiente validación |
|---|---|---|
| 01 Documentación | V | #6 reconcilia historial con main y las auditorías COF/UI; pendiente aprobación |
| 02 CI | P | #15/#25 cubren JS, COF y tres motores; falta cubrir integralmente los servicios multimedia y revisión de dependencias |
| 03 Secretos/dependencias | A | Auditoría privada de historial, credenciales y versiones; sin afirmar ausencia de secretos o CVE |
| 04 Aislamiento experimental | P | RC y proxy chileno suspendidos; compositor experimental activo y direct-ledrium-test.html sigue en el árbol; evaluar exposición e independencia antes de retirar nada |
| 05 Destinos del proxy | P | Hay controles previos; revisar efectividad con fixtures locales y destinos permitidos sin tráfico a terceros |
| 06 Cuotas/concurrencia | A | Verificar presupuestos, límites y consumo con pruebas aisladas |
| 07 Política multimedia | P | Existe tratamiento de respuestas multimedia; validar aceptación/rechazo y compatibilidad de formatos |
| 08 WHEP | P | Existen límites temporales y manejo de ciclo; validar cancelación, tamaño y limpieza bajo fallo |
| 09 CORS/cabeceras | A | Evaluar contrato de orígenes y compatibilidad; cambios independientes |
| 10 Errores y logs | A | Revisar mensajes y datos sensibles; no incluir detalles privados aquí |
| 11 Resiliencia upstream | P | Hay tiempos máximos/recuperación; medir fallos y límites en entorno controlado |
| 12 Dependencias frontend | A | Scripts externos presentes; revisar versiones, integridad y capacidad de proveedor |
| 13 CSP | A | No se observa CSP explícita en HTML ni política en la revisión previa de Pages; evaluar política compatible, primero en pruebas |
| 14 Almacenamiento | P | Contratos #25: guardar/recargar/cerrar; faltan esquema inválido, migración y URLs sensibles |
| 15 Entradas/DOM | A | Revisar validación y renderizado; no hay XSS confirmado |
| 16 Ciclo player | P | Limpieza existente y #25 cubre cierre/detención; recursos reales y ciclos largos pendientes |
| 17 Carreras asíncronas | A | Probar operaciones obsoletas y concurrencia por panel; no cerrar por UI accesible |
| 18 Ledrium | P | Recuperación implementada previamente; falta WHEP real y caída/reconexión controlada |
| 19 YouTube | P | #5 incorporó resolución; falta validación real y límites de recuperación |
| 20 IPTV | P | #2 incorpora fallback; falta HLS/MPEGTS directo/proxy y fallos reales |
| 21 Recarga | P | Acciones normal y forzada conservadas, #25 recarga/persistencia; probar recuperación real con seis paneles |
| 22 Estado COF | V | #7–#15; pruebas de independencia y estado en vistas/PiP |
| 23 Colores/alertas COF | V | #11/#13/#15; pruebas automatizadas de umbrales y alertas por unidad |
| 24 SHOA | P | #12/#15 prueban sincronización/fallback; validación defensiva NTP de ambos servidores pendiente |
| 25 Meteorología | P | #8/#9/#15, SACLIM/DMC/Open-Meteo, metadata/cache/fallback probados; validar límites y resiliencia de servidor |
| 26 Health checks | A | Configuración administrativa HTTP pendiente; no modificar sin aprobación |
| 27 Ramas productivas | P | Comparado server.js de Ledrium live y main; decidir consolidación y rollback sin alterar producción |
| 28 Blueprint | A | render.yaml sigue limitado al servicio original; evaluar sin aplicar |
| 29 Observabilidad | A | Métricas/errores por servicio y privacidad; sin cargas artificiales en producción |
| 30 Deploy/rollback | P | CI+Pages verificados y SHOA/YouTube live en main; falta procedimiento probado para cada backend |
| 31 Adaptadores | A | Mantener frontend nativo; refactor incremental solo con pruebas de equivalencia |
| 32 Estado central | P | COF modularizado; estado global de reproductores pendiente de evaluación |
| 33 Módulos UI | P | CSS/COF/F11 e iconos separados/normalizados; UI/UX completada, no reescritura global |
| 34 Configuración | A | Revisar contratos, URLs y migración de preferencias |
| 35 Rendimiento | A | No se midió memoria/CPU sostenidos; batería con seis señales autorizadas |
| 36 Emparejamiento remoto | E | #4 suspendido y separado; revisar diseño seguro antes de reactivar |
| 37 Comandos remotos | E | #4, autorización explícita y pruebas negativas antes de exponer |
| 38 UI remota | E | #4, no activar ni fusionar por esta auditoría |
| 39 Salida chilena | E | #21 y proxy experimental separados; usar únicamente fuentes y accesos autorizados |
| 40 PiP | P | #13/#15/#24/#25, PiP sintético individual/compuesto/COF; navegador físico y señales permitidas pendientes |

La clasificación abarca 40/40 intervenciones. V no significa que el PR de documentación esté fusionado ni que toda la seguridad o reproducción esté certificada.

## Matriz de regresión reconciliada

Los 33 criterios históricos se mantienen. **Autom.**: criterio cubierto en la suite documentada para el alcance indicado; **Parcial**: solo una parte o simulación; **Pend.**: no hay prueba suficiente. No sustituir pruebas físicas por WebKit emulado.

| Caso | Estado | Evidencia / límite |
|---|---|---|
| T01 HLS | Pend. | reproducción/recuperación autorizada |
| T02 Proxy IPTV | Pend. | fixture de manifiestos y segmentos y caso legítimo |
| T03 TVN | Pend. | #21 independiente |
| T04 M3U | Parcial | #25 selección local/remota fixture; validar archivos inválidos |
| T05 Ledrium | Pend. | WHEP real, cierre/reconexión |
| T06 YouTube | Pend. | directo, cambio de ID y recuperación |
| T07 Twitch | Pend. | embed real |
| T08 Kick | Pend. | embed real |
| T09 MPEGTS | Pend. | reproducción y limpieza real |
| T10 Captura/recorte | Parcial | #24 teclado/geometría fixture, consentimiento físico pendiente |
| T11 1–6 paneles | Autom. | #25, 294 combinaciones |
| T12 3 y 5 paneles | Parcial | conteos incluidos en #25; comprobar centrado exacto de última fila |
| T13 F11 | Parcial | #15/#24 aplicación y fullscreen Chromium; F11 físico pendiente |
| T14 Temas | Autom. | #25 ambos temas, persistencia |
| T15 Ajuste imagen | Parcial | #25 cambio de ajuste; comprobar fuentes reales |
| T16 PiP individual | Parcial | Chromium sintético, dispositivos pendientes |
| T17 PiP compuesto | Parcial | Chromium sintético, señales reales/audio pendientes |
| T18 PiP COF | Parcial | #13/#15/#24 prueba sintética y estado; equipo real pendiente |
| T19 COF unificado | Autom. | independencia/estado y vistas COF |
| T20 Recargas | Parcial | #25 recarga/persistencia; confirmar forzada y recuperación real |
| T21 SHOA | Autom. | unitarias de fuente y sincronización simulada |
| T22 Pérdida SHOA | Autom. | unitarias fallback/recuperación |
| T23 DMC | Autom. | fixtures SACLIM y meteorología, sin certificación de señal actual |
| T24 Open-Meteo | Autom. | unitarias fuente y estimación |
| T25 Calendario | Parcial | límites de franjas probados; falta batería explícita de feriados y medianoche |
| T26 Franjas | Autom. | umbrales e independencia por unidad |
| T27 Destinos proxy | Pend. | negativos controlados |
| T28 Cuotas | Pend. | pruebas aisladas |
| T29 Internet | Pend. | desconexión y recuperación de cada reproductor |
| T30 Reinicio | Pend. | entorno no productivo |
| T31 Limpieza | Parcial | #25 stop/close/persistencia; medir recursos reales |
| T32 Persistencia | Parcial | #25 guarda y restaura; datos inválidos y migración pendientes |
| T33 Resistencia | Pend. | ejecución prolongada, sin carga a proveedores |

## Próximo orden recomendado

1. Cerrar #6 documental con esta evidencia y sin repetir la auditoría visual. No fusionar sin autorización.
2. Preparar auditoría técnica defensiva por PR independientes: inventario de dependencias, CI de servicios con fixtures, contratos de errores/límites y almacenamiento; registrar resultados sin publicar secretos ni detalles operacionales sensibles. Separar toda configuración productiva.
3. Actualizar #16 desde main preservando UI/UX reciente; ejecutar batería exacta y validar físicamente captura, F11, PiP, señales autorizadas y recargas. No promover 1.2.0 ni publicar release antes de autorización.
4. Evaluar #21 y #4 como mejoras independientes, y rendimiento sostenido solo con entorno autorizado.

En esta revisión se verificaron correspondencia de referencias, estados de GitHub y Render, cobertura de las suites existentes y los 40 identificadores/33 criterios. El diff de #6 queda limitado a seis documentos. El workflow actual filtra cambios por rutas de código/pruebas, por lo que no se espera que se ejecute para docs exclusivamente; no declarar una nueva ejecución. La evidencia de aplicación corresponde al SHA exacto de main indicado. No se realizaron pruebas invasivas, ni despliegues, ni cambios de configuración.

## 26/12 — Contratos HTTP de servicios (etapa técnica 02)

Base: `0d9782d0b14a0defab0918a986d23d7b076c651d`, posterior al #28. La candidata #16 sigue separada y espera validación física. Esta etapa modifica únicamente las pruebas y el workflow de CI.

`node --test tests/service-contracts.cjs` ejecuta 14 casos sobre los tres entrypoints reales con HTTP de loopback y respuestas sintéticas de NTP, DMC, YouTube y Ledrium. No utiliza credenciales de producción, llamadas a proveedores ni nuevas dependencias.

| Servicio | Contrato probado |
|---|---|
| SHOA | Salud, métodos, reloj sincronizado simulado y error de sincronización |
| DMC | Falta de credenciales, EMA/SACLIM, concurrencia de consultas y proveedor indisponible |
| YouTube | Salud, cámara desconocida, ausencia de credenciales, verificación y caché, error de origen |
| WHEP/IPTV | Salud, preflight, método/cámara, señalización sintética, error de origen y validación básica de entrada |

Resultado local: 14/14 con Node 24; los tres archivos de servicio coinciden byte a byte con main. CI incorpora la suite con Node 22 y activa el workflow también ante cambios en `whep-proxy/**` y `youtube-live-test/**`. Permanecen todos los trabajos de regresión frontend.

Intervención 02 pasa a cobertura parcial ampliada. Los criterios T05, T06, T21–T24 y T27 cuentan con contratos adicionales, sin acreditar reproducción física, disponibilidad en producción, validación integral de destinos ni seguridad completa. Quedan por revisar cuotas, timeouts, límites, dependencias y política de proveedores en etapas separadas. No se modifican servicios productivos ni el modo COF autónomo.
