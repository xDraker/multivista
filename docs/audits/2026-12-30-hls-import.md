# Multivista: seguimiento de reproducción HLS y límites de importación

30/12/2026, Santiago. Base publicada: `eafab5743075c79981909e1188adfb9443801636` (#31). La revisión se limita a importación de fuentes, reproducción y liberación de recursos. No cambia el diseño de la pantalla inicial, Inter, COF, F11, PiP, recorte, backend ni versión.

## Reproducción y recursos, base #31

Prueba local en Chromium 143. Se generó un patrón de vídeo sin sonido mediante FFmpeg (H264/TS, 160×90 a 8 fps, 60 s, segmentos de 2 s) y se usó el patrón WebM propio de #31. Todas las peticiones de proveedores externos fueron bloqueadas; la biblioteca **real** hls.js 1.5.18 se sirvió desde el paquete de prueba del mismo número de versión que el script CDN existente.

| Escenario | HLS nativo | Hls.js / MSE |
|---|---:|---:|
| Tres HLS + tres WebM: avance simultáneo en muestra de ~2 s | 2,04 s cada vídeo | 2,02 s cada vídeo |
| Seis ciclos con reemplazo M3U, baja y alta | Cinco reproductores ajenos al cambio conservados | Cinco reproductores ajenos al cambio conservados |
| Manifiesto que responde 404, fallback de proxy simulado con manifiesto y segmentos locales | Reproduce | Reproduce |
| Cierre final | Seis vídeos pausados y liberados; cero entradas activas | Seis vídeos pausados y liberados; cero entradas activas |
| Errores JavaScript | 0 | 0 |

Para la segunda columna de decodificación se simuló exclusivamente que el navegador no anunciaba soporte HLS nativo; no se simularon MSE, hls.js ni datos de los segmentos. El proxy real no se consultó. CDP tras GC: heap JS de la prueba MSE 7,08 MB antes de la muestra, 7,78 MB tras seis ciclos y 4,65 MB al cerrar. En nativo 3,09 → 3,34 → 3,35 MB; el pequeño aumento incluye diálogo y listas. Medición puntual, con referencias conservadas por las propias aserciones de liberación, no una certificación de ausencia de fugas prolongadas, rendimiento HD, CPU/red o señales reales.

## Dos problemas reproducidos con controles de la base

1. **Fuentes → Importar URL**, manifiesto HLS de 30 segmentos: el mensaje indica 30 canales, abre seis paneles MPEG-TS y descarta 24. Un manifiesto no es una lista de canales: sus segmentos y variantes son partes de una fuente. Se distingue media/master antes de analizar URLs y se mantiene la URL original como **un** panel HLS. Si la URL no acaba en .m3u8, se guarda una indicación HLS comprobada, válida también después de recargar; se elimina al cambiar a una URL distinta.
2. Descarga M3U pendiente con dos canales; llenar los seis paneles antes de responder: la base termina con **8/6 paneles**. Se calcula la capacidad al finalizar la consulta, antes de agregar. Si resta un cupo se agrega uno y se muestra cuántos quedaron; sin cupos no se agrega ningún canal.

Los archivos HLS locales no son listas de canales: si se carga un archivo con segmentos (aunque sean URLs absolutas), se explica que debe importarse la URL original del manifiesto. No se inventa una URL de origen ni se abre cada fragmento.

## Prueba permanente de regresión

`node tests/remote-import.cjs`: Chromium, recorrido real por los controles de fuentes. Comprueba manifiesto media y master, uno sin extensión, clasificación/persistencia y reproducción MSE real cuando hay soporte del códec H264, eliminación de la indicación al cambiar de fuente, rechazo razonado de manifiesto local, M3U ordinario de dos canales, importación demorada con un cupo y con cero cupos, seis paneles conservados e IDs intactos. Se bloquean peticiones externas. El paquete de hls.js se usa sólo en pruebas y es la versión ya utilizada por producción.

Fixture sin sonido, exclusivamente patrón geométrico local (32×24, 4 fps, 8 s), en `tests/fixtures/synthetic-hls.json`. Generación reproducible:

```sh
ffmpeg -f lavfi -i 'testsrc2=size=32x24:rate=4' -t 8 -an \
  -c:v libx264 -preset ultrafast -tune zerolatency -pix_fmt yuv420p \
  -profile:v baseline -g 8 -keyint_min 8 -sc_threshold 0 \
  -hls_time 2 -hls_list_size 0 -hls_playlist_type vod \
  -hls_segment_filename 'segment-%03d.ts' index.m3u8
```

El JSON almacena el texto del manifiesto y los segmentos TS codificados Base64, sin material audiovisual de terceros. Se mantiene el resto de regresiones de #31 y la matriz de tres navegadores. No se declara verificada la disponibilidad de proveedores, la autenticación, señales reales, hardware ni reproducción con DRM.
