# Segunda auditoría UI/UX: compactación móvil

Base: `f18c30d1b22915890edc9b2ee5220055e3bd74ca` (PR #26, 26 de diciembre de 2026).
Se reproduce la medición del informe del usuario en Chromium con las fuentes remotas bloqueadas y sin transmisiones reales. Se conserva el diseño aprobado, el idioma, la fuente Inter, los pictogramas y los controles de 44 × 44 px.

## Cambio acotado

- En gestión móvil hasta 850 px, Opciones pasa a la fila de la marca, con el mismo menú y sus funciones; las otras cuatro acciones forman dos filas uniformes, con etiquetas cortas y nombres accesibles completos. En escritorio se mantienen las cinco acciones y los nombres largos.
- Se reduce el espacio alrededor del estado vacío, conservando instrucciones y el botón principal. Se mantiene el énfasis contextual por estado de reproducción.
- El ajuste no modifica el grid de vídeo, PiP, las franjas, el reloj, el clima, la escala COF ni las funciones de F11. La preferencia de reproducción y las fuentes siguen guardándose.

## Mediciones (estado inicial, tema oscuro)

| Vista | Final de controles antes → después | Botón principal, borde inferior antes → después |
|---|---:|---:|
| 320 × 568 | 333 → 259 px | 589 → 465 px |
| 390 × 844 | 304 → 242 px | 560 → 447 px |
| 1280 × 800 | 130 → 130 px | 368 → 368 px |

El botón de 320 px queda completamente visible con 103 px de margen inferior; antes excedía 21 px. Las cuatro acciones móviles tienen altura de 44 px. La geometría de escritorio no cambia en la medición. Se incorporan aserciones para el botón completo, ubicación de Opciones, dimensiones, disposición, navegación por teclado, desbordamiento, cambio de ancho y menú desplegado. La matriz existente verifica los temas y de cero a seis paneles. Las fuentes sintéticas y la prueba de navegador no sustituyen una comprobación física de reproducción.

## Pendientes independientes

Jerarquía tipográfica H1/H2 (sin modificar aún), decisión justificada de mantener Inter y comprobación de dispositivos físicos.
