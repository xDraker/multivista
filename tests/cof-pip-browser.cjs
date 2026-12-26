const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
(async()=>{
 const s=http.createServer((q,r)=>{const n=new URL(q.url,'http://localhost').pathname.slice(1)||'index.html';const f=path.join(root,n);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404).end();return}r.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.svg':'image/svg+xml'})[path.extname(n)]||'application/octet-stream');r.end(fs.readFileSync(f));});await new Promise(ok=>s.listen(0,'127.0.0.1',ok));
 let b;try{
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});const p=await b.newPage({viewport:{width:1280,height:720}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{localStorage.setItem('multivista-cof','1');localStorage.setItem('multivista-cof-presentation','integrated')});
 await p.route(/https:\/\//,r=>{const u=r.request().url();const headers={'access-control-allow-origin':'*'};if(u.endsWith('/api/time'))return r.fulfill({headers,json:{unixMs:Date.now(),synchronized:true}});if(u.endsWith('/api/weather/current'))return r.fulfill({headers,json:{ok:true,observation:{temperature:13.4,humidity:93,epoch:Date.now()},sky:{epoch:Date.now(),cloudOctas:8,weatherCode:3}}});if(u.includes('date.nager.at'))return r.fulfill({headers,json:[{date:'2026-12-25',localName:'Navidad',global:true,types:['Public']}]});return r.abort()});
 await p.goto('http://127.0.0.1:'+s.address().port+'/');
 await p.evaluate(async()=>{
  for(let i=1;i<=2;i++){
   const canvas=document.createElement('canvas');canvas.width=96;canvas.height=64;
   const ctx=canvas.getContext('2d');ctx.fillStyle=i===1?'red':'blue';ctx.fillRect(0,0,96,64);
   const stream=canvas.captureStream(10),video=document.createElement('video');
   video.srcObject=stream;video.muted=true;video.playsInline=true;document.body.append(video);
   video.style.cssText='position:absolute;width:1px;height:1px;opacity:.01';
   await video.play();players.set('fixture'+i,{video});
  }
  const hooks=[['native-one',()=>panelPip({id:'fixture1'})],['combined',()=>startCompositePip([{id:'fixture1'},{id:'fixture2'}])],['cof',openCofPip]];
  for(const [key,fn] of hooks){const btn=document.createElement('button');btn.id='test-'+key;btn.textContent=key;btn.style.cssText='position:fixed;left:4px;bottom:'+((hooks.findIndex(x=>x[0]===key)+1)*40)+'px;z-index:999999';btn.onclick=()=>fn();document.body.append(btn);}
 });
 const isPip=()=>p.evaluate(()=>!!document.pictureInPictureElement);
 async function start(){await p.locator('#test-cof').click();await p.waitForFunction(()=>document.body.classList.contains('cof-pip-active')&&!!document.pictureInPictureElement,null,{timeout:6000});}
 async function stop(){
  const track=await p.evaluateHandle(()=>document.pictureInPictureElement.srcObject.getVideoTracks()[0]);
  await p.locator('#test-cof').click();await p.waitForFunction(()=>!document.pictureInPictureElement&&!document.body.classList.contains('cof-pip-active'));
  assert.equal(await track.evaluate(t=>t.readyState),'ended');
 }
 await start();await stop();
 await p.keyboard.press('F11');await start();await stop();await p.keyboard.press('F11');
 await p.locator('#fullscreenBtn').click();await p.waitForFunction(()=>!!document.fullscreenElement);await start();await stop();await p.evaluate(()=>document.fullscreenElement&&document.exitFullscreen());
 await p.locator('#test-native-one').click();await p.waitForFunction(()=>document.pictureInPictureElement===players.get('fixture1').video);assert.ok(await isPip());await p.locator('#test-native-one').click();await p.waitForFunction(()=>!document.pictureInPictureElement);
 await p.locator('#test-combined').click();await p.waitForFunction(()=>pipComposite&&!pipComposite.cof&&!!document.pictureInPictureElement);
 const ctrack=await p.evaluateHandle(()=>document.pictureInPictureElement.srcObject.getVideoTracks()[0]);await start();assert.equal(await ctrack.evaluate(t=>t.readyState),'ended');await stop();
 assert.deepEqual(errors,[]);console.log('PiP real Chromium: COF, F11 app, fullscreen, fuente de vídeo y compositor con dos fuentes sintéticas; liberación verificada');
 }finally{await b?.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
