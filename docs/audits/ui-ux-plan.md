# Plan consolidado de saneamiento visual de Multivista

Referencia: [auditoría 25/12/2026](ui-ux-2026-12-25.md), 10 hallazgos aportados y 2 reproducidos adicionalmente. Base publicada: Multivista 1.1.0. El objetivo es una aplicación de monitoreo legible en el puesto de trabajo y controlable desde un teléfono, conservando la función y la identidad. No se implanta una plantilla ni se cambia la lógica multimedia para mejorar una medición estética.

## Etapas y criterios de aceptación

| Etapa | Rama y PR | Hallazgos | Alcance y criterio | Estado |
|---|---|---|---|---|
| 1. Legibilidad | fix/ui-legibility-touch, #19 | M01–M03, M11–M12; parte de M10 | Tipografía, pie ≥4,5:1, objetivos táctiles 44 px, CTA visible, controles sin recorte | Fusionado, CI/producción verificados |
| 2. Iconografía | fix/ui-svg-icons, #20 | M04 | SVG propios locales con trazos coherentes; PiP, captura y cámaras inequívocos; etiquetas accesibles, estados y menús conservados | Fusionado, CI/producción verificados |
| 3. Cabecera y contador | refactor/ui-monitor-header, #22 | M05, M06, M10 | Consolidar título/atribución y restituir contador 0/6 en móvil; conservar marca, plataformas y accesos de monitoreo; prototipo aprobado por el propietario | Fusionado, CI/producción verificados |
| 4. Menús y microcopy | refactor/ui-menu-priority, #23 | M07, M08 | Fuentes primero al estar vacía; reproducción y gestión al estar en operación; no ocultar opciones; redacción breve en español de Chile | Fusionado, CI/producción verificados |
| 5. Accesibilidad y resiliencia visual | fix/ui-accessibility-monitor, #24 | Revisión transversal | Foco, teclado, diálogo y contraste de estados, control táctil; ajustes claros/oscuros y vídeo sin deformar; preservar soluciones #19 y etapa 2 | Fusionado, CI y producción verificados |
| 6. Auditoría integral final | test/ui-regression-monitor, #25 | M01–M12 | Comparar Impeccable 4.13.20, Web AI Slop y No AI Slop; matriz 7+ anchos, 0–6 paneles, estados, temas, navegadores y validación de señales reales y F11/PiP | CI aprobado; validación física pendiente |

M09 (Inter) se mantiene por rendimiento y lectura de monitoreo; no es un fallo funcional. No se persigue cero detecciones si afectan la función. PR #4 (mando remoto), #6 (auditoría técnica anterior) y #16 (candidata 1.2.0) permanecen independientes. Revisar el PR #6 para integrar hallazgos técnicos sin duplicación y el #16 solo con pruebas físicas, sin aprobar automáticamente su release. No cambiar Render, ModoCOF autónomo ni las fuentes originales de multimedia.

## Reglas

Cada etapa parte de main actualizado. Revisar PR abiertos y workflows, preparar una rama específica, medir antes/después, ejecutar regresiones de COF/F11/PiP y pruebas nuevas; revisar diff y CI exacto. No hacer merge sin autorización expresa. Verificar GitHub Pages por coincidencia de archivos y repetir la prueba funcional afectada. Solo iniciar cambios dependientes después de publicar y verificar el PR anterior. No abrir PR simultáneos que modifiquen los mismos controles; nunca reescribir ramas existentes, lanzar releases ni modificar servicios productivos sin aprobación.

Conservar 6 paneles, importación M3U/URL, reproducción, cámaras YouTube/Ledrium, Twitch/Kick, HLS/IPTV, captura y recorte, ajuste independiente, guardado local, normal/forzada, modo limpio F11, PiP individual/compuesto/COF, franjas U4 y U14/U15, intermitencias, horarios y meteorología SHOA/DMC. Los tests sintéticos no validan permisos reales de captura, iframe ni la compatibilidad de las señales. El informe final debe distinguir navegador automatizado y PC/iPhone físico.

## Registro de pruebas

Etapa 1: 56 combinaciones Chromium, 7 unitarias y pruebas COF/F11/PiP. CI #19 51881381437 y post-merge 51882190844 aprobados, publicación verificada por seis archivos; commit fd5173d6adca60338e9591cfde331068de110e3f. Impeccable 4+2 a 2+0 escritorio y 5+2 a 2+0 móvil. Sin lanzamiento.

Etapa 2: SVG locales con máscaras CSS y color actual, sin dependencias, texto visible conservado y aria-label en controles sin texto. Actualizaciones de icono en estados de audio, ajuste, tema, reloj, fullscreen, edición y PiP; los cheurones se derivan de aria-expanded. No se altera el algoritmo ni el orden de las acciones.

Validación local etapa 2: los 56 casos de legibilidad se repitieron sin desbordamientos; `tests/ui-icons.cjs` verifica máscaras SVG válidas para 11 acciones, nombres accesibles de controles sin texto, cheurones, tema, silenciar/activar audio, ajuste del panel, quitar panel y acceso a menú F11. Las 7 unitarias COF, layout (7 resoluciones + franjas/clima) y PiP de Chromium sintético también aprobaron. CI pendiente; las APIs de vídeo y permisos siguen sujetos a la validación física.

Etapa 2: #20 fusionado y publicado (20c1faa741867a7b7e7d16ed786de3b5dd42d1d5), CI previo 51883270909 y posterior 51884858456 aprobado; 7 archivos coinciden con producción.

Etapa 3: prototipo aprobado 25/12/2026 23:57 (Santiago), logo e identificación del autor conservados, subtítulo inglés y título redundante retirados, plataformas visibles, contador 0/6 junto a los controles 44 px. Un solo encabezado principal, contador aria-live. Se mantiene oculto en vista limpia/F11. No se cambia la capacidad ni el almacenamiento.

Validación etapa 3: nueva prueba de cabecera en 7 anchos (320–1920), contador tras agregar los 6 paneles, rechazo del séptimo, recarga con persistencia, quitar uno, cerrar todos, cambio de tema y ocultación/retorno al entrar/salir F11. Aprobadas las 56 combinaciones visuales, 7 unitarias, regresión SVG, F11/COF y PiP sintético. Impeccable 4.13.20 en Chromium CDP: 2 detecciones y 0 avisos → 1 detección (Inter) y 1 aviso (jerarquía tipográfica plana), tanto 1280 como 390. El aviso corresponde a una reducción deliberada de encabezados redundantes en una herramienta operativa; no se añaden títulos decorativos para eliminarlo. No se ha certificado navegador/dispositivo físico ni transmisión real; CI pendiente.

Etapa 3: #22 fusionado y publicado (69bba9eb6480e5bd3d7458eb36ef5b124d704c1c), CI previo 51887282188 y posterior 51887549155 verdes; siete archivos publicados verificados. #21 (prueba de TVN por pestaña oficial) es un borrador independiente; no se toca.

Etapa 4: mantener siempre las cinco acciones en su lugar. Al iniciar sin paneles se destaca Fuentes y paneles con borde/acento verde; cuando existen paneles, Reproducción. No se desactivan botones, no se infiere que una fuente esté en vivo y no se cambia reproducción ni su orden. El CTA principal conserva el verde sólido y la guía ahora indica cómo agregar una primera transmisión; incluye HLS y M3U. Se corrige mayúscula de «Reproducir todo» y «Detener todo». El resaltado es exclusivamente de gestión (no F11).

Validación local etapa 4: `tests/ui-menu-priority.cjs`: énfasis único según cero o más paneles, orden DOM de cinco acciones intacto, 320/390/768/1280 px, tema claro/oscuro, agregar, detener, recargar, cerrar todos, menús de canales y opciones. Se repitieron 56 combinaciones visuales, regresiones de cabecera/contador, iconografía, 7 unitarias, pruebas COF/F11 y PiP con vídeo sintético: todas pasaron localmente. CI pendiente. Los paneles de evidencia visual se cargaron con dominios de prueba bloqueados, no son transmisiones reales; por ello pueden mostrar errores de fuente. No se cambia la ruta de reproducción ni se integra el PR #21.


Etapa 4: #23 fusionado (c639b99e7ac545be3780c5229c8aebe418201ec4), CI 51888886693 y 51891461089 aprobados; siete archivos publicados verificados.

## Etapa 5: accesibilidad y teclado
Base exacta: c639b99e7ac545be3780c5229c8aebe418201ec4 (main, 26/12/2026). Los canales remotos disponibles se representaban como artículos con click, sin botón ni entrada por teclado (0 botones de canal en la prueba base). Esc no cerraba los menús normales y la acción podía dejar el foco en un control oculto. Los diálogos de agregar, PiP, reemplazar y recortar carecían de nombre programático explícito. El recorte y el ajuste F11 requerían puntero. Los canales abiertos estaban atenuados y las opciones de reemplazo conservaban fondo oscuro en modo claro.

Correcciones: botones nativos para canales remotos disponibles, nombre individual en botones de lista local, relación aria-controls y estado del listado; Esc y retorno del foco al desencadenante, foco tras eliminar un panel/canal, nombres de diálogos y foco inicial de formulario. Conserva el comportamiento modal nativo y la alternativa con ratón/táctil. Recorte: flechas mueven, Mayús + flechas redimensionan; posición y tamaño en porcentaje con anuncio. En F11, la manilla de edición admite flechas para mover y Mayús + flechas para ampliar/reducir, guardando la distribución existente; Esc termina edición y recupera foco. Foco visible incluso en vista limpia, contraste de canales abiertos y selector de reemplazo claro; movimiento reducido de transiciones no operativas (la intermitencia de franjas conserva su significado). No se altera la reproducción, fuentes, conteo máximo, persistencia de señales, franjas ni meteorología.
 
Validación: nueva prueba Chromium con axe-core 4.11.1 solo como dependencia de CI. Base: 0 infracciones WCAG automatizadas en portada y formulario de ambos temas; no equivale a accesibilidad completa. La prueba funcional distingue la ausencia de botones remotos en base y verifica selección con Enter, Space en lista local, Escape, Tab/modal, foco visible/retorno, reemplazo con seis paneles, recorte de vídeo sintético con teclado y persistencia, F11 y ajuste de reloj por teclado. Once estados axe (portada, formulario, PiP y lista en ambos temas, panel activo, reemplazo y recorte) sin infracciones WCAG detectadas. Se repiten siete pruebas unitarias COF, 56 combinaciones de legibilidad, iconos, cabecera, menús, layout y PiP sintético. CI del PR pendiente. No se certifican WCAG, lectores de pantalla físicos, arrastre de paneles en la edición normal por teclado, controles internos de reproductores externos ni señales reales. La auditoría integral multi-navegador es la siguiente etapa.

Etapa 5: #24 fusionado (3f47eda12481d6cffceb96dd90b954bf640d618b), CI previo 51918274736, CI posterior 51918930041 y Pages 51918928748 aprobados. Siete archivos publicados verificados; se repitió la suite de accesibilidad.

Etapa 6: [informe final](ui-ux-final.md). Matriz ampliada a todos los conteos 0–6 y tres motores con CI; Impeccable 4.13.20 repetido en la base y versión publicada. Sin cambios de aplicación ni release.
CI #25 51919704985 aprobado en los cuatro jobs. 294 combinaciones de viewport/cantidad/tema en Chromium, Firefox y WebKit, y contratos en ambos temas por motor. Validación física todavía pendiente; no bloquea el PR de pruebas y documentación.
