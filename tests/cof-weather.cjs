const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{test}=require('node:test');
const code=fs.readFileSync(path.join(__dirname,'../js/cof-weather.js'),'utf8');
const now=Date.parse('2026-12-13T10:00:00Z');
function storage(){const slots={};return {querySelector:k=>slots[k]??=( {textContent:'',dataset:{},attrib:{},getAttribute(n){return this.attrib[n]},setAttribute(n,v){this.attrib[n]=v;} } )};}
async function run({active=true,skyAge=60,ema=true,backup=true}={}){
 const main=storage(),grid=storage(),calls=[];
 const ctx={Date:class extends Date{constructor(){super(now)}static now(){return now;}},AbortSignal,AbortController,Intl,console:{warn(){}},document:{body:{classList:{contains:k=>active&&k==='cof-pip-active'}},querySelectorAll:()=>[main,grid]},MutationObserver:class{observe(){}},setTimeout(){},clearTimeout(){},setInterval(){},fetch:async url=>{calls.push(url);if(url.includes('onrender'))return {ok:true,json:async()=>({ok:true,observation:ema?{temperature:13.4,humidity:93,epoch:now}:null,sky:{cloudOctas:8,weatherCode:3,epoch:now-skyAge*60000}})};return {ok:backup,json:async()=>({current:{temperature_2m:14,weather_code:0,is_day:1,time:'2026-12-13T07:00'},daily:{time:['2026-12-13'],temperature_2m_min:[11],temperature_2m_max:[19]}})};}};
 vm.runInNewContext(code,ctx);await new Promise(setImmediate);return {main,grid,calls};
}
test('DMC SACLIM prevalece en el panel y tarjeta, con SVG local',async()=>{
 const {main,grid,calls}=await run();
 for(const el of [main,grid]){assert.equal(el.querySelector('.cof-weather-condition').textContent,'Cubierto');assert.equal(el.querySelector('.cof-weather-icon').getAttribute('src'),'assets/weather/overcast.svg?v=1');assert.match(el.querySelector('.cof-weather-status').textContent,/SACLIM.*06:00/);assert.equal(el.querySelector('.cof-weather-now').textContent,'13,4 °C');}
 assert.equal(calls.length,2);assert.ok(calls[0].startsWith('https://multivista-shoa-meteo.onrender.com'));
});
test('al vencer la observación se etiqueta Open-Meteo; sin fuentes no se inventa clima',async()=>{
 const a=await run({skyAge:130,ema:false});assert.match(a.main.querySelector('.cof-weather-status').textContent,/estimación de respaldo/);assert.match(a.main.querySelector('.cof-weather-now').textContent,/14/);
 const b=await run({skyAge:130,ema:false,backup:false});assert.match(b.main.querySelector('.cof-weather-condition').textContent,/no disponible/);assert.equal(b.main.querySelector('.cof-weather-now').textContent,'-- °C');
});
test('COF inactivo no hace solicitudes meteorológicas',async()=>assert.deepEqual((await run({active:false})).calls,[]));
