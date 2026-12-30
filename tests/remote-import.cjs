// Exercise the real source controls against locally generated HLS video and delayed M3U responses.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),synthetic=require('./fixtures/synthetic-hls.json');
const nativeVideo=Buffer.from(fs.readFileSync(path.join(__dirname,'fixtures/synthetic-video.webm.b64'),'utf8'),'base64');
const hlsScript=fs.readFileSync(require.resolve('hls.js/dist/hls.min.js'));
const manifestType='application/vnd.apple.mpegurl';
const master='#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-STREAM-INF:BANDWIDTH=30000,RESOLUTION=32x24\nmedia.m3u8\n';
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost').pathname;
 const send=(contentType,data)=>{res.writeHead(200,{'content-type':contentType,'cache-control':'no-store'});res.end(data)};
 if(u==='/hls/master')return send(manifestType,master);
 if(u==='/hls/media.m3u8')return send(manifestType,synthetic.manifest);
 const part=u.match(/^\/hls\/(segment-\d+\.ts)$/)?.[1];
 if(part&&synthetic.segments[part])return send('video/mp2t',Buffer.from(synthetic.segments[part],'base64'));
 if(u==='/native.webm')return send('video/webm',nativeVideo);
 const f=path.resolve(root,u.slice(1)||'index.html');
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return}
 return send(({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream',fs.readFileSync(f));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const origin='http://127.0.0.1:'+server.address().port;
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 // Real pinned Hls.js is delivered locally; everything else external is blocked.
 await p.route('https://**/*',r=>r.request().url().includes('hls.js@1.5.18')?r.fulfill({contentType:'text/javascript',body:hlsScript}):r.abort());
 // Chromium may support HLS natively; explicitly exercise the existing Hls.js path too.
 // This only changes the browser capability answer, not the media player or network.
 await p.addInitScript(()=>{const native=HTMLMediaElement.prototype.canPlayType;HTMLMediaElement.prototype.canPlayType=function(type){return type==='application/vnd.apple.mpegurl'?'':native.call(this,type)}});
 await p.goto(origin+'/');
 const count=async n=>assert.equal(await p.locator('#streamCount').innerText(),n+'/6 paneles');
 const ensureMenu=async()=>{if(await p.locator('#panelsMenu').isHidden())await p.locator('#panelsMenuBtn').click()};
 const importUrl=async url=>{await ensureMenu();p.once('dialog',d=>d.accept(url));await p.locator('#remoteM3uBtn').click()};
 const closeAll=async()=>{await ensureMenu();await p.locator('#closeAllBtn').click()};
 const add=async(name,url)=>{if(await p.locator('#emptyAddBtn').isVisible())await p.locator('#emptyAddBtn').click();else{await ensureMenu();await p.locator('#addBtn').click()}await p.locator('#streamName').fill(name);await p.locator('#streamUrl').fill(url);await p.locator('#addDialog button[type=submit]').click()};
 const mediaMessage=()=>p.getByText(/Se detectó un manifiesto HLS individual/).waitFor();
 const source=async()=>p.locator('.panel-foot').first().innerText();
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('multivista-v1')));
 await importUrl(origin+'/hls/media.m3u8');await mediaMessage();await count(1);assert.match(await source(),/HLS/);
 let config=await saved();assert.equal(config[0].url,origin+'/hls/media.m3u8');assert.equal(config[0].sourceType,'hls');
 await closeAll();await count(0);
 // Multivariant manifest, intentionally without .m3u8 suffix.
 await importUrl(origin+'/hls/master');await mediaMessage();await count(1);assert.match(await source(),/HLS/);
 config=await saved();assert.equal(config[0].url,origin+'/hls/master');assert.equal(config[0].sourceType,'hls');
 await p.reload();await count(1);assert.match(await source(),/HLS/);assert.equal((await saved())[0].sourceType,'hls');
 // No SDK mock: real HLS manifest/segments are decoded on platforms supporting H264 MSE.
 const codec=await p.evaluate(()=>Hls.isSupported()&&MediaSource.isTypeSupported('video/mp4; codecs="avc1.42E01E"'));
 if(codec){
  await p.waitForFunction(()=>document.querySelector('#dashboard video')?.currentTime>.25,{},{timeout:20000});
  assert.ok(await p.evaluate(()=>Array.from(players.values()).some(e=>e.hls&&e.video.videoWidth===32)));
  console.log('HLS master real MSE decoded:',await p.locator('#dashboard video').evaluate(v=>({width:v.videoWidth,time:v.currentTime})));
 }else{
  // Parsing/type/capacity assertions still run on builds without this optional codec.
  console.log('H264 MSE no disponible en este ejecutable; prueba de decodificación omitida (no se considera aprobada).');
 }
 // New URL must not inherit the HLS format hint.
 p.once('dialog',d=>d.accept(origin+'/native.webm'));await p.getByRole('button',{name:'Cambiar fuente'}).click();
 assert.match(await source(),/VIDEO/);assert.equal((await saved())[0].sourceType,undefined);
 await closeAll();
 // Local manifest cannot guarantee access to uploaded or relative segments. Do not add fragments as channels.
 const absoluteManifest=synthetic.manifest.replace(/^segment-/gm,origin+'/hls/segment-');
 await ensureMenu();await p.locator('#m3uFile').setInputFiles({name:'media.m3u8',mimeType:manifestType,buffer:Buffer.from(absoluteManifest)});
 await p.getByText(/Este archivo es un manifiesto HLS individual/).waitFor();await count(0);
 // Ordinary M3U still imports independent channel URLs (even with .m3u8 extension).
 const playlist='#EXTM3U\n#EXTINF:-1,Canal HLS\n'+origin+'/hls/media.m3u8\n#EXTINF:-1,Canal nativo\n'+origin+'/native.webm\n';
 await p.route('**/channels.m3u',r=>r.fulfill({contentType:'text/plain',body:playlist}));
 await importUrl(origin+'/channels.m3u');await p.getByText(/Importación correcta: 2 canales detectados; 2 paneles creados/).waitFor();await count(2);
 assert.deepEqual((await saved()).map(s=>s.url),[origin+'/hls/media.m3u8',origin+'/native.webm']);
 await closeAll();await count(0);
 // While a remote list is pending, another action may fill current free positions.
 for(let i=1;i<=4;i++)await add('Posición '+i,origin+'/native.webm?slot='+i);
 let releasePartial;const partial=new Promise(r=>releasePartial=r);
 await p.route('**/partial.m3u',async r=>{await partial;return r.fulfill({contentType:'text/plain',body:playlist})});
 await importUrl(origin+'/partial.m3u');await p.getByText('Conectando con la lista remota…').waitFor();
 await add('Posición 5',origin+'/native.webm?slot=5');releasePartial();
 await p.getByText(/2 canales detectados; 1 panel creado/).waitFor();await count(6);
 assert.match(await p.locator('#playlistInfo').innerText(),/Queda 1 canal/);
 await closeAll();await count(0);
 let releaseFull;const full=new Promise(r=>releaseFull=r);
 await p.route('**/full.m3u',async r=>{await full;return r.fulfill({contentType:'text/plain',body:playlist})});
 await importUrl(origin+'/full.m3u');await p.getByText('Conectando con la lista remota…').waitFor();
 for(let i=1;i<=6;i++)await add('Ocupado '+i,origin+'/native.webm?full='+i);
 const ids=(await saved()).map(s=>s.id);releaseFull();
 await p.locator('#playlistInfo').filter({hasText:/No se agregó ningún canal/}).waitFor();await count(6);
 assert.deepEqual((await saved()).map(s=>s.id),ids);
 assert.deepEqual(errors,[]);
 await closeAll();await count(0);
 console.log('HLS media/master, URL sin extensión, persistencia/cambio de tipo, archivo HLS, M3U ordinario, importación parcial y simultánea sin exceder seis verificados.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
