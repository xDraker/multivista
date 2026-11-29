const http = require('http');
const crypto = require('crypto');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT || 10000);
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'https://xdraker.github.io';
const CODE_TTL_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;

const tvs = new Map();
const pairCodes = new Map();
const remoteSessions = new Map();
const attempts = new Map();
const tvSockets = new Map();
const remoteSockets = new Map();

const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const safeEqual = (a, b) => {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
};
const sendJson = (res, status, body) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Headers': 'Content-Type, X-Device-Token',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  });
  res.end(JSON.stringify(body));
};
const readBody = req => new Promise((resolve, reject) => {
  let data = '';
  req.on('data', chunk => { data += chunk; if (data.length > 8192) reject(new Error('Body too large')); });
  req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { reject(new Error('Invalid JSON')); } });
  req.on('error', reject);
});
function rateLimited(key) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.started > WINDOW_MS) {
    attempts.set(key, { started: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}
function getTvByToken(token) {
  if (!token) return null;
  const tokenHash = hash(token);
  for (const tv of tvs.values()) if (safeEqual(tv.tokenHash, tokenHash)) return tv;
  return null;
}
function getRemoteByToken(token) {
  if (!token) return null;
  const tokenHash = hash(token);
  for (const session of remoteSessions.values()) if (safeEqual(session.tokenHash, tokenHash)) return session;
  return null;
}
function sendToRemotes(tvId, payload) {
  for (const [socket, session] of remoteSockets) {
    if (session.tvId === tvId && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
  }
}
const server = http.createServer(async (req, res) => {
  const requestOrigin = req.headers.origin;
  const allowedOrigins = new Set([FRONTEND_ORIGIN, 'https://multivista-remote-preview.onrender.com']);
  if (requestOrigin && allowedOrigins.has(requestOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Vary', 'Origin');
  }
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') return sendJson(res, 204, {});
  if (req.method === 'GET' && url.pathname === '/health') return sendJson(res, 200, { ok: true, service: 'multivista-remote-control' });
  if (req.method === 'POST' && url.pathname === '/api/tv/register') {
    const tvId = randomToken(12);
    const token = randomToken(32);
    tvs.set(tvId, { tvId, tokenHash: hash(token), createdAt: Date.now(), state: null });
    return sendJson(res, 201, { ok: true, tvId, deviceToken: token });
  }
  if (req.method === 'POST' && url.pathname === '/api/pair/start') {
    const tv = getTvByToken(req.headers['x-device-token']);
    if (!tv) return sendJson(res, 401, { ok: false, error: 'Dispositivo principal no autorizado' });
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const codeHash = hash(code);
    pairCodes.set(codeHash, { tvId: tv.tvId, expiresAt: Date.now() + CODE_TTL_MS });
    return sendJson(res, 200, { ok: true, code, expiresIn: CODE_TTL_MS / 1000 });
  }
  if (req.method === 'POST' && url.pathname === '/api/pair/claim') {
    const ip = req.socket.remoteAddress || 'unknown';
    if (rateLimited(ip)) return sendJson(res, 429, { ok: false, error: 'Demasiados intentos. Intenta más tarde.' });
    let body;
    try { body = await readBody(req); } catch { return sendJson(res, 400, { ok: false, error: 'Solicitud inválida' }); }
    const code = String(body.code || '').replace(/\D/g, '');
    if (!/^\d{6}$/.test(code)) return sendJson(res, 400, { ok: false, error: 'Ingresa un código de 6 dígitos' });
    const key = hash(code);
    const pairing = pairCodes.get(key);
    if (!pairing || pairing.expiresAt < Date.now()) {
      pairCodes.delete(key);
      return sendJson(res, 401, { ok: false, error: 'Código incorrecto o vencido' });
    }
    pairCodes.delete(key);
    const token = randomToken(32);
    const sessionId = randomToken(12);
    remoteSessions.set(sessionId, { sessionId, tvId: pairing.tvId, tokenHash: hash(token), createdAt: Date.now() });
    return sendJson(res, 200, { ok: true, sessionId, remoteToken: token });
  }
  if (req.method === 'POST' && url.pathname === '/api/session/revoke') {
    const tv = getTvByToken(req.headers['x-device-token']);
    if (!tv) return sendJson(res, 401, { ok: false, error: 'Dispositivo principal no autorizado' });
    for (const [id, session] of remoteSessions) {
      if (session.tvId === tv.tvId) {
        remoteSessions.delete(id);
        for (const [socket, active] of remoteSockets) if (active.sessionId === id) socket.close(4001, 'Session revoked');
      }
    }
    return sendJson(res, 200, { ok: true });
  }
  return sendJson(res, 404, { ok: false, error: 'Ruta no encontrada' });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 16384 });
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/ws') return socket.destroy();
  const token = url.searchParams.get('token');
  const tv = getTvByToken(token);
  const remote = tv ? null : getRemoteByToken(token);
  if (!tv && !remote) return socket.destroy();
  wss.handleUpgrade(req, socket, head, ws => {
    ws.role = tv ? 'tv' : 'remote';
    ws.identity = tv ? tv.tvId : remote.sessionId;
    wss.emit('connection', ws);
  });
});
wss.on('connection', (ws) => {
  if (ws.role === 'tv') {
    tvSockets.set(ws.identity, ws);
    ws.send(JSON.stringify({ type: 'connected', role: 'tv' }));
  } else {
    const session = remoteSessions.get(ws.identity);
    if (!session) return ws.close(4001, 'Session expired');
    remoteSockets.set(ws, session);
    ws.send(JSON.stringify({ type: 'connected', role: 'remote' }));
    const tvSocket = tvSockets.get(session.tvId);
    if (tvSocket?.readyState === WebSocket.OPEN && tvs.get(session.tvId)?.state) {
      ws.send(JSON.stringify({ type: 'state', state: tvs.get(session.tvId).state }));
    }
  }
  ws.on('message', raw => {
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }
    if (ws.role === 'tv' && message.type === 'state') {
      const tv = tvs.get(ws.identity);
      if (tv) { tv.state = message.state || null; sendToRemotes(ws.identity, { type: 'state', state: tv.state }); }
    } else if (ws.role === 'remote' && message.type === 'command') {
      const session = remoteSockets.get(ws);
      const tvSocket = session && tvSockets.get(session.tvId);
      if (tvSocket?.readyState === WebSocket.OPEN) tvSocket.send(JSON.stringify({ type: 'command', command: message.command }));
      else ws.send(JSON.stringify({ type: 'error', error: 'Multivista principal está desconectada' }));
    }
  });
  ws.on('close', () => {
    if (ws.role === 'tv' && tvSockets.get(ws.identity) === ws) tvSockets.delete(ws.identity);
    if (ws.role === 'remote') remoteSockets.delete(ws);
  });
});

setInterval(() => {
  const now = Date.now();
  for (const [key, item] of pairCodes) if (item.expiresAt < now) pairCodes.delete(key);
  for (const [key, item] of attempts) if (now - item.started > WINDOW_MS) attempts.delete(key);
}, 30000).unref();

server.listen(PORT, '0.0.0.0', () => console.log('Multivista remote-control listening on ' + PORT));
