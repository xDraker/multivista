const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.TEST_ROOT||path.resolve(__dirname,'..'));
const server=http.createServer((req,res)=>{const f=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.m3u':'text/plain'})[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(/https:\/\//,r=>r.abort());
 await p.route('**/ledrium-cameras.m3u',r=>r.fulfill({body:'#EXTM3U\n#EXTINF:-1,Prueba A\nhttps://example.invalid/a.mp4\n#EXTINF:-1,Prueba B\nhttps://example.invalid/b.mp4',contentType:'text/plain'}));
 await p.goto('http://127.0.0.1:'+server.address().port+'/');await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const axe=async label=>{const results=await p.evaluate(async()=>{const r=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});console.log(label,JSON.stringify(results));if(!process.env.AUDIT_ONLY)assert.deepEqual(results,[],label);};
 if(process.env.AUDIT_ONLY){await axe('initial dark');await p.locator('#emptyAddBtn').click();await axe('add dialog dark');await p.keyboard.press('Escape');await p.locator('#themeToggleBtn').click();await axe('initial light');await p.locator('#emptyAddBtn').click();await axe('add dialog light');await p.keyboard.press('Escape');await p.locator('#ledriumBtn').click();await p.locator('.channel-item').first().waitFor();console.log('baseline remote interactive buttons:',await p.locator('button.channel-item').count());return;}
 const focus=()=>p.evaluate(()=>document.activeElement.id);
 const press=async(id,key='Enter')=>{await p.locator('#'+id).focus();await p.keyboard.press(key)};
 const waitFocus=async id=>{await p.waitForFunction(id=>document.activeElement.id===id,id);assert.equal(await focus(),id)};
 for(const theme of ['dark','light']){
  await axe('initial '+theme);
  await press('panelsMenuBtn');assert.equal(await p.locator('#panelsMenuBtn').getAttribute('aria-expanded'),'true');
  await p.keyboard.press('Tab');assert.equal(await focus(),'addBtn');
  await p.keyboard.press('Escape');await waitFocus('panelsMenuBtn');assert.ok(await p.locator('#panelsMenu').isHidden());
  await press('panelsMenuBtn');await p.keyboard.press('Tab');await p.keyboard.press('Enter');
  await p.getByRole('dialog',{name:'Agregar transmisión'}).waitFor();await waitFocus('streamName');await axe('add dialog '+theme);
  for(let i=0;i<8;i++){await p.keyboard.press('Tab');assert.ok(await p.evaluate(()=>document.activeElement===document.body||document.activeElement.closest('#addDialog')),'focus stays in native modal');}
  await p.keyboard.press('Escape');await waitFocus('panelsMenuBtn');
  await press('emptyAddBtn');await waitFocus('streamName');await p.keyboard.press('Escape');await waitFocus('emptyAddBtn');
  await press('pipBtn');await p.getByRole('dialog',{name:'Seleccionar fuentes PiP'}).waitFor();await axe('PiP '+theme);
  await p.keyboard.press('Escape');await waitFocus('pipBtn');
  await press('ledriumBtn');const first=p.getByRole('button',{name:/Prueba A/});await first.waitFor();await axe('channels '+theme);
  await first.focus();await p.keyboard.press('Escape');await waitFocus('ledriumBtn');
  if(theme==='dark')await press('themeToggleBtn');
 }
 await press('ledriumBtn');const first=p.getByRole('button',{name:/Prueba A/});await first.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelectorAll('#dashboard>.panel').length===1);assert.equal(await p.locator('#channelBrowser').isVisible(),true);assert.ok(await p.evaluate(()=>document.activeElement.matches('button.channel-available,#hideChannelsBtn')));await axe('active light');
 await p.locator('#dashboard .panel-tools button').last().focus();await p.keyboard.press('Enter');await waitFocus('emptyAddBtn');
 await press('hideChannelsBtn');await waitFocus('ledriumBtn');
 // File import and replacement at capacity use the same named native dialog.
 await p.locator('#panelsMenuBtn').click();
 await p.locator('#m3uFile').setInputFiles({name:'fixture.m3u',mimeType:'text/plain',buffer:Buffer.from('#EXTM3U\n#EXTINF:-1,Local A\nhttps://example.invalid/local.mp4')});
 const local=p.getByRole('button',{name:'Abrir Local A'});await local.waitFor();await local.focus();await p.keyboard.press('Space');await p.waitForFunction(()=>document.querySelectorAll('#dashboard>.panel').length===1);
 await p.evaluate(()=>{for(let i=0;i<5;i++)addStream('Fixture '+i,'https://example.invalid/'+i+'.mp4')});
 assert.equal(await p.locator('#dashboard>.panel').count(),6);
 await press('ledriumBtn');const available=p.getByRole('button',{name:/Prueba B/});await available.focus();await p.keyboard.press('Enter');
 const replacement=p.getByRole('dialog',{name:'Reemplazar un panel'});await replacement.waitFor();await axe('replacement light');await p.keyboard.press('Escape');await available.waitFor();await p.waitForFunction(()=>document.activeElement.matches('button.channel-available'));
 await p.keyboard.press('Enter');await replacement.waitFor();await replacement.locator('.replace-panel-option').first().focus();await p.keyboard.press('Enter');await replacement.waitFor({state:'hidden'});assert.equal(await p.locator('#dashboard>.panel').count(),6);await waitFocus('ledriumBtn');
 // A synthetic capture verifies the real crop dialog and persisted keyboard geometry.
 await p.evaluate(async()=>{const s=streams[0];destroyPlayer(s.id);s.capture=true;s.crop=undefined;render();const canvas=document.createElement('canvas');canvas.width=120;canvas.height=80;canvas.getContext('2d').fillRect(0,0,120,80);const card=dashboard.querySelector('[data-id="'+s.id+'"]');attachCaptureStream(s,card.querySelector('.player-wrap'),card.querySelector('.panel-state'),card,canvas.captureStream(10));await players.get(s.id).video.play();});
 const cropButton=p.getByRole('button',{name:'Recortar área de captura'});await cropButton.focus();await p.keyboard.press('Enter');
 const crop=p.getByRole('dialog',{name:'Seleccionar área de captura'});await crop.waitFor();const region=crop.getByRole('group',{name:'Área seleccionada'});await region.focus();await p.keyboard.press('Shift+ArrowLeft');await p.keyboard.press('ArrowRight');assert.match(await crop.getByRole('status').innerText(),/98 % × 100 % · Posición: 2 %/);await axe('crop light');
 await crop.getByRole('button',{name:'Aplicar recorte'}).focus();await p.keyboard.press('Enter');await crop.waitFor({state:'hidden'});assert.equal(await p.evaluate(()=>streams[0].crop.w),.98);await p.waitForFunction(()=>document.activeElement.getAttribute('aria-label')==='Recortar área de captura');
 await p.keyboard.press('F11');await p.waitForFunction(()=>document.body.classList.contains('browser-fullscreen'));await press('f11OptionsBtn');await p.keyboard.press('Tab');assert.ok(await p.evaluate(()=>document.activeElement.closest('#f11Options')));await p.keyboard.press('Escape');await waitFocus('f11OptionsBtn');
 await press('f11OptionsBtn');await press('f11EditBtn');const handle=p.locator('#shoaClock .f11-resize');await handle.waitFor();await handle.focus();await p.keyboard.press('Shift+ArrowLeft');const layout=await p.evaluate(()=>JSON.parse(localStorage.getItem('multivista-f11-layout-v1')));assert.ok(layout.shoaClock.s<1&&layout.shoaClock.s>=.5);await p.keyboard.press('ArrowDown');assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('multivista-f11-layout-v1')).shoaClock.y>=0));await p.keyboard.press('Escape');assert.ok(!await p.locator('body').evaluate(e=>e.classList.contains('f11-layout-edit')));await waitFocus('f11OptionsBtn');
 assert.deepEqual(errors,[]);console.log('Keyboard, native dialog naming and focus restoration, channel selection, panel removal, F11 and axe verified.');
 }finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
