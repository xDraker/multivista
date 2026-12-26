<a href="https://xdraker.github.io/multivista/"><img src="assets/multivista-logo.svg" alt="MULTIVISTA — Live Stream Monitor" width="330"></a>

# Multivista 1.2.0 (candidata)

[![Licencia AGPL v3](https://img.shields.io/badge/Licencia-AGPL--3.0--only-blue?style=flat-square)](LICENSE)
[![Desarrollo con asistencia de IA](https://img.shields.io/badge/Desarrollo-Asistido%20por%20IA-7952b3?style=flat-square)](https://ai-label.org/index_es.html)
[![Versión](https://img.shields.io/badge/Versi%C3%B3n-1.2.0%20candidata-blue?style=flat-square)](https://github.com/xDraker/multivista)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Frontend-222222?style=flat-square&logo=github)](https://xdraker.github.io/multivista/)
[![Render](https://img.shields.io/badge/Render-Proxy-46E3B7?style=flat-square&logo=render&logoColor=black)](https://render.com/)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![YouTube](https://img.shields.io/badge/YouTube-Live-FF0000?style=flat-square&logo=youtube)
![IPTV](https://img.shields.io/badge/IPTV-HLS%20%2F%20MPEG--TS-0078D4?style=flat-square)
![Ledrium](https://img.shields.io/badge/Ledrium-WebRTC%20%2F%20WHEP-6F42C1?style=flat-square)
![Captura](https://img.shields.io/badge/Captura-%C3%81rea%20personalizada-16834F?style=flat-square)
![SHOA](https://img.shields.io/badge/Reloj-SHOA%20NTP-005A9C?style=flat-square)
![Paneles](https://img.shields.io/badge/Paneles-Hasta%206-555555?style=flat-square)

Dashboard web para monitorear hasta seis fuentes de vídeo en una distribución configurable.

## Fuentes compatibles
- YouTube y YouTube Live mediante YouTube IFrame Player API.
- Listas M3U: importa un archivo local y se extraen sus enlaces HTTP/HTTPS.
- HLS (.m3u8) mediante hls.js o reproducción HLS nativa del navegador.
- Vídeo directo compatible con HTML5, por ejemplo MP4.

## Uso
1. Abre la aplicación.
2. Agrega un enlace o importa una lista .m3u.
3. Presiona **Reproducir** en cada panel.
4. Usa el control de tamaño para alternar entre pequeño, normal, ancho y completo.
5. Activa **Editar diseño** para arrastrar paneles y reordenarlos.
6. Guarda la vista; paneles y preferencias quedan en LocalStorage.

## Modo COF integrado

Reloj SHOA, franjas U4 y U14/U15, cielo observado por DMC SACLIM, temperatura y humedad DMC EMA y pronóstico Open-Meteo identificado por separado. Usa el backend de Multivista y no requiere PANEL MODO COF.

- Desde **Opciones**, activa Modo COF y elige presentación separada, integrada con SHOA o panel adicional.
- La escala admite 100, 125, 150, 175, 200, 250 y 300 %. Si el espacio disponible limita el tamaño, muestra la escala efectiva; las transmisiones mantienen su distribución.
- **PiP Modo COF** está disponible sin entrar en F11, cuando el navegador admite Picture-in-Picture y captura de canvas.
- En móvil, Opciones queda junto a la marca. Los cuatro accesos principales conservan objetivos táctiles de 44 px.

Consulta el [informe de migración y aceptación](docs/cof-informe.md), la [auditoría UI/UX](docs/audits/ui-ux-final.md) y el [plan técnico consolidado](docs/AUDIT_STATUS.md).

## Límites importantes
- M3U es un formato de lista de referencias, no un formato de vídeo. Cada URL incluida debe ser reproducible por el navegador.
- Los enlaces HLS deben permitir CORS desde el dominio de la aplicación.
- RTSP, UDP multicast y enlaces IPTV privados no se reproducen directamente en GitHub Pages; requieren un gateway que los convierta a HLS o WebRTC.
- YouTube puede bloquear la reproducción incrustada para determinados vídeos/canales. La calidad depende de YouTube y de la conexión; 1080p es una meta, no una garantía.
- Los navegadores pueden restringir autoplay y reproducción simultánea de audio. El audio se inicia silenciado y puede activarse individualmente por panel.

## Publicación
En GitHub: **Settings → Pages → Deploy from a branch → main → /(root)**. Esta rama es candidata: la publicación 1.2.0 y cualquier etiqueta/release requieren aprobación tras la validación física.


## Reproducción IPTV con fallback automático

Para los enlaces IPTV HTTP/HTTPS, Multivista intenta primero la URL original desde el navegador. Si HLS.js detecta un error fatal de red/manifiesto/segmento, o el elemento de vídeo falla o no comienza a reproducir dentro del tiempo de espera, cambia automáticamente al proxy HTTPS de Render.

- Se conserva la URL original en la configuración local del panel.
- El proxy reescribe manifiestos HLS y enruta segmentos, claves y playlists anidadas.
- También puede retransmitir fuentes directas compatibles con HTML5/MPEG-TS.
- YouTube y las cámaras Ledrium/WHEP mantienen sus rutas de reproducción actuales.
- Multivista recuerda localmente qué método consiguió reproducir cada URL y acorta el tiempo del siguiente fallback, sin saltarse el intento directo inicial.

### Seguridad del proxy IPTV

El endpoint `/iptv?url=` no es un proxy HTTP abierto. Solo acepta HTTP/HTTPS hacia dominios de una lista permitida, sigue un máximo de cinco redireccionamientos y vuelve a validar cada destino. Rechaza credenciales embebidas, IP privadas y destinos DNS privados. La lista se configura mediante `IPTV_PROXY_ALLOWED_HOSTS` (dominios separados por coma).

La lista inicial contempla proveedores presentes en las playlists del proyecto: `mdstrm.com`, `dps.live`, `dpsgo.com`, `rudo.video`, `making.cl`, `intersurtv.cl`, `tlink.cl`, `senado.cl` y la IP pública usada por Mega 2/Meganoticias.

### Limitaciones

El proxy puede resolver CORS, Mixed Content, redirecciones y diferencias de cabeceras HTTP habituales. No elimina DRM, geobloqueos, autenticación obligatoria, tokens vencidos ni incompatibilidades de códec. No transcodifica vídeo.

## Licencia

Copyright (c) 2026 xDraker.

El código propio de Multivista se distribuye bajo la GNU Affero General Public License, versión 3 exclusivamente (`AGPL-3.0-only`). Consulta el [texto completo](LICENSE). El uso comercial está permitido; las versiones modificadas ofrecidas por red deben proporcionar su código fuente correspondiente a los usuarios conforme a la sección 13.

El [código fuente](https://github.com/xDraker/multivista) está disponible públicamente. Las bibliotecas, servicios y contenidos de terceros conservan sus propias condiciones; consulta [los avisos de terceros](THIRD_PARTY_NOTICES.md). La licencia no otorga derechos sobre señales IPTV, cámaras, marcas ni contenidos audiovisuales ajenos.

## Desarrollo con asistencia de IA

<a href="https://ai-label.org/index_es.html"><img src="assets/ai-label-assisted-es.svg" alt="Con asistencia de IA" width="220"></a>

Multivista se desarrolla bajo dirección humana, con asistencia de herramientas de inteligencia artificial, incluyendo ChatGPT, en tareas de programación, diseño, documentación y resolución de problemas técnicos. Las decisiones y pruebas se realizan bajo supervisión humana. El código puede contener errores o vulnerabilidades y debe validarse antes de utilizarse en entornos críticos.

El uso de IA no implica patrocinio, certificación ni respaldo de sus proveedores. La etiqueta original «Con asistencia de IA» procede de [AI Label](https://ai-label.org/index_es.html) y se distribuye bajo CC0. La licencia AGPL-3.0-only del código propio permanece sin cambios.
