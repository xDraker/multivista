# Tercera auditoría de Multivista: continuidad de reproducción

30 de diciembre de 2026 (Santiago). Base: `b5965f65ffee7f71764c1678e37709953bcc8db0`. [CI de main 52001029761](https://github.com/xDraker/multivista/actions/runs/52001029761), aprobado. Se comprobaron 10 archivos de producción en https://multivista.isroot.in (index, js/app, estilos, iconos, COF, F11), idénticos byte a byte con esa base.

El informe visual recibido registra 9,2/10 (valoración cualitativa), un hallazgo de Impeccable 4.13.22 en 1280×800, 390×844 y 320×568: uso predominante de Inter. Se conserva Inter, jerarquía, controles y distribución aprobados. La vista limpia existente (F11/pantalla completa) ya reduce el área de controles durante reproducción; no se añade otro menú. Los problemas siguientes se comprobaron mediante interacción, no un detector de portada.

## Hallazgos reproducidos y corrección

| Caso | Base Chromium 143 | Candidato |
|---|---|---|
| Agregar otro panel al vídeo activo | Tarjeta anterior sustituida; estado EN VIVO pasa a LISTO. El render separa y reinserta todos los iframes. | Tarjeta y reproductor supervivientes permanecen conectados; estado EN VIVO y avance real conservados, sin nueva solicitud de iframe. |
| Cerrar todos | Elemento de vídeo separado, pero `paused=false` y conservaba `src`. | Seis de seis vídeos pausados, sin `src` ni `srcObject`. Temporizadores y recursos de proveedores se liberan independientemente, incluso si falla un destructor. |
| Cambiar fuente de captura | El código conservaba los indicadores de captura y recorte al sustituir la URL. | El nuevo tipo de fuente es correcto y se detienen las pistas anteriores. Una captura pendiente no reaparece si el panel se cierra; si las seis posiciones se llenan mientras se elige la ventana, se descarta la captura y se detienen sus pistas. |
| Vista limpia sin API fullscreen | El primer toque oculta controles, un segundo toque no los vuelve a mostrar. | El botón «Mostrar controles» reaparece en modo de respaldo; se abre/cierra también si el navegador rechaza fullscreen. Conserva la reproducción. F11 y fullscreen nativo siguen siendo independientes. |

No se modifica la geometría ni el recorte de los paneles, colores, tipografía, fuentes externas, proxy, backend, COF, límite de seis, ni versión publicada. Los repositorios de prueba (#16, #21 y #4) permanecen separados.

## Pruebas

`node tests/functional-playback.cjs` usa el HTML/JavaScript de la aplicación. Chromium local 143: ruta del botón Agregar, Reproducir, Agregar M3U, elegir/reemplazar al límite, rechazar séptimo, Detener y Cerrar todo. Las peticiones reales de proveedores se interceptan: YouTube y Twitch utilizan SDKs de prueba, Kick un iframe sintético, HLS un SDK simulado; no se contacta ningún proveedor externo. El caso directo fallido se recupera con una respuesta de proxy simulada. Se prueba identidad del iframe y ausencia de nuevas solicitudes en alta/baja/reemplazo ajenos.

- Seis paneles con tres vídeos reales del patrón generado y tres iframes de prueba.
- Seis vídeos nativos simultáneos, todos con incremento de reloj superior a 0,4 s en una misma muestra (~0,42 s en cada uno). No constituye un benchmark de 6 emisiones de alta resolución ni una garantía de capacidad de hardware. Los seis tienen geometría visible, sin desbordamiento horizontal a 1280×800, 390×844 y 320×568.
- Tema claro/oscuro y teclado; F11, respaldo sin fullscreen y rechazo simulado de fullscreen; cierre de la fuente y foco del resto.
- Captura simulada mediante canvas/MediaStream nativos; cambio a vídeo directo, liberación de pistas, solicitud que termina tras cerrar el panel y solicitud que termina cuando no queda capacidad.

El archivo `tests/fixtures/synthetic-video.webm.b64` contiene solamente el patrón de vídeo creado localmente, sin sonido:

```sh
ffmpeg -f lavfi -i 'testsrc2=size=32x24:rate=4' -t 30 -an -c:v libvpx -b:v 8k -deadline good -cpu-used 4 -y synthetic-video.webm
base64 -w76 synthetic-video.webm > tests/fixtures/synthetic-video.webm.b64
```

También se ejecutaron localmente 7 pruebas COF, 14 contratos de servicios, 110 geometrías de recorte (incluido audio), PiP nativo Chromium con COF/2 fuentes sintéticas, 21 escalas COF, 56 combinaciones de legibilidad, iconos, cabecera, menús, accesibilidad axe (0 violaciones en escenarios comprobados), teclado y contratos de UI. CI incluye la nueva regresión en Chromium y conserva la matriz UI de Chromium, Firefox y WebKit anterior. Se mantienen las condiciones de F11/PiP físicas y las verificaciones de señales reales autorizadas como pendientes: no se acredita disponibilidad de YouTube/Twitch/Kick, CORS/HLS real, latencia, consumo CPU/red en seis emisiones reales ni permiso de captura en iPhone o Windows por estas pruebas controladas.

Siguiente validación física: seis fuentes autorizadas y representativas en el equipo del usuario; observar tiempo de inicio, continuidad, imagen y audio tras agregar/quitar otra, cambio de tema, F11, recuperación ante pérdida de conexión, PiP y recorte. No activar proxy nuevo ni fusionar borradores por esta validación.
