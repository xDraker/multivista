'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const origins = new Set((process.env.FRONTEND_ORIGINS || 'https://xdraker.github.io,https://multivista-remote-preview.onrender.com').split(',').map(s=>s.trim()));
const devices = new Map(), sessions = new Map(), pins = new Map(), tickets = new Map(), limits = new Map(), hosts = new Map();
const token = () => crypto.randomBytes(32).toString('base64url');
const digest = s => crypto.createHash('sha256').update(s).digest('hex');
const now = Date.now;
const DAY = 86400000;
function limit(key, max, ms) {
  let x = limits.get(key);
  if (!x || x.until <= now()) { if (limits.size >= 10000 && !limits.has(key)) return false; limits.set(key,x={n:0,until:now()+ms}); }
  return ++x.n <= max;
}
function identity(req) {
  const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const key = digest(m[1]), d = devices.get(key), s = sessions.get(key);
  if (d && d.until > now()) return {role:'host',key,deviceId:d.id};
  if (s && s.until > now()) return {role:'remote',key,deviceId:s.deviceId};
  return null;
}
function send(res,status,data) { res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); res.end(JSON.stringify(data)); }
async function body(req) {
  let n=0; const chunks=[];
  for await (const c of req) { n+=c.length; if(n>8192) throw Error('body'); chunks.push(c); }
  const v=JSON.parse(Buffer.concat(chunks).toString() || '{}');
  if (!v || typeof v!=='object' || Array.isArray(v)) throw Error('body');
  return v;
}
const wss = new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false});
function valid(a) { const x=(a.role==='host'?devices:sessions).get(a.key); return !!x && x.until>now(); }
function emit(ws,data) { if(ws?.readyState===WebSocket.OPEN) { if(ws.bufferedAmount>65536) return ws.terminate(); ws.send(JSON.stringify(data)); } }
function broadcast(id,data) { for(const ws of wss.clients) if(ws.auth.role==='remote' && ws.auth.deviceId===id && valid(ws.auth)) emit(ws,data); }
const server=http.createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
  try {
    const origin=req.headers.origin;
    if(origin && !origins.has(origin)) return send(res,403,{error:'origin'});
    if(origin) {res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
    res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    const path=new URL(req.url,'http://localhost').pathname;
    if(req.method==='GET' && path==='/healthz') return send(res,200,{ok:true,version:2,persistence:'memory'});
    if(req.method==='OPTIONS') {res.writeHead(204);return res.end();}
    if(req.method!=='POST') return send(res,404,{error:'route'});
    // Use the socket address conservatively until trusted ingress IP handling is verified.
    const ip=req.socket.remoteAddress || 'unknown';
    if(!limit('http:'+ip,120,60000)) return send(res,429,{error:'rate'});
    if(path==='/api/devices/register'){
      if(devices.size>=1000 || !limit('register:'+ip,10,600000)) return send(res,429,{error:'capacity'});
      const secret=token(), id=crypto.randomUUID();
      devices.set(digest(secret),{id,until:now()+30*DAY});
      return send(res,201,{deviceId:id,token:secret});
    }
    if(path==='/api/pair/claim'){
      if(!limit('claim:'+ip,8,600000)) return send(res,429,{error:'rate'});
      const {code}=await body(req);
      if(typeof code!=='string'||!/^\d{6}$/.test(code)) return send(res,400,{error:'code'});
      const p=pins.get(code);
      if(!p || p.until<=now() || !hosts.has(p.deviceId)) return send(res,401,{error:'invalid_pairing'});
      if(sessions.size>=2000) return send(res,429,{error:'capacity'});
      pins.delete(code);
      const secret=token();sessions.set(digest(secret),{deviceId:p.deviceId,until:now()+7*DAY});
      return send(res,201,{token:secret,deviceId:p.deviceId});
    }
    const a=identity(req);if(!a)return send(res,401,{error:'auth'});
    if(path==='/api/ws/ticket'){
      if(tickets.size>=2000 || !limit('ticket:'+a.key,20,60000))return send(res,429,{error:'rate'});
      const t=token();tickets.set(digest(t),{auth:a,until:now()+30000});
      return send(res,200,{ticket:t,expiresIn:30});
    }
    if(a.role!=='host')return send(res,403,{error:'role'});
    if(path==='/api/pair/start'){
      if(!hosts.has(a.deviceId))return send(res,409,{error:'host_offline'});
      if(!limit('pair:'+a.key,5,600000))return send(res,429,{error:'rate'});
      for(const [k,p] of pins)if(p.deviceId===a.deviceId)pins.delete(k);
      let code;do{code=String(crypto.randomInt(1000000)).padStart(6,'0');}while(pins.has(code));
      pins.set(code,{deviceId:a.deviceId,until:now()+120000});
      return send(res,200,{code,expiresIn:120});
    }
    if(path==='/api/pair/cancel'){for(const [k,p] of pins)if(p.deviceId===a.deviceId)pins.delete(k);return send(res,200,{ok:true});}
    if(path==='/api/sessions/revoke-all'){
      for(const [k,s] of sessions)if(s.deviceId===a.deviceId)sessions.delete(k);
      for(const ws of wss.clients)if(ws.auth.role==='remote'&&ws.auth.deviceId===a.deviceId)ws.terminate();
      return send(res,200,{ok:true});
    }
    return send(res,404,{error:'route'});
  }catch{if(!res.headersSent&&!res.destroyed)send(res,400,{error:'invalid_request'});}
});
server.on('upgrade',(req,socket,head)=>{
  try{
    const u=new URL(req.url,'http://localhost');
    if(u.pathname!=='/ws'||!origins.has(req.headers.origin)||wss.clients.size>=200)return socket.destroy();
    const t=u.searchParams.get('ticket')||'', k=digest(t), item=tickets.get(k);
    if(!item||item.until<=now()||!valid(item.auth))return socket.destroy();
    tickets.delete(k);
    wss.handleUpgrade(req,socket,head,ws=>{ws.auth=item.auth;wss.emit('connection',ws);});
  }catch{socket.destroy();}
});
wss.on('connection',ws=>{
  const a=ws.auth;ws.alive=true;ws.on('pong',()=>{ws.alive=true;});ws.on('error',()=>ws.terminate());
  if(a.role==='host'){const old=hosts.get(a.deviceId);hosts.set(a.deviceId,ws);old?.terminate();broadcast(a.deviceId,{type:'presence',online:true});}
  emit(ws,{type:'connected',role:a.role,online:hosts.has(a.deviceId)});
  if(a.role==='remote')emit(hosts.get(a.deviceId),{type:'state.request'});
  ws.on('message',raw=>{
    if(!valid(a)||!limit('msg:'+a.key,120,60000))return ws.terminate();
    let m;try{m=JSON.parse(raw.toString());}catch{return;}
    if(!m||typeof m!=='object')return;
    // Phase 1 deliberately supports presence and a minimal, non-sensitive snapshot only.
    if(a.role==='host'&&hosts.get(a.deviceId)===ws&&m.type==='state'&&Number.isInteger(m.panelCount)&&m.panelCount>=0&&m.panelCount<=6)
      broadcast(a.deviceId,{type:'state',panelCount:m.panelCount});
    if(a.role==='remote'&&m.type==='state.request')emit(hosts.get(a.deviceId),{type:'state.request'});
  });
  ws.on('close',()=>{if(hosts.get(a.deviceId)===ws){hosts.delete(a.deviceId);broadcast(a.deviceId,{type:'presence',online:false});}});
});
setInterval(()=>{
  for(const map of [devices,sessions,pins,tickets,limits])for(const [k,v] of map)if(v.until<=now())map.delete(k);
  for(const ws of wss.clients){if(!ws.alive||!valid(ws.auth))ws.terminate();else{ws.alive=false;ws.ping();}}
},15000).unref();
server.listen(Number(process.env.PORT||10000),'0.0.0.0');
