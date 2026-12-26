'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const {EventEmitter, once} = require('node:events');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Execute the actual service entrypoint with a loopback HTTP listener and
// controlled upstream fixtures. No production secrets, DNS, UDP or HTTP.
async function start(t, entry, {env={}, upstream, ntp, lookup}={}) {
  let server;
  const calls=[];
  let ntpQueries=0;
  const modules={
    'node:http': {createServer(handler) {
      server=http.createServer(handler);
      const listen=server.listen.bind(server);
      server.listen=(_port,_host,callback)=>listen(0,'127.0.0.1',callback);
      return server;
    }},
    'node:dns': {promises:{lookup: lookup ?? (async()=>[{address:'203.0.113.5',family:4}])}},
    'node:dgram': {createSocket() {
      const sock=new EventEmitter();
      sock.close=()=>{};
      sock.send=(_packet,_port,_host,cb)=>{
        ntpQueries++;
        queueMicrotask(()=>{
          cb(null);
          if(ntp) sock.emit('message',ntp);
          else sock.emit('error',new Error('fixture unavailable'));
        });
      };
      return sock;
    }},
    'node:url':require('node:url'),
    'node:net':require('node:net'),
    'node:crypto':require('node:crypto')
  };
  vm.runInNewContext(readFileSync(path.join(__dirname,'..',entry),'utf8'),{
    require(name) {
      if(!Object.hasOwn(modules,name)) throw new Error('Unmocked module: '+name);
      return modules[name];
    },
    process:{env:{...env}}, URL, URLSearchParams, Buffer, AbortController, AbortSignal,
    setTimeout, clearTimeout, console:{log(){},info(){},error(){},warn(){}},
    fetch:async(input,options)=>{
      const url=new URL(input);
      calls.push({url,options});
      if(!upstream) throw new Error('Unexpected upstream request');
      return upstream(url,options);
    }
  },{filename:entry,timeout:5000});
  assert.ok(server,'entrypoint must start HTTP listener');
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
  if(!server.listening) await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  return {calls,ntpQueries:()=>ntpQueries,get:(route,options)=>fetch(base+route,{...options,signal:AbortSignal.timeout(5000)})};
}

const shoa='shoa-meteo/server.js';
const youtube='youtube-live-test/server.js';
const proxy='whep-proxy/server.js';
const live='/api/youtube/live?handle=vicunaconalameda';
const json=value=>Response.json(value);

test('SHOA: health, method and unknown route contracts',async t=>{
  const s=await start(t,shoa);
  const r=await s.get('/healthz');
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{ok:true,service:'shoa-meteo'});
  assert.equal(r.headers.get('cache-control'),'no-store');
  assert.equal((await s.get('/healthz',{method:'POST'})).status,405);
  assert.equal((await s.get('/unknown')).status,404);
  assert.equal(s.calls.length,0);
});

test('SHOA: fixture clock reports synchronized time and caches response',async t=>{
  const epoch=Date.UTC(2026,11,26,12);
  const packet=Buffer.alloc(48);
  packet[1]=2;
  packet.writeUInt32BE(epoch/1000+2208988800,40);
  const s=await start(t,shoa,{ntp:packet});
  const r=await s.get('/api/time');
  assert.equal(r.status,200);
  const first=await r.json();
  assert.equal(first.unixMs,epoch);
  assert.equal(first.source,'SHOA NTP');
  assert.equal(first.synchronized,true);
  const later=await (await s.get('/api/time')).json();
  assert.ok(later.unixMs>=epoch && later.unixMs<epoch+5000);
  assert.equal(s.ntpQueries(),1);
});

test('SHOA: unavailable clock cannot report successful synchronization',async t=>{
  const s=await start(t,shoa);
  const r=await s.get('/api/time');
  assert.equal(r.status,503);
  assert.deepEqual(await r.json(),{ok:false});
});

test('DMC: no credentials is a truthful unavailable weather response',async t=>{
  const s=await start(t,shoa);
  const r=await s.get('/api/weather/current');
  assert.equal(r.status,503);
  assert.deepEqual(await r.json(),{ok:false,station:330020,observation:null,sky:null});
  assert.equal(s.calls.length,0);
});

test('DMC: parallel requests share EMA and SACLIM fixtures',async t=>{
  const stamp=new Date().toISOString().slice(0,19).replace('T',' ');
  const s=await start(t,shoa,{env:{DMC_EMAIL:'fixture',DMC_API_KEY:'fixture'},upstream:async u=>{
    if(u.pathname.includes('getDatosRecientesEma'))return json({timezone:'UTC',datosEstaciones:[{datos:[{momento:stamp,temperatura:'21.5 C',humedadRelativa:'40 %',fuerzaDelViento:'3 kt'}]}]});
    if(u.pathname.includes('getRecientesSaclim'))return json({timezone:'UTC',datosRecientes:{[stamp]:{'7':6,'32':10000,'34':0}}});
    throw new Error('Unrecognized fixture route');
  }});
  const responses=await Promise.all(Array.from({length:4},()=>s.get('/api/weather/current')));
  for(const r of responses){
    assert.equal(r.status,200);
    const data=await r.json();
    assert.equal(data.observation.temperature,21.5);
    assert.equal(data.sky.cloudOctas,6);
    assert.equal(data.station,330020);
  }
  assert.equal(s.calls.length,2);
});

test('DMC: failed upstream returns unavailable without serving invented data',async t=>{
  const s=await start(t,shoa,{env:{DMC_EMAIL:'fixture',DMC_API_KEY:'fixture'},upstream:async()=>new Response('',{status:503})});
  const r=await s.get('/api/weather/current');
  assert.equal(r.status,503);
  assert.deepEqual(await r.json(),{ok:false,station:330020,observation:null,sky:null});
});

test('YouTube: health and unsupported camera do not query upstream',async t=>{
  const s=await start(t,youtube);
  assert.deepEqual(await (await s.get('/healthz')).json(),{ok:true});
  assert.equal((await s.get('/api/youtube/live?handle=unknown')).status,400);
  assert.equal(s.calls.length,0);
});

test('YouTube: no credentials reports unverified, not a live stream',async t=>{
  const s=await start(t,youtube);
  const d=await (await s.get(live)).json();
  assert.equal(d.status,'unverified');
  assert.equal(d.videoId,undefined);
  assert.equal(s.calls.length,0);
});

test('YouTube: verified live fixture and simultaneous lookups use a single request chain',async t=>{
  const s=await start(t,youtube,{env:{YOUTUBE_API_KEY:'fixture'},upstream:async u=>{
    const endpoint=u.pathname.split('/').at(-1);
    if(endpoint==='channels')return json({items:[{id:'fixture-channel'}]});
    if(endpoint==='search')return json({items:[{id:{videoId:'fixture-video'}}]});
    if(endpoint==='videos')return json({items:[{snippet:{channelId:'fixture-channel',liveBroadcastContent:'live',title:'Synthetic fixture'},status:{embeddable:true},liveStreamingDetails:{actualStartTime:'2026-12-26T00:00:00Z'}}]});
    throw new Error('Unrecognized fixture route');
  }});
  const rs=await Promise.all(Array.from({length:4},()=>s.get(live)));
  for(const r of rs){
    assert.equal(r.status,200);
    const d=await r.json();
    assert.equal(d.status,'live');
    assert.equal(d.videoId,'fixture-video');
  }
  assert.equal(s.calls.length,3);
  assert.equal((await (await s.get(live)).json()).videoId,'fixture-video');
  assert.equal(s.calls.length,3);
});

test('YouTube: failed upstream does not return a fabricated video',async t=>{
  const s=await start(t,youtube,{env:{YOUTUBE_API_KEY:'fixture'},upstream:async()=>new Response('',{status:503})});
  const d=await (await s.get(live)).json();
  assert.equal(d.status,'unverified');
  assert.equal(d.videoId,undefined);
  assert.equal(s.calls.length,1);
});

test('WHEP: health, preflight, unsupported camera and method',async t=>{
  const s=await start(t,proxy);
  assert.deepEqual(await (await s.get('/healthz')).json(),{ok:true,service:'multivista-ledrium-whep-proxy'});
  const preflight=await s.get('/api/stream/whep/cam1',{method:'OPTIONS'});
  assert.equal(preflight.status,204);
  assert.match(preflight.headers.get('access-control-allow-methods'),/POST/);
  assert.equal((await s.get('/api/stream/whep/unknown')).status,404);
  assert.equal((await s.get('/api/stream/whep/cam1')).status,405);
  assert.equal(s.calls.length,0);
});

test('WHEP: synthetic signaling response preserves status and ETag',async t=>{
  const s=await start(t,proxy,{upstream:async()=>new Response('synthetic answer',{status:201,headers:{'Content-Type':'application/sdp',ETag:'"fixture"'}})});
  const r=await s.get('/api/stream/whep/cam1',{method:'POST',headers:{'Content-Type':'application/sdp'},body:'synthetic offer'});
  assert.equal(r.status,201);
  assert.equal(r.headers.get('etag'),'"fixture"');
  assert.equal(await r.text(),'synthetic answer');
  assert.equal(s.calls.length,1);
  assert.equal(s.calls[0].options.body.toString(),'synthetic offer');
});

test('WHEP: upstream failure returns an error instead of successful signaling',async t=>{
  const s=await start(t,proxy,{upstream:async()=>{throw new Error('fixture unavailable');}});
  const r=await s.get('/api/stream/ice');
  assert.equal(r.status,502);
  assert.equal(s.calls.length,1);
});

test('IPTV: absent or unsupported playlist input is rejected without upstream traffic',async t=>{
  const s=await start(t,proxy);
  assert.equal((await s.get('/iptv')).status,400);
  assert.equal((await s.get('/playlist')).status,400);
  assert.equal((await s.get('/playlist?url='+encodeURIComponent('https://example.invalid/list.m3u'))).status,502);
  assert.equal(s.calls.length,0);
});
