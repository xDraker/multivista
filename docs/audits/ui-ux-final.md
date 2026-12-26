# Auditoría UI/UX final de Multivista

Fecha: 26/12/2026. Base inicial: 44a586b86978e59a3775cb1063f63ad063c72618 (auditoría 25/12). Versión auditada y desplegada: commit 3f47eda12481d6cffceb96dd90b954bf640d618b, Multivista 1.1.0. Alcance: interfaz inicial, paneles y estados simulados, temas, navegación, teclado, COF (SHOA/DMC), PiP y recuperación; sin cambios de servicios ni release. Los siete recursos de producción coinciden con la candidata #24, verificada tras su publicación.

## Cambios y resultados

| Hallazgo | Corrección | PR |
|---|---|---|
| M01 tipografía | Textos funcionales mayores y lectura de estados | #19 |
| M02 contraste | Pie 4,18 → 7,25:1 oscuro y 5,23:1 claro | #19 |
| M03 controles móviles | 44×44 px en cabecera y herramientas de panel en móvil | #19 |
| M04 iconos | SVG propios con nombres accesibles; PiP y pantalla distinguidos | #20 |
| M05 cabecera | Un único título y atribución conservada | #22 |
| M06 contador | 0/6 visible en móvil; actualizado hasta 6/6 | #22 |
| M07 prioridades | Fuentes destacadas sin paneles, reproducción con paneles; orden estable | #23 |
| M08 estado vacío | «Agrega tu primera transmisión» y CTA específico | #23 |
| M09 fuente Inter | Se conserva por legibilidad, densidad y estabilidad | Justificado |
| M10 tracking | Eliminación del subtítulo inglés y microetiqueta decorativa | #22 |
| M11 CTA bajo pliegue | Visible en las siete anchuras probadas | #19 |
| M12 botones recortados | Todos los botones dentro del panel de captura a 320 px | #19 |
| Accesibilidad transversal | Menús y diálogos por teclado, recorte y F11, foco, estados | #24 |

## Detector y revisión contextual

Impeccable **4.13.20** se ejecutó mediante Chromium/CDP contra ambas revisiones locales exactas, con las mismas medidas y solicitudes externas bloqueadas. El escaneo inicial se limita a la portada sin paneles.

| Resolución | Base: detecciones + avisos | Final: detecciones + avisos |
|---|---:|---:|
| 1280×800 | 4 + 2 | 1 + 1 |
| 390×844 | 5 + 2 | 1 + 1 |

La detección restante es la familia Inter y el aviso es la jerarquía tipográfica plana. Ambos se justifican: la tipografía de sistema/Inter es estable para monitoreo y una pantalla operativa vacía no requiere añadir encabezados decorativos. No se trata de una puntuación ni de una certificación. En ambos temas se comprobó contraste de estados, legibilidad y tamaño de controles. En seis paneles estrechos el texto de nombre/estado se abrevia visualmente por espacio; los botones quedan completos. No se confunde un error de la fuente de prueba con una señal en vivo.

Web AI Slop: desapareció el subtítulo redundante y la mezcla de emojis en controles; se conserva un diseño de monitor, colores funcionales, paneles que representan transmisiones y el verde para la acción principal. No hay hero comercial, bento decorativo, niveles de precios, promesas comerciales ni ornamentos innecesarios. No AI Slop: textos de acciones y errores se revisaron en contexto; «Agrega tu primera transmisión», «Agregar transmisión», «Detener todo» y «La configuración se guarda en este dispositivo» identifican tareas y persistencia; se mantiene terminología técnica necesaria (M3U, HLS, PiP, SHOA). No se aplicaron cambios globales motivados solamente por una regla del detector.

## Pruebas

- Chromium local: 98 combinaciones (320/390/768/851/1024/1280/1920 × 0 a 6 paneles × ambos temas). Sin desbordamiento documental, CTA visible, controles dentro del panel, contraste ≥4,5:1 de pie y estados; menús y diálogo operativos.
- Chromium, dos temas: selección de fuente local/remota por teclado, diálogos y retorno de foco, agregar/quitar paneles, guardar/recargar, ajuste de imagen, audio y detener todas las fuentes. Las URLs de prueba son inválidas y el tráfico externo se bloquea.
- Suite previa de #24: siete unitarias COF, 56 combinaciones, iconos, cabecera, estados de menús, once estados axe-core 4.11.1 sin infracciones WCAG automatizadas detectadas; PiP nativo/compuesto/COF con vídeo sintético, F11 de aplicación y fullscreen Chromium. CI 51918930041 y publicación 51918928748 aprobados.
- Nueva matriz GitHub Actions en tres motores, cada uno 98 combinaciones y contratos de uso en ambos temas. Firefox local no inició dentro del tiempo disponible; WebKit local requiere libgtk-4.so.1/libgraphene-1.0.so.0. Ambos se comprobaron en runners de GitHub con las dependencias de Playwright. **CI 51919704985 aprobado**: verify + Chromium (160523805591), Firefox (160523805629), WebKit (160523805265), cuatro jobs verdes; 294 combinaciones en CI y contratos en ambos temas por motor.
- Las capturas inicial/final permiten comparar 390 y 1280, 0 y 6 paneles, temas claro y oscuro; los vídeos representan fixtures, no señales reales. No se han obtenido métricas de reproducción real, carga sostenida ni consumo de recursos.

## Validación física pendiente

En el PC corporativo verificar F11 nativo, captura/recorte con ventana o pestaña real, PiP individual y combinado, COF y fuentes autorizadas YouTube/Ledrium, Twitch/Kick/HLS/IPTV. En iPhone/iPad comprobar Safari/iOS y las capacidades reales de PiP, fullscreen y permisos de captura. La emulación WebKit no representa una validación física. Comprobar orden de tabulación de reproductores externos y lector de pantalla; el reordenamiento convencional de paneles sigue siendo por arrastre. Las APIs disponibles pueden variar por navegador. No se modifica el PR #21 (TVN), #16 (candidata COF 1.2.0), #6 (auditoría técnica anterior), #4 (mando remoto), Render, ModoCOF ni las señales de origen.

No se crea etiqueta ni release. El PR #25 espera autorización de merge; no se publica una versión nueva. [Resultados CI](https://github.com/xDraker/multivista/actions/runs/51919704985).
