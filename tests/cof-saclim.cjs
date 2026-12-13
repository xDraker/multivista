const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const text=fs.readFileSync(path.join(__dirname,'../shoa-meteo/server.js'),'utf8');
const parse=vm.runInNewContext(text.slice(text.indexOf('const synopticKeys='),text.indexOf('async function dmcSky'))+'\nparseSaclim');
const stamp='2026-12-13 09:00:00',now=Date.parse('2026-12-13T10:00:00Z');
test('Quinta Normal: nubosidad, visibilidad y código canónicos',()=>{
 const d=parse({timezone:'UTC',datosRecientes:{[stamp]:{datos:{7:{N:{valor:8}},32:{VV:{valor:'10000'}},34:{ww:{valor:'03'}}}}}},now);
 assert.equal(d.cloudOctas,8);assert.equal(d.visibilityMetres,10000);assert.equal(d.weatherCode,3);
});
test('datos auxiliares, futuros, faltantes o de zona desconocida no se interpretan como cielo',()=>{
 for(const p of [
 {timezone:'UTC',datosRecientes:{[stamp]:{datos:{32:{VV:{valor:8000}}}}}},
 {timezone:'UTC',datosRecientes:{[stamp]:{datos:{7:{N:{valor:0,SinDato:true}}}}}},
 {timezone:'UTC',datosRecientes:{'2026-12-13 11:00:00':{datos:{7:{N:{valor:8}}}}}},
 {timezone:'local',datosRecientes:{[stamp]:{datos:{7:{N:{valor:8}}}}}}
 ])assert.equal(parse(p,now),null);
});
