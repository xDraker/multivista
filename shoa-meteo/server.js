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
 if(response.ok){const j=await response.json();const groups=Array.isArray(j?.datosEstaciones)?j.datosEstaciones:[j?.datosEstaciones];const rows=groups.flatMap(g=>Array.isArray(g?.datos)?g.datos:[]);result.records=rows.length;result.timezone=typeof j.timezone==='string'?j.timezone.slice(0,60):null;const num=v=>typeof v==='string'&&/^[-+]?\d+(?:[.,]\d+)?\s/.test(v)?parseFloat(v.replace(',','.')):null;const latest=rows.filter(v=>Number.isFinite(num(v.temperatura))&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(v.momento)).sort((a,b)=>b.momento.localeCompare(a.momento))[0];if(latest){const zone=result.timezone;const utc=/^(UTC|GMT|Etc\/UTC|\+00:00)$/i.test(zone||'');const epoch=utc?Date.parse(latest.momento.replace(' ','T')+'Z'):null;result.observation={temperature:num(latest.temperatura),humidity:num(latest.humedadRelativa),windKmh:num(latest.fuerzaDelViento)===null?null:num(latest.fuerzaDelViento)*1.852,observedAt:latest.momento,epoch:Number.isFinite(epoch)?epoch:null,timezone:zone};}if(rows.length){result.sample=rows.slice(0,3).map(row=>Object.fromEntries(Object.entries(row||{}).filter(([k,v])=>/^[\wáéíóúñ -]{1,60}$/i.test(k)&&! /token|usuario|correo|email|clave|password/i.test(k)&& (typeof v==='number'||typeof v==='string'&&v.length<=100&&!v.includes('@')&&!v.includes(process.env.DMC_API_KEY.trim())))));}result.ok=rows.length>0;result.reason=result.ok?'data_received':'unverified_payload';if(typeof j?.mensaje==='string'){const m=j.mensaje.toLowerCase();let safe=j.mensaje;for(const secret of [process.env.DMC_EMAIL,process.env.DMC_API_KEY]){if(!secret?.trim())continue;for(const variant of [secret,secret.trim(),encodeURIComponent(secret.trim())]){safe=safe.replace(new RegExp(variant.replace(/[.*+?^${}()|[\]\\]/g,'\\const m=j.mensaje.toLowerCase();'),'gi'),'[redacted]');}}safe=safe.replace(/https?:\/\/\S+/gi,'[url]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email]').replace(/[a-z0-9_-]{20,}/gi,'[redacted]');result.upstreamMessage=safe.slice(0,300);result.messageCategory=/token|credencial|autentic|usuario|correo|acceso|autoriz/.test(m)?'authentication_or_access':/estaci[oó]n|datos|registro/.test(m)?'station_or_data':/par[aá]metro|servicio|solicitud/.test(m)?'request_parameters':'other';result.messageDetail=/expir|caduc|vencid/.test(m)?'expired':/bloque|suspend/.test(m)?'blocked':/no registr|no existe|desconocid/.test(m)?'not_registered':/inv[aá]lid|incorrect|no v[aá]lid/.test(m)?'invalid':/requer|falt|obligator/.test(m)?'required':/permiso|autoriz|acceso/.test(m)?'access_denied':'unspecified';if(!result.ok&&result.messageCategory==='authentication_or_access')result.reason='authentication_or_access';console.info('[DMC] response category:',result.messageCategory,result.messageDetail); }result.shape=Array.isArray(j)?{type:'array',length:j.length}:{type:typeof j,fields:Object.entries(j||{}).filter(([k])=>/^[a-zA-Z_][a-zA-Z0-9_]{0,60}$/.test(k)).slice(0,30).map(([k,v])=>({key:k,type:Array.isArray(v)?'array':typeof v,...(Array.isArray(v)?{length:v.length}:{} )}))};}
 else result.reason='upstream_http_error';
 }
 }catch{result.reason='request_or_json_failed';}
 dmcProbeCache={at:Date.now(),result};return result;
 })().finally(()=>{dmcProbePending=null});return dmcProbePending;
}

http.createServer(async(req,res)=>{res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data))};if(req.method!=='GET')return send(405,{ok:false});const path=new URL(req.url,'http://localhost').pathname;try{if(path==='/healthz')return send(200,{ok:true,service:'shoa-meteo'});if(path==='/api/time')return send(200,{unixMs:await getShoAClock(),source:'SHOA NTP',synchronized:true});if(path==='/api/weather/current'){const d=await dmcProbe();return send(d.ok&&d.observation?200:503,{ok:!!(d.ok&&d.observation),station:330020,observation:d.observation||null});}if(path==='/api/weather/dmc/status')return send(200,await dmcProbe());return send(404,{ok:false});}catch{return send(503,{ok:false});}}).listen(Number(process.env.PORT||10000),'0.0.0.0');