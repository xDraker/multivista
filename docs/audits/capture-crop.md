# Corrección de geometría de capturas recortadas

Fecha: 26/12/2026. Base: `8e673afc125916cdd50a87127acb6801be17ed36`.

## Origen y alcance

Se compararon los HTML Multivista-TVN.html y Multivista-TVN-Recorte.html, el HEAD de #21 (`b5b056e1ab8114f34e6308457b0a1a6138afdef8`) y main. La variante corregida y el PR experimental contienen el mismo cálculo proporcional: un marco centrado con relación de aspecto derivada de la resolución original y el rectángulo normalizado. Antes, el vídeo ampliado ocupaba toda la celda con `object-fit:fill`, deformando cualquier área cuyo aspecto no coincidiera con ella. La vista previa del editor también podía estirarse al limitar exclusivamente la altura del canvas.

Se adapta exclusivamente esa geometría al flujo común `attachCaptureStream`, utilizado para pantalla, ventana y pestaña. El marco usa unidades de contenedor y responde a cambios de la celda; los eventos loadedmetadata y resize actualizan el aspecto de la fuente sin sustituir el vídeo o su MediaStream. El editor conserva puntero, teclado, selección relativa, restauración y accesibilidad. Mientras existe un recorte, el ajuste de relleno no lo deforma. No se incorpora ninguna integración TVN ni cambios de reproducción, backend, COF, clima, reloj o configuración de servicios. El máximo actual de seis transmisiones continúa vigente.

## Evidencia antes/después

Chromium, 1280 × 800, captura sintética de 640 × 360 y rectángulo de 50 % × 90 % centrado. En ambas revisiones, el panel mide 1230 × 501 px.

| Medición | main | Candidata |
|---|---:|---:|
| Aspecto real de la región | 0,98765 | 0,98765 |
| Aspecto dibujado | 2,45509 | 0,98765 |
| Escala horizontal | 3,84375 | 1,54629 |
| Escala vertical | 1,54627 | 1,54627 |

Un círculo se veía como una elipse; el mismo círculo conserva la forma con el marco corregido. El panel no cambia de tamaño: las bandas vacías absorben la diferencia de proporciones.

## Pruebas

`node tests/capture-crop.cjs`: 110 verificaciones geométricas aprobadas en Chromium. La prueba pasa por el entrypoint real de captura con MediaStream de canvas y pista de audio sintética, cuatro recortes, fuente horizontal/vertical, cambio de resolución con recorte activo, uno a seis paneles, dos tamaños de ventana, maximización/restauración, F11 de la aplicación, ajuste global, persistencia de coordenadas y cierre de pista. Se prueba la geometría de una celda 3×3 mediante una cuadrícula de prueba; no se habilitan nueve paneles. El flujo y el audio de pantalla/ventana/pestaña físico requieren validación de permisos y señal en Windows.

También aprobados en local: 98 combinaciones responsive Chromium, teclado/axe, PiP sintético, 21 escalas COF, iconos, cabecera, menús y 21 pruebas unitarias/servicios. Se conserva el CI anterior y se añade la batería nueva al trabajo Chromium. El HTML portátil generado fuera del repositorio pasó las mismas 110 verificaciones desde file://. En el ZIP se incluyen los recursos de la candidata para ejecutar el HTML junto a sus archivos locales.

Pendiente: CI de GitHub en el HEAD de este PR y prueba física en Chrome/Edge. No fusionar hasta confirmación del usuario. El PR #21 queda fuera de alcance.
