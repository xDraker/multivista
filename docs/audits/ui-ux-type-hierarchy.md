# Segunda auditoría UI/UX: jerarquía tipográfica

Base: PR #27, commit `9a4442c04d57b245abc38ba34bbca5b9048a07f6`.
Se conserva Inter, la identidad visual, los textos, el contraste, los controles táctiles de 44 px y la nueva compactación móvil. No se modifican JavaScript, lógica de reproducción, COF, F11 ni PiP.

## Ajuste localizado

| Elemento | Antes (escritorio/móvil) | Después (escritorio/móvil) |
|---|---:|---:|
| H1 marca | 19 / 18 px | 22 / 21 px |
| H2 estado vacío y diálogos | 17 / 17 px | 18 / 18 px |
| Texto de instrucciones | 14 / 14 px | 14 / 14 px |

La relación H2/texto pasa de 1,21 a 1,29. El H1 conserva el peso y estilo actual.

## Comprobación reproducible

Impeccable **4.13.20**, misma instalación, Chromium conectado por CDP, ambas revisiones servidas localmente y solicitudes externas bloqueadas. Se contrastan el tema oscuro y el estado inicial con 1280 × 800 y 390 × 844. No se aplican supresiones.

| Regla | Antes | Después |
|---|---|---|
| flat-type-hierarchy | 1 advertencia por resolución | 0 |
| overused-font | 1 detección por resolución | 1, justificada |

Impeccable termina con código 2 en ambos casos por la detección de Inter. Se conserva esa familia por legibilidad, coherencia y adecuación al monitor de transmisiones. No se persigue cero detecciones mediante un cambio cosmético de fuente.

La medición adicional de 320 × 568 muestra que el final de controles sigue en 259 px, y el botón principal termina en 468 px (100 px de margen). Se añaden aserciones de H1/H2, texto, relación de tamaños, encabezado de diálogo y visibilidad del CTA a la matriz existente. Las pruebas locales de Chromium, accesibilidad, 7 unitarias COF y 21 combinaciones de escala, F11 y PiP sintético pasan. CI de tres motores pendiente al abrir el PR.

El resultado se circunscribe a los hallazgos de la segunda auditoría; la validación física de reproducción, COF y F11 continúa separada.
