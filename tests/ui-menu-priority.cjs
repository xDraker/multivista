const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const f=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.m3u':'text/plain'})[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/https:\/\//,r=>r.abort());const url='http://127.0.0.1:'+server.address().port+'/';await page.goto(url);
 const ids=['panelsMenuBtn','playbackMenuBtn','channelDropdownBtn','ledriumBtn','optionsMenuBtn'];
 async function verify(priority){
  await page.waitForFunction(()=>document.getElementById('normalOptionsWrap').parentElement===(innerWidth<=850?document.querySelector('.topbar'):document.querySelector('.toolbar-actions')));
  assert.equal(await page.locator('.toolbar').getAttribute('data-priority'),priority);
  const v=await page.evaluate(ids=>ids.map(id=>{const e=document.getElementById(id),s=getComputedStyle(e),r=e.getBoundingClientRect();return {id,bg:s.backgroundColor,border:s.borderColor,x:r.x,y:r.y,w:r.width,h:r.height,disabled:e.disabled}}),ids);
  assert.ok(v.every(x=>!x.disabled&&x.w>0&&x.h>0));
  const order=await page.locator('.toolbar-actions').evaluate(e=>[...e.children].map(x=>x.matches('button')?x.id:x.querySelector('button')?.id));
  const mobile=await page.evaluate(()=>innerWidth<=850);
  assert.deepEqual(order,mobile?ids.slice(0,4):ids,'four mobile actions, all five on desktop');
  if(mobile){
    assert.ok(v.every(x=>x.h>=44&&x.w>=44));
    assert.ok(v.slice(0,4).every(x=>Math.abs(x.h-v[0].h)<1),'equal-height mobile controls');
    assert.equal(await page.locator('.topbar #optionsMenuBtn').count(),1);
  }

  const base=v.find(x=>x.id==='channelDropdownBtn');
  const chosen=priority==='sources'?'panelsMenuBtn':'playbackMenuBtn';
  assert.notEqual(v.find(x=>x.id===chosen).border,base.border,'one contextual accent');
  for(const item of v.filter(x=>x.id!==chosen))assert.equal(item.border,base.border);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 assert.equal(await page.locator('#emptyState h2').innerText(),'Agrega tu primera transmisión');
 for(const w of [320,390,768,1280]){await page.setViewportSize({width:w,height:844});await verify('sources')}
 await page.setViewportSize({width:390,height:844});await page.locator('#emptyAddBtn').click();await page.locator('#streamName').fill('Prueba');await page.locator('#streamUrl').fill('https://example.invalid/fixture.mp4');await page.locator('#addDialog button[type=submit]').click();await verify('playback');
 for(const w of [320,390,768,1280]){await page.setViewportSize({width:w,height:844});await verify('playback')}
 await page.setViewportSize({width:390,height:844});await page.locator('#themeToggleBtn').click();await verify('playback');
 // Opening and using playback must not change priority or remove a panel.
 await page.locator('#playbackMenuBtn').click();assert.ok(await page.locator('#playbackMenu').isVisible());await page.locator('#stopAllBtn').click();await verify('playback');assert.equal(await page.locator('#dashboard>.panel').count(),1);
 await page.reload();await verify('playback');assert.equal(await page.locator('#dashboard>.panel').count(),1);
 await page.locator('#panelsMenuBtn').click();assert.ok(await page.locator('#panelsMenu').isVisible());await page.locator('#closeAllBtn').click();await verify('sources');assert.ok(await page.locator('#emptyAddBtn').isVisible());
 // Open/close other menus to confirm no action was disconnected.
 for(const [w,h] of [[320,568],[390,844],[1280,800],[390,844]]){
   await page.setViewportSize({width:w,height:h});await verify('sources');
   await page.locator('#optionsMenuBtn').focus();await page.keyboard.press('Enter');assert.ok(await page.locator('#optionsMenu').isVisible());
   const b=await page.locator('#optionsMenu').boundingBox();
   assert.ok(b.x>=-1&&b.x+b.width<=w+1&&b.y+b.height<=h+1,JSON.stringify({w,h,b}));
   await page.keyboard.press('Tab');await page.keyboard.press('Escape');
   assert.ok(await page.locator('#optionsMenu').isHidden());assert.equal(await page.evaluate(()=>document.activeElement.id),'optionsMenuBtn');
 }

 await page.locator('#ledriumBtn').click();assert.ok(await page.locator('#channelBrowser').isVisible());await page.locator('#hideChannelsBtn').click();assert.ok(!await page.locator('#channelBrowser').isVisible());
 await page.locator('#channelDropdownBtn').click();assert.ok(await page.locator('#channelBrowser').isVisible());await page.locator('#hideChannelsBtn').click();
 assert.deepEqual(errors,[]);console.log('Menus: sources/playback accents, four mobile actions and settings in header, five desktop, 4 widths, light/dark, add-stop-reload-remove and channel/option menus verified.');
 }finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
