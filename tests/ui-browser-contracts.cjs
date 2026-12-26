const playwright=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.UI_BROWSER||'chromium',root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const f=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.m3u':'text/plain'})[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await playwright[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']}:{});
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,...(engine==='firefox'?{}:{isMobile:true})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:'+server.address().port+'/';
 await p.route(/https:\/\//,r=>r.abort());
 await p.route('**/ledrium-cameras.m3u',r=>r.fulfill({body:'#EXTM3U\n#EXTINF:-1,Canal remoto\nhttps://example.invalid/remote.mp4',contentType:'text/plain'}));
 await p.goto(url);
 const capabilities=await p.evaluate(()=>({fullscreen:!!document.documentElement.requestFullscreen,screenCapture:!!navigator.mediaDevices?.getDisplayMedia,pip:!!document.pictureInPictureEnabled||!!HTMLVideoElement.prototype.webkitSetPresentationMode,canvasCapture:!!HTMLCanvasElement.prototype.captureStream}));console.log(engine,'API availability (not external stream validation)',capabilities);
 const press=async(id,key='Enter')=>{await p.locator('#'+id).focus();await p.keyboard.press(key)};
 const count=async n=>{await p.waitForFunction(n=>document.querySelectorAll('#dashboard>.panel').length===n,n);assert.equal(await p.locator('#streamCount').innerText(),n+'/6 paneles')};
 for(const theme of ['dark','light']){
  await press('panelsMenuBtn');await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'addBtn');await p.keyboard.press('Escape');assert.ok(await p.locator('#panelsMenu').isHidden());assert.equal(await p.evaluate(()=>document.activeElement.id),'panelsMenuBtn');
  await press('emptyAddBtn');await p.getByRole('dialog',{name:'Agregar transmisión'}).waitFor();await p.keyboard.press('Escape');await p.waitForFunction(()=>document.activeElement.id==='emptyAddBtn');
  await press('pipBtn');await p.getByRole('dialog',{name:'Seleccionar fuentes PiP'}).waitFor();await p.keyboard.press('Escape');await p.waitForFunction(()=>document.activeElement.id==='pipBtn');
  await press('emptyAddBtn');await p.locator('#streamName').fill('Prueba');await p.locator('#streamUrl').fill('https://example.invalid/test.mp4');await p.locator('#addDialog button[type=submit]').click();await count(1);
  await p.reload();await count(1);assert.equal(await p.locator('.panel-name').innerText(),'Prueba');
  await p.locator('#dashboard .panel-tools button').nth(1).click();assert.equal(await p.locator('#dashboard .panel-tools button').nth(1).getAttribute('aria-label'),'Silenciar audio');
  await p.locator('#dashboard .panel-tools button').nth(2).click();assert.ok(await p.locator('#dashboard>.panel').evaluate(e=>e.classList.contains('fit-fill')));
  await press('playbackMenuBtn');await p.locator('#stopAllBtn').click();assert.match(await p.locator('.panel-state').innerText(),/DETENIDO/);await count(1);
  await press('ledriumBtn');const remote=p.getByRole('button',{name:/Canal remoto/});await remote.waitFor();await remote.focus();await p.keyboard.press('Enter');await count(2);await press('hideChannelsBtn');
  await press('panelsMenuBtn');await p.locator('#m3uFile').setInputFiles({name:'fixture.m3u',mimeType:'text/plain',buffer:Buffer.from('#EXTM3U\n#EXTINF:-1,Canal local\nhttps://example.invalid/local.mp4')});
  const local=p.getByRole('button',{name:'Abrir Canal local'});await local.waitFor();await local.focus();await p.keyboard.press('Space');await count(3);await press('hideChannelsBtn');
  // Close all must clear stored panel state and leave sources prioritized.
  if(await p.locator('#panelsMenu').isHidden())await press('panelsMenuBtn');
  await p.locator('#closeAllBtn').click();await count(0);assert.equal(await p.locator('.toolbar').getAttribute('data-priority'),'sources');
  await p.reload();await count(0);assert.equal(await p.locator('body').evaluate(e=>e.classList.contains('light-mode')),theme==='light');
  if(theme==='dark')await press('themeToggleBtn');
 }
 assert.deepEqual(errors,[]);console.log(engine+': 2 themes; dialogs, keyboard, add, restore, fit, audio, stop, remote/local channels, close all and persistence verified.');
 }finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
