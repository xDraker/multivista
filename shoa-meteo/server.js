'use strict';
const http=require('node:http'),dgram=require('node:dgram');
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
 u.searchParams.set('usuario',process.env.DMC_EMAIL.trim());u.searchParams.set('token',process.env.DMC_API_KEY.trim());
 const response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
 result.upstreamStatus=response.status;
 if(response.ok){const j=await response.json();const groups=Array.isArray(j?.datosEstaciones)?j.datosEstaciones:[j?.datosEstaciones];const rows=groups.flatMap(g=>Array.isArray(g?.datos)?g.datos:[]);result.records=rows.length;result.timezone=typeof j.timezone==='string'?j.timezone.slice(0,60):null;const num=v=>typeof v==='string'&&/^[-+]?\d+(?:[.,]\d+)?\s/.test(v)?parseFloat(v.replace(',','.')):null;const latest=rows.filter(v=>Number.isFinite(num(v.temperatura))&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(v.momento)).sort((a,b)=>b.momento.localeCompare(a.momento))[0];if(latest){const zone=result.timezone;const utc=/^(UTC|GMT|Etc\/UTC|\+00:00)$/i.test(zone||'');const epoch=utc?Date.parse(latest.momento.replace(' ','T')+'Z'):null;result.observation={temperature:num(latest.temperatura),humidity:num(latest.humedadRelativa),windKmh:num(latest.fuerzaDelViento)===null?null:num(latest.fuerzaDelViento)*1.852,observedAt:latest.momento,epoch:Number.isFinite(epoch)?epoch:null,timezone:zone};}result.ok=rows.length>0;result.reason=result.ok?'data_received':'unverified_payload';}

 else result.reason='upstream_http_error';
 }
 }catch{result.reason='request_or_json_failed';}
 dmcProbeCache={at:Date.now(),result};return result;
 })().finally(()=>{dmcProbePending=null});return dmcProbePending;
}

// DMC SACLIM, Quinta Normal (330020). Keep hourly/synoptic observations
// separate from the much more frequent automatic-station EMA record.
let skyCache=null,skyPending=null;
const synopticKeys={cloudOctas:['7','N'],visibilityMetres:['32','VV'],weatherCode:['34','ww']};
function scalar(value){
 if(typeof value==='number')return Number.isFinite(value)?value:null;
 if(typeof value!=='string')return null;
 const m=/^\s*(\d{1,6})(?:\s*(?:octas?|m))?\s*$/i.exec(value);
 return m?Number(m[1]):null;
}
function componentValue(record, aliases, depth=0, keyed=false){
 if(depth>7||record==null)return null;
 if(typeof record!=='object')return scalar(record);
 if([true,1,'1','S','SI','YES','TRUE'].includes(typeof (record.SinDato??record.sinDato)==='string'?(record.SinDato??record.sinDato).toUpperCase():record.SinDato??record.sinDato))return null;
 if(Object.hasOwn(record,'valor')||Object.hasOwn(record,'Valor')){
  const name=String(record.ComponenteNombre??record.componenteNombre??'').toLowerCase();
  if(name && !keyed && !aliases.some(s=>s.toLowerCase()===name) && !({7:/octas|cielo cubierto|nubosidad/,32:/visibilidad/,34:/tiempo presente|fenómeno|fenomeno/}[aliases[0]]).test(name))return null;
  return scalar(record.valor??record.Valor);
 }
 for(const k of Object.keys(record)){
  if(aliases.some(s=>s.toLowerCase()===k.toLowerCase())){
   const v=componentValue(record[k],aliases,depth+1,true);if(v!==null)return v;
  }
 }
 for(const v of Object.values(record)){
  if(v&&typeof v==='object'){const x=componentValue(v,aliases,depth+1,keyed);if(x!==null)return x;}
 }
 return null;
}
function parseSaclim(payload,now=Date.now()){
 if(!/^(UTC|GMT|Etc\/UTC|\+00:00)$/i.test(payload?.timezone??''))return null;
 const candidates=new Map();
 const walk=(node,depth=0)=>{
  if(!node||typeof node!=='object'||depth>8)return;
  for(const [key,row] of Object.entries(node)){
   if(!/^20\d\d-\d\d-\d\d \d\d:\d\d:\d\d$/.test(key)){walk(row,depth+1);continue;}
   const iso=key.replace(' ','T')+'Z',epoch=Date.parse(iso);
   if(!Number.isFinite(epoch)||new Date(epoch).toISOString().slice(0,19)+'Z'!==iso||epoch>now+120000||epoch<now-43200000||!row||typeof row!=='object')continue;
   const payload=row.datos??row;
   const rec=candidates.get(epoch)??{epoch,observedAt:key,cloudOctas:null,visibilityMetres:null,weatherCode:null};
   for(const [field,aliases] of Object.entries(synopticKeys)){
    let element;
    if(Array.isArray(payload))element=payload.find(x=>x&&String(x['Id Elemento']??x.elementoId??x.IdElemento)===aliases[0]);
    else if(payload&&typeof payload==='object')element=payload[aliases[0]]??payload[aliases[1]];
    const value=componentValue(element,aliases);
    const max=field==='cloudOctas'?9:field==='weatherCode'?99:100000;
    if(value!==null&&value>=0&&value<=max)rec[field]=value;
   }
   candidates.set(epoch,rec);
  }
 };
 walk(payload.datosRecientes);walk(payload.datos);
 // A visibility-only report cannot establish cloud cover or a weather phenomenon.
 return [...candidates.values()].sort((a,b)=>b.epoch-a.epoch).find(r=>r.cloudOctas!==null||r.weatherCode!==null)??null;
}
async function dmcSky(){
 const now=Date.now();
 if(skyCache&&now-skyCache.at<(skyCache.sky?300000:60000))return skyCache.sky;
 if(skyPending)return skyPending;
 skyPending=(async()=>{
  let sky=null;
  try{
    if(!process.env.DMC_EMAIL||!process.env.DMC_API_KEY)return null;
    const url=new URL('https://climatologia.meteochile.gob.cl/application/servicios/getRecientesSaclim/330020');
    url.searchParams.set('usuario',process.env.DMC_EMAIL.trim());
    url.searchParams.set('token',process.env.DMC_API_KEY.trim());
    const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
    if(r.ok)sky=parseSaclim(await r.json());
  }catch{}finally{skyCache={at:Date.now(),sky};}
  return sky;
 })().finally(()=>{skyPending=null});
 return skyPending;
}

http.createServer(async(req,res)=>{res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data))};if(req.method!=='GET')return send(405,{ok:false});const path=new URL(req.url,'http://localhost').pathname;try{if(path==='/healthz')return send(200,{ok:true,service:'shoa-meteo'});if(path==='/api/time')return send(200,{unixMs:await getShoAClock(),source:'SHOA NTP',synchronized:true});if(path==='/api/weather/current'){const [d,sky]=await Promise.all([dmcProbe(),dmcSky()]);const observation=d.ok?d.observation||null:null;const ok=!!(observation||sky);return send(ok?200:503,{ok,station:330020,observation,sky});}return send(404,{ok:false});}catch{return send(503,{ok:false});}}).listen(Number(process.env.PORT||10000),'0.0.0.0');
