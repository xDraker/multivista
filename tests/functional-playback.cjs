// Isolated functional checks. No real provider requests or copyrighted streams.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fixture=Buffer.from(fs.readFileSync(path.join(__dirname,'fixtures/synthetic-video.webm.b64'),'utf8'),'base64');
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(name==='/test-media.webm'){res.writeHead(200,{'content-type':'video/webm','content-length':fixture.length});res.end(fixture);return}
 const f=path.resolve(root,name.slice(1)||'index.html');
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return}
 res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.m3u':'text/plain'})[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const origin='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[],requests=[],frames=[];
 page.on('pageerror',e=>errors.push(e.message));
 // SDKs and all network responses are controlled fixtures, not live platform tests.
 await page.route('https://**/*',r=>{
  const u=r.request().url();
  if(u==='https://www.youtube.com/iframe_api')return r.fulfill({contentType:'text/javascript',body:`
   window.YT={Player:function(id,o){const host=document.getElementById(id),f=document.createElement('iframe');f.src='https://fixture.invalid/youtube';host.append(f);
   let muted=true;this.getIframe=()=>f;this.mute=()=>muted=true;this.unMute=()=>muted=false;this.isMuted=()=>muted;this.getPlayerState=()=>1;this.getCurrentTime=()=>performance.now()/1000;this.destroy=()=>f.remove();
   queueMicrotask(()=>{o.events.onReady({target:this});o.events.onStateChange({target:this,data:1})})}};
   window.onYouTubeIframeAPIReady?.();`});
  if(u.includes('player.twitch.tv/js/embed/v1.js'))return r.fulfill({contentType:'text/javascript',body:`
   window.Twitch={Player:function(id){const host=document.getElementById(id),f=document.createElement('iframe');f.src='https://fixture.invalid/twitch';host.append(f);this.setMuted=()=>{};this.destroy=()=>f.remove();this.addEventListener=(name,listener)=>{if(name==='ready'||name==='playing')queueMicrotask(listener)}}};
   Object.assign(Twitch.Player,{READY:'ready',PLAYING:'playing',OFFLINE:'offline',ONLINE:'online'});`});
  if(u.includes('hls.js@'))return r.fulfill({contentType:'text/javascript',body:`
   window.Hls=class{static isSupported(){return true}static Events={MANIFEST_PARSED:'manifest',ERROR:'error'};static ErrorTypes={NETWORK_ERROR:'network',MEDIA_ERROR:'media'};
   loadSource(url){this.url=url}attachMedia(v){this.v=v;v.src=location.origin+'/test-media.webm'}on(name,fn){if(name==='manifest')queueMicrotask(fn)}destroy(){}startLoad(){}recoverMediaError(){}};`});
  if(u.startsWith('https://fixture.invalid/')||u.startsWith('https://player.kick.com/')){frames.push(u);return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture</title><p>Reproductor de prueba</p>'})}
  if(u.startsWith('https://multivista-ledrium-proxy.onrender.com/iptv?')){requests.push(u);return r.fulfill({contentType:'video/webm',body:fixture,headers:{'Access-Control-Allow-Origin':'*'}})}
  return r.abort();
 });
 await page.goto(origin+'/');
 const open=async(id)=>{if(await page.locator('#'+id).isVisible())await page.locator('#'+id).click();else throw Error('Control no disponible: '+id)};
 const add=async(name,url)=>{if(await page.locator('#emptyAddBtn').isVisible())await open('emptyAddBtn');else{await open('panelsMenuBtn');await open('addBtn')}await page.locator('#streamName').fill(name);await page.locator('#streamUrl').fill(url);await page.locator('#addDialog button[type=submit]').click();};
 const panel=name=>page.locator('#dashboard>.panel').filter({has:page.locator('.panel-name',{hasText:name})});
 const state=name=>panel(name).locator('.panel-state').innerText();
 const start=async(name)=>{const p=panel(name);if(await p.getByRole('button',{name:'Reproducir',exact:true}).isVisible())await p.getByRole('button',{name:'Reproducir',exact:true}).click();};
 const assertCount=async(n)=>{assert.equal(await page.locator('#dashboard>.panel[data-id]').count(),n);assert.equal(await page.locator('#streamCount').innerText(),n+'/6 paneles')};
 await add('Vídeo directo',origin+'/test-media.webm');await start('Vídeo directo');
 await panel('Vídeo directo').locator('video').evaluate(v=>v.play());
 await page.waitForFunction(()=>document.querySelector('#dashboard video')?.currentTime>0.2);
 const firstTime=await panel('Vídeo directo').locator('video').evaluate(v=>v.currentTime);
 await page.evaluate(()=>window.auditFirstCard=document.querySelector('#dashboard>.panel'));
 await add('YouTube prueba','https://www.youtube.com/watch?v=AAAAAAAAAAA');await start('YouTube prueba');
 await page.waitForFunction(()=>document.querySelector('iframe[src="https://fixture.invalid/youtube"]'));
 const firstStillSame=await page.evaluate(()=>window.auditFirstCard===document.querySelector('#dashboard>.panel'));
 console.log('Conservar tarjeta tras agregar panel:',firstStillSame,'estado:',await state('Vídeo directo'));
 assert.ok(firstStillSame,'No destruir la tarjeta activa al agregar una distinta');
 assert.match(await state('Vídeo directo'),/EN VIVO/);
 await add('Twitch prueba','https://www.twitch.tv/fixture_channel');
 await add('Kick prueba','https://kick.com/fixture_channel');
 await add('HLS prueba','https://fixture.invalid/test.m3u8');await start('HLS prueba');
 await page.waitForFunction(()=>document.querySelectorAll('#dashboard iframe').length===3);
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('#dashboard video')).filter(v=>v.currentTime>0.2).length===2);
 assert.match(await state('YouTube prueba'),/REPRODUCIENDO/);assert.match(await state('Twitch prueba'),/EN VIVO/);assert.match(await state('Kick prueba'),/KICK/);
 await page.evaluate(()=>window.auditFrames=Array.from(document.querySelectorAll('#dashboard iframe')));
 const loadedFrames=frames.length;
 await open('panelsMenuBtn');await page.locator('#m3uFile').setInputFiles({name:'local.m3u',mimeType:'text/plain',buffer:Buffer.from('#EXTM3U\n#EXTINF:-1,Canal local\n'+origin+'/test-media.webm?channel=local\n#EXTINF:-1,Reemplazo\n'+origin+'/test-media.webm?channel=next')});
 await page.getByRole('button',{name:'Abrir Canal local'}).click();await assertCount(6);
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('#dashboard video')).filter(v=>v.currentTime>0.2).length===3);
 assert.ok(await page.evaluate(()=>window.auditFrames.every((f,i)=>document.querySelectorAll('#dashboard iframe')[i]===f)));
 assert.equal(frames.length,loadedFrames,'No volver a solicitar iframes existentes');
 const six=await page.locator('#dashboard>.panel[data-id]').evaluateAll(cards=>cards.map(c=>{const b=c.getBoundingClientRect();return {width:b.width,height:b.height}}));
 assert.ok(six.every(b=>b.width>0&&b.height>0));
 await page.locator('#hideChannelsBtn').click();
 const currentTime=await panel('Vídeo directo').locator('video').evaluate(v=>v.currentTime);
 assert.ok(currentTime>firstTime,'El vídeo real debe seguir avanzando');
 // Source replacement at maximum capacity: untouched cards stay connected.
 await open('panelsMenuBtn');await page.locator('#m3uFile').setInputFiles({name:'replace.m3u',mimeType:'text/plain',buffer:Buffer.from('#EXTM3U\n#EXTINF:-1,Reemplazo\n'+origin+'/test-media.webm?channel=next')});
 await page.getByRole('button',{name:'Abrir Reemplazo'}).click();
 await page.locator('#replacePanelDialog').getByRole('button',{name:/Panel 6: Canal local/}).click();await assertCount(6);
 assert.ok(await panel('Reemplazo').count());assert.ok(await page.evaluate(()=>window.auditFrames.every(f=>f.isConnected)));
 assert.equal(frames.length,loadedFrames);
 if(await page.locator('#hideChannelsBtn').isVisible())await page.locator('#hideChannelsBtn').click();
 await add('No debe agregarse',origin+'/test-media.webm');await assertCount(6);
 assert.match(await page.locator('#toast').innerText(),/Máximo de 6 paneles/);
 // Keyboard menus, theme and clean view are independent of active sources.
 await page.locator('#themeToggleBtn').click();assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('light-mode')));
 await page.locator('#playbackMenuBtn').focus();await page.keyboard.press('Enter');await page.keyboard.press('Escape');assert.ok(await page.locator('#playbackMenu').isHidden());
 await page.keyboard.press('F11');assert.ok(await page.locator('.toolbar').isHidden());await page.keyboard.press('F11');assert.ok(await page.locator('.toolbar').isVisible());
 // Browser without a native fullscreen API must still allow reopening controls.
 await page.evaluate(()=>Object.defineProperty(document.documentElement,'requestFullscreen',{configurable:true,writable:true,value:undefined}));
 await page.locator('#fullscreenBtn').click();assert.ok(await page.locator('.toolbar').isHidden());
 assert.equal(await page.locator('#fullscreenBtn').getAttribute('aria-label'),'Mostrar controles');
 await page.locator('#fullscreenBtn').click();assert.ok(await page.locator('.toolbar').isVisible());
 await page.evaluate(()=>{document.documentElement.requestFullscreen=()=>Promise.reject(new Error('Native unavailable'));});
 await page.locator('#fullscreenBtn').click();assert.ok(await page.locator('.toolbar').isHidden());
 await page.locator('#fullscreenBtn').click();assert.ok(await page.locator('.toolbar').isVisible());
 await page.evaluate(()=>delete document.documentElement.requestFullscreen);
 await panel('Reemplazo').getByRole('button',{name:'Quitar panel'}).click();await assertCount(5);
 assert.ok(await page.evaluate(()=>window.auditFrames.every(f=>f.isConnected)));
 assert.equal(frames.length,loadedFrames);
 assert.ok(await panel('Vídeo directo').locator('video').evaluate(v=>v.currentTime>0.2&&!v.paused));
 // Isolate one broken source. Its fallback is a synthetic response, not the real proxy.
 await add('Fallo controlado',origin+'/missing.webm');await start('Fallo controlado');
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('#dashboard>.panel')).some(p=>p.querySelector('.panel-name')?.textContent==='Fallo controlado'&&p.querySelector('.panel-state')?.textContent.includes('EN VIVO · PROXY')));
 assert.ok(requests.length>=1);assert.ok(await page.evaluate(()=>window.auditFrames.every(f=>f.isConnected)));
 await open('playbackMenuBtn');await open('stopAllBtn');await assertCount(6);
 assert.equal(await page.locator('#dashboard video,#dashboard iframe').count(),0);
 assert.equal(await page.locator('.panel-state').filter({hasText:'DETENIDO'}).count(),6);
 await open('playbackMenuBtn');await open('playAllBtn');await page.waitForFunction(()=>document.querySelectorAll('#dashboard video').length>=3);
 await open('panelsMenuBtn');await open('closeAllBtn');await assertCount(0);assert.equal(await page.locator('#dashboard video,#dashboard iframe').count(),0);
 // Six simultaneous native videos, using a generated moving test pattern.
 for(let i=1;i<=6;i++){await add('Nativo '+i,origin+'/test-media.webm?native='+i);await start('Nativo '+i)}
 await assertCount(6);
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('#dashboard video')).filter(v=>v.currentTime>.2&&!v.paused).length===6);
 const getTimes=()=>page.locator('#dashboard video').evaluateAll(videos=>videos.map(v=>v.currentTime));
 const before=await getTimes();
 await page.waitForFunction(before=>Array.from(document.querySelectorAll('#dashboard video')).every((v,i)=>v.currentTime>before[i]+.4),before);
 const after=await getTimes();console.log('Avance real simultáneo (segundos):',after.map((t,i)=>(t-before[i]).toFixed(2)).join(', '));
 for(const [width,height] of [[1280,800],[390,844],[320,568]]){
  await page.setViewportSize({width,height});
  const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,cards:Array.from(document.querySelectorAll('#dashboard>.panel[data-id]'),c=>c.getBoundingClientRect().toJSON())}));
  assert.ok(!geometry.overflow,width+' px sin overflow horizontal');
  assert.ok(geometry.cards.every(c=>c.width>0&&c.height>0&&c.left>=-1&&c.right<=width+1));
 }
 await page.setViewportSize({width:1280,height:800});
 await page.evaluate(()=>window.auditClosedVideos=Array.from(document.querySelectorAll('#dashboard video')));
 await open('panelsMenuBtn');await open('closeAllBtn');await assertCount(0);
 assert.ok(await page.evaluate(()=>window.auditClosedVideos.every(v=>v.paused&&!v.hasAttribute('src')&&!v.srcObject)),'Cerrar libera los seis elementos nativos');
 console.log('Vídeos pausados y liberados al cerrar: 6/6');
 // Mock only the capture permission UI; return a real local canvas stream.
 await page.evaluate(()=>{
  window.auditCapture=()=>{const c=document.createElement('canvas');c.width=64;c.height=36;const ctx=c.getContext('2d');ctx.fillRect(0,0,64,36);const stream=c.captureStream(5);window.auditLastTrack=stream.getVideoTracks()[0];return stream};
  navigator.mediaDevices.getDisplayMedia=()=>Promise.resolve(window.auditCapture());
 });
 await open('panelsMenuBtn');await open('captureScreenBtn');await assertCount(1);
 await page.waitForFunction(()=>document.querySelector('#dashboard video')?.srcObject);
 page.once('dialog',d=>d.accept(origin+'/test-media.webm?from=capture'));
 await panel('Captura de pantalla').getByRole('button',{name:'Cambiar fuente'}).click();
 assert.match(await panel('Captura de pantalla').locator('.panel-foot').innerText(),/VIDEO/);
 assert.equal(await page.evaluate(()=>window.auditLastTrack.readyState),'ended');
 assert.ok(await panel('Captura de pantalla').getByRole('button',{name:'Reproducir',exact:true}).isVisible());
 await start('Captura de pantalla');await page.waitForFunction(()=>document.querySelector('#dashboard video')?.currentTime>.2);
 await open('panelsMenuBtn');await open('closeAllBtn');
 // A pending restart of an existing capture must not resurrect a closed panel.
 await open('panelsMenuBtn');await open('captureScreenBtn');await assertCount(1);
 await page.waitForFunction(()=>document.querySelector('#dashboard video')?.srcObject);
 await open('playbackMenuBtn');await open('stopAllBtn');
 await page.evaluate(()=>{navigator.mediaDevices.getDisplayMedia=()=>new Promise(resolve=>window.auditResolveCapture=()=>resolve(window.auditCapture()))});
 await start('Captura de pantalla');
 await panel('Captura de pantalla').getByRole('button',{name:'Quitar panel'}).click();await assertCount(0);
 await page.evaluate(()=>window.auditResolveCapture());
 await page.waitForFunction(()=>window.auditLastTrack?.readyState==='ended');await assertCount(0);
 // Capture selection resolves after all six positions have filled.
 await page.evaluate(()=>{navigator.mediaDevices.getDisplayMedia=()=>new Promise(resolve=>window.auditResolveCapture=()=>resolve(window.auditCapture()))});
 await open('panelsMenuBtn');await open('captureScreenBtn');
 for(let i=1;i<=6;i++)await add('Ocupado '+i,origin+'/test-media.webm?occupied='+i);
 await page.evaluate(()=>window.auditResolveCapture());
 await page.waitForFunction(()=>window.auditLastTrack?.readyState==='ended');await assertCount(6);
 await open('panelsMenuBtn');await open('closeAllBtn');await assertCount(0);
 assert.deepEqual(errors,[]);
 console.log('6 paneles, vídeo sintético real, YouTube/Twitch/Kick/HLS simulados, M3U, sustitución, límite, tema, teclado, F11, recuperación y cierre aprobados');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
