const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../js/cof-shoa.js'),'utf8');
test('proveedores propios: fallback, modo referencial, recuperación y un temporizador',async()=>{
 const replies=[{unixMs:1e12,synchronized:false},{unixMs:1797156000000,synchronized:true},null,null,{unixMs:1797156060000,synchronized:true}];
 const time=[],intervals=[],requests=[],window={};
 vm.runInNewContext(src,{window,Date,performance,AbortSignal,setInterval:(fn,ms)=>intervals.push({fn,ms}),fetch:async url=>{requests.push(url);const j=replies.shift();return {ok:!!j,json:async()=>j}}});
 window.startMultivistaClock(x=>time.push(x));window.startMultivistaClock(()=>{throw Error('duplicate')});
 await new Promise(setImmediate);assert.equal(time.at(-1).source,'Respaldo');
 const sync=intervals.find(x=>x.ms===60000);await sync.fn();assert.equal(time.at(-1).source,null);assert.equal(time.at(-1).lastSync,1797156000000);
 await sync.fn();assert.equal(time.at(-1).source,'Principal');assert.equal(time.at(-1).lastSync,1797156060000);
 assert.equal(intervals.length,2);assert.match(requests[1],/^https:\/\/multivista-ledrium-proxy\./);
});
