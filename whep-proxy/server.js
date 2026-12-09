'use strict';

const http = require('node:http');
const { URL } = require('node:url');

const UPSTREAM = 'https://ledrium.live';
const PORT = Number(process.env.PORT || 10000);
const CAMERA_IDS = new Set([
  'cam1',
  'cam2',
  'cam3',
  'cam2_botanico',
  'cam1_botanico',
  'cam_ph'
]);
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PATCH', 'DELETE']);

function applyCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type, If-Match, If-None-Match, Authorization, Range');
  res.setHeader('Access-Control-Expose-Headers', 'Location, ETag, Accept-Patch, Link, Content-Length, Content-Range, Accept-Ranges');
  res.setHeader('Access-Control-Max-Age', '600');
  res.setHeader('Vary', 'Origin');
}

function sendText(res, status, message) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(message);
}

async function readBody(req, limit = 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}


const dns = require('node:dns').promises;
const net = require('node:net');
const dgram = require('node:dgram');
// Keep the deployment's custom allowlist, but always permit Google DAI:
 // its manifests are used by the DPS-origin channels in the Multivista list.
const configuredIptvHosts = process.env.IPTV_PROXY_ALLOWED_HOSTS;
const IPTV_ALLOWED_HOSTS = [
  ...(configuredIptvHosts
    ? configuredIptvHosts.split(',')
    : [
        'mdstrm.com','dps.live','dpsgo.com','rudo.video','making.cl',
        'intersurtv.cl','tlink.cl','senado.cl','dai.google.com','15.204.196.147'
      ]),
  'm3u.cl',
  ...(configuredIptvHosts ? ['dai.google.com'] : [])
].map(x => x.trim().toLowerCase()).filter(Boolean);

function isPrivateIp(address) {
  if (net.isIPv4(address)) {
    const p=address.split('.').map(Number);
    return p[0]===0||p[0]===10||p[0]===127||p[0]>=224||
      (p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||
      (p[0]===192&&p[1]===168)||(p[0]===100&&p[1]>=64&&p[1]<=127);
  }
  if (net.isIPv6(address)) {
    const a=address.toLowerCase();
    return a==='::'||a==='::1'||a.startsWith('fc')||a.startsWith('fd')||
      a.startsWith('fe8')||a.startsWith('fe9')||a.startsWith('fea')||a.startsWith('feb')||
      a.startsWith('::ffff:127.')||a.startsWith('::ffff:10.')||a.startsWith('::ffff:192.168.');
  }
  return true;
}
async function validateIptvUrl(raw) {
  let u;
  try { u=new URL(raw); } catch { throw new Error('URL IPTV inválida'); }
  if (!['http:','https:'].includes(u.protocol)) throw new Error('Solo se permiten URLs HTTP/HTTPS');
  if (u.username||u.password) throw new Error('No se permiten credenciales embebidas en la URL');
  const host=u.hostname.toLowerCase().replace(/^\[|\]$/g,'');
  const allowed=IPTV_ALLOWED_HOSTS.some(entry=>host===entry||(!net.isIP(host)&&host.endsWith('.'+entry)));
  if (!allowed) throw new Error('Dominio no autorizado para el proxy IPTV: '+host);
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('IP privada bloqueada');
  } else {
    const records=await dns.lookup(host,{all:true,verbatim:true});
    if (!records.length||records.some(r=>isPrivateIp(r.address))) throw new Error('Destino DNS privado o no válido');
  }
  return u;
}
function proxyUrlFor(rawUrl) {
  return '/iptv?url='+encodeURIComponent(rawUrl);
}
function safeIptvLabel(raw) {
  try {
    const u = new URL(raw);
    return u.hostname + u.pathname.slice(0, 120);
  } catch {
    return 'invalid-url';
  }
}

async function fetchIptvUpstream(initialUrl, req, signal) {
  let target = await validateIptvUrl(initialUrl);
  for (let hop = 0; hop < 6; hop++) {
    const headers = {
      'User-Agent': req.headers['user-agent'] || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'Accept': req.headers.accept || '*/*',
      'Accept-Encoding': 'identity',
      'Origin': target.origin,
      'Referer': target.origin + '/'
    };
    if (req.headers.range) headers.Range = req.headers.range;
    const upstream = await fetch(target, {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers,
      redirect: 'manual',
      signal
    });
    if ([301, 302, 303, 307, 308].includes(upstream.status)) {
      const location = upstream.headers.get('location');
      if (!location) return { upstream, target };
      target = await validateIptvUrl(new URL(location, target).href);
      continue;
    }
    return { upstream, target };
  }
  throw new Error('Demasiadas redirecciones IPTV');
}


const crypto = require('node:crypto');
const TVN_EMBED_URL = 'https://live.tvn.cl/?tvn_subseccion=senal-tvn&autostart=false&volume=100';
const TVN_STREAM_ID = '57a498c4d7b86d600e5461cb';
const TVN_PLAYER_ID = '57f40bb4dc5b9f3075c49cfe';
const TVN_DISTRIBUTOR_ID = '606b65ac3572d907cd53753b';

async function buildTvnPlaylistUrl() {
  const page = await fetch(TVN_EMBED_URL, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'Referer': 'https://www.tvn.cl/'
    },
    signal: AbortSignal.timeout(15000)
  });
  if (!page.ok) throw new Error('TVN embed respondió HTTP ' + page.status);
  const html = await page.text();
  const tokenMatch = html.match(/access_token\s*:\s*['"]([^'"]+)['"]/i);
  if (!tokenMatch) throw new Error('No se encontró un access_token vigente en el reproductor de TVN');

  const makeSessionId = () => crypto.randomBytes(24).toString('base64url');
  const playlist = new URL('https://mdstrm.com/live-stream-playlist/' + TVN_STREAM_ID + '.m3u8');
  const params = {
    _: String(Date.now()),
    dnt: 'true',
    dual_render: '1',
    player: TVN_PLAYER_ID,
    access_token: tokenMatch[1],
    uid: makeSessionId(),
    sid: makeSessionId(),
    pid: makeSessionId(),
    an: 'tvn-play-app-lg-tv',
    at: 'web-app',
    av: 'v1.0.124',
    sc: '0',
    ds: TVN_DISTRIBUTOR_ID,
    ref: 'mdstrm.com',
    res: '1920x1080',
    ext_pb: '0'
  };
  for (const [key, value] of Object.entries(params)) playlist.searchParams.set(key, value);
  return playlist.href;
}


async function handlePlaylistFetch(req, res, rawUrl) {
  if (!rawUrl) return sendText(res, 400, 'Missing url parameter');
  try {
    const target = await validateIptvUrl(rawUrl);
    // This endpoint is only for retrieving the Chilean M3U.CL playlist.
    if (target.hostname !== 'm3u.cl' && !target.hostname.endsWith('.m3u.cl')) {
      return sendText(res, 403, 'Este endpoint solo admite listas alojadas en m3u.cl');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const { upstream } = await fetchIptvUpstream(target.href, req, controller.signal);
      if (!upstream.ok) return sendText(res, upstream.status, 'M3U origin respondió HTTP ' + upstream.status);
      if (!upstream.body) return sendText(res, 502, 'M3U origin no entregó contenido');
      const reader = upstream.body.getReader();
      const chunks = [];
      let total = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > 8 * 1024 * 1024) throw new Error('La lista supera 8 MB');
          chunks.push(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(Buffer.concat(chunks));
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    console.error('[playlist] fetch failure', safeIptvLabel(rawUrl), error?.message || error);
    sendText(res, 502, 'No se pudo descargar la lista M3U: ' + (error?.message || 'error de origen'));
  }
}

async function handleIptvProxy(req, res, rawUrl) {
  if (!rawUrl) return sendText(res, 400, 'Missing url parameter');

  const startedAt = Date.now();
  const controller = new AbortController();
  const timeoutMs = Math.max(30000, Math.min(Number(process.env.IPTV_UPSTREAM_TIMEOUT_MS) || 90000, 180000));
  const timer = setTimeout(() => controller.abort(new Error('Timeout de origen IPTV (' + timeoutMs + ' ms)')), timeoutMs);
  const abortOnDisconnect = () => {
    if (!res.writableEnded && !controller.signal.aborted) {
      controller.abort(new Error('Cliente desconectado'));
    }
  };
  res.once('close', abortOnDisconnect);

  try {
    const { upstream, target } = await fetchIptvUpstream(rawUrl, req, controller.signal);
    console.info('[iptv] upstream', req.method, safeIptvLabel(rawUrl), '->', safeIptvLabel(target.href), 'HTTP', upstream.status);
    res.statusCode = upstream.status;
    for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'last-modified', 'etag', 'cache-control']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    if (req.method === 'HEAD' || !upstream.body) {
      res.end();
      return;
    }

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    const isPlaylist = contentType.includes('mpegurl') ||
      target.pathname.toLowerCase().endsWith('.m3u8') ||
      target.pathname.toLowerCase().endsWith('.m3u');

    if (isPlaylist) {
      const chunks = [];
      let total = 0;
      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > 4 * 1024 * 1024) throw new Error('Playlist IPTV supera 4 MB');
          chunks.push(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }

      const bytes = Buffer.concat(chunks);
      let playlist = bytes.toString('utf8').replace(/^\uFEFF/, '');
      if (playlist.trimStart().startsWith('#EXTM3U')) {
        const rewrite = (uri) => {
          const value = String(uri || '').trim();
          if (!value || /^(data:|skd:|urn:)/i.test(value)) return value;
          return proxyUrlFor(new URL(value, target).href);
        };
        playlist = playlist.split(/\r?\n/).map(line => {
          const trimmed = line.trim();
          if (!trimmed) return line;
          if (trimmed.startsWith('#')) {
            return line.replace(/URI=(["'])(.*?)\1/g, (all, quote, uri) => 'URI=' + quote + rewrite(uri) + quote);
          }
          return rewrite(trimmed);
        }).join('\n');

        const body = Buffer.from(playlist, 'utf8');
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.setHeader('Content-Length', String(body.length));
        res.end(body);
      } else {
        res.end(bytes);
      }
      return;
    }

    // Stream the Fetch Web ReadableStream directly. Avoid wrapping it in
    // Readable.fromWeb()/pipeline(): on client disconnects and abort timeouts
    // that wrapper has produced an unhandled Readable 'error' in production.
    const reader = upstream.body.getReader();
    let streamCompleted = false;
    try {
      while (!streamCompleted) {
        if (controller.signal.aborted || res.destroyed || res.writableEnded) {
          throw controller.signal.reason || new Error('Cliente desconectado');
        }
        const { done, value } = await reader.read();
        if (done) {
          streamCompleted = true;
          break;
        }
        if (!res.write(Buffer.from(value))) {
          await new Promise((resolve, reject) => {
            const cleanup = () => {
              res.removeListener('drain', onDrain);
              res.removeListener('error', onError);
              res.removeListener('close', onClose);
            };
            const onDrain = () => { cleanup(); resolve(); };
            const onError = (err) => { cleanup(); reject(err); };
            const onClose = () => { cleanup(); reject(new Error('Cliente desconectado durante la transmisión')); };
            res.once('drain', onDrain);
            res.once('error', onError);
            res.once('close', onClose);
            if (res.destroyed) onClose();
          });
        }
      }
      if (!res.destroyed && !res.writableEnded) res.end();
    } finally {
      if (!streamCompleted) {
        try { await reader.cancel('Respuesta del cliente cerrada'); } catch {}
      }
      try { reader.releaseLock(); } catch {}
    }
  } catch (error) {
    const message = error?.message || 'upstream failure';
    console.error('[iptv] failure', safeIptvLabel(rawUrl), message, 'after', Date.now() - startedAt, 'ms');
    if (res.headersSent) {
      if (!res.destroyed) res.destroy(error);
    } else if (!res.destroyed) {
      sendText(res, 502, 'IPTV proxy error: ' + message);
    }
  } finally {
    clearTimeout(timer);
    res.removeListener('close', abortOnDisconnect);
  }
}


let shoaClockCache = null;
let shoaClockCacheAt = 0;
function queryShoA_Ntp() {
  return new Promise((resolve,reject) => {
    const socket=dgram.createSocket('udp4');
    const packet=Buffer.alloc(48); packet[0]=0x1B;
    const timeout=setTimeout(()=>{socket.close();reject(new Error('Timeout consultando ntp.shoa.cl'));},2500);
    socket.once('error',error=>{clearTimeout(timeout);try{socket.close();}catch{}reject(error);});
    socket.once('message',message=>{
      clearTimeout(timeout);try{socket.close();}catch{}
      if(message.length<48 || (message[1]&0x7)===0){reject(new Error('Respuesta NTP no válida'));return;}
      const seconds=message.readUInt32BE(40)-2208988800;
      const fraction=message.readUInt32BE(44)/4294967296;
      resolve(Math.round((seconds+fraction)*1000));
    });
    socket.send(packet,123,'ntp.shoa.cl',error=>{
      if(error){clearTimeout(timeout);try{socket.close();}catch{}reject(error);}
    });
  });
}
async function getShoAClock() {
  const now=Date.now();
  if(shoaClockCache && now-shoaClockCacheAt<30000) return shoaClockCache+(now-shoaClockCacheAt);
  const ntpEpoch=await queryShoA_Ntp();
  shoaClockCache=ntpEpoch; shoaClockCacheAt=Date.now();
  return ntpEpoch;
}

let dmcProbeCache=null,dmcProbePending=null;
async function dmcProbe(){
 if(dmcProbeCache&&Date.now()-dmcProbeCache.at<300000)return dmcProbeCache.result;
 if(dmcProbePending)return dmcProbePending;
 dmcProbePending=(async()=>{
 let result={ok:false,station:330020};
 try{
 if(!process.env.DMC_EMAIL||!process.env.DMC_API_KEY)result.reason='missing_credentials';
 else{
 const u=new URL('https://climatologia.meteochile.gob.cl/application/servicios/getDatosRecientesEma/330020');
 u.searchParams.set('usuario',process.env.DMC_EMAIL);u.searchParams.set('token',process.env.DMC_API_KEY);
 const response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
 result.upstreamStatus=response.status;
 if(response.ok){const j=await response.json();result.ok=Array.isArray(j.datosRecientes)&&j.datosRecientes.length>0;result.reason=result.ok?'data_received':'unverified_payload';if(typeof j?.mensaje==='string'){const m=j.mensaje.toLowerCase();result.messageCategory=/token|credencial|autentic|usuario|correo|acceso|autoriz/.test(m)?'authentication_or_access':/estaci[oó]n|datos|registro/.test(m)?'station_or_data':/par[aá]metro|servicio|solicitud/.test(m)?'request_parameters':'other';console.info('[DMC] response category:',result.messageCategory); }result.shape=Array.isArray(j)?{type:'array',length:j.length}:{type:typeof j,fields:Object.entries(j||{}).filter(([k])=>/^[a-zA-Z_][a-zA-Z0-9_]{0,60}$/.test(k)).slice(0,30).map(([k,v])=>({key:k,type:Array.isArray(v)?'array':typeof v,...(Array.isArray(v)?{length:v.length}:{} )}))};}
 else result.reason='upstream_http_error';
 }
 }catch{result.reason='request_or_json_failed';}
 dmcProbeCache={at:Date.now(),result};return result;
 })().finally(()=>{dmcProbePending=null});return dmcProbePending;
}
const server = http.createServer(async (req, res) => {
  applyCors(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  let requestUrl;
  try {
    requestUrl = new URL(req.url, 'http://localhost');
  } catch {
    return sendText(res, 400, 'Invalid URL');
  }

  if(req.method==='GET'&&requestUrl.pathname==='/api/weather/dmc/status'){
    const result=await dmcProbe();res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');return res.end(JSON.stringify(result));
  }
  if (req.method === 'GET' && requestUrl.pathname === '/api/time') {
    try {
      const unixMs=await getShoAClock();
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','no-store');
      res.statusCode=200;
      return res.end(JSON.stringify({unixMs,source:'SHOA NTP',synchronized:true}));
    } catch(error) {
      console.error('[clock] SHOA NTP synchronization failed:',error?.message||error);
      return sendText(res,503,'No se pudo sincronizar con ntp.shoa.cl');
    }
  }

  if (req.method === 'GET' && requestUrl.pathname === '/healthz') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 200;
    return res.end(JSON.stringify({ ok: true, service: 'multivista-ledrium-whep-proxy' }));
  }


  if ((req.method === 'GET' || req.method === 'HEAD') && requestUrl.pathname === '/tvn.m3u8') {
    try {
      const freshPlaylistUrl = await buildTvnPlaylistUrl();
      return handleIptvProxy(req, res, freshPlaylistUrl);
    } catch (error) {
      console.error('[tvn] bootstrap failure', error?.message || error);
      return sendText(res, 502, 'TVN bootstrap error: ' + (error?.message || 'no se pudo iniciar la sesión'));
    }
  }

  if (req.method === 'GET' && requestUrl.pathname === '/playlist') {
    return handlePlaylistFetch(req, res, requestUrl.searchParams.get('url'));
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && requestUrl.pathname === '/iptv') {
    return handleIptvProxy(req, res, requestUrl.searchParams.get('url'));
  }

  let upstreamUrl;
  if (req.method === 'GET' && requestUrl.pathname === '/api/stream/ice') {
    upstreamUrl = new URL('/api/stream/ice', UPSTREAM);
  } else {
    const match = requestUrl.pathname.match(/^\/api\/stream\/whep\/([a-z0-9_]+)$/i);
    if (!match || !CAMERA_IDS.has(match[1])) {
      return sendText(res, 404, 'Unknown camera endpoint');
    }
    if (!ALLOWED_METHODS.has(req.method) || req.method === 'GET') {
      return sendText(res, 405, 'Method not allowed');
    }
    upstreamUrl = new URL('/api/stream/whep/' + match[1] + requestUrl.search, UPSTREAM);
  }

  if (!ALLOWED_METHODS.has(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE, OPTIONS');
    return sendText(res, 405, 'Method not allowed');
  }

  try {
    const headers = {
      Accept: req.headers.accept || '*/*',
      Origin: UPSTREAM,
      Referer: UPSTREAM + '/'
    };
    for (const name of ['content-type', 'if-match', 'if-none-match', 'authorization']) {
      if (req.headers[name]) headers[name] = req.headers[name];
    }

    const options = { method: req.method, headers, redirect: 'manual' };
    if (req.method === 'POST' || req.method === 'PATCH') {
      options.body = await readBody(req);
    }

    const upstream = await fetch(upstreamUrl, options);
    res.statusCode = upstream.status;

    for (const name of ['content-type', 'etag', 'accept-patch', 'link', 'cache-control']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }

    const location = upstream.headers.get('location');
    if (location) {
      const resolved = new URL(location, UPSTREAM);
      res.setHeader('Location', resolved.pathname + resolved.search);
    }

    const payload = Buffer.from(await upstream.arrayBuffer());
    res.end(payload);
  } catch (error) {
    sendText(res, 502, 'Upstream Ledrium error: ' + (error.message || 'request failed'));
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Ledrium WHEP proxy listening on 0.0.0.0:' + PORT);
});
