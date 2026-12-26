const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.m3u':'text/plain'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(/https:\/\//,r=>{
   const url=r.request().url(),headers={'access-control-allow-origin':'*'};
   if(url.endsWith('/api/time'))return r.fulfill({headers,json:{unixMs:Date.now(),synchronized:true}});
   if(url.endsWith('/api/weather/current'))return r.fulfill({headers,json:{ok:true,observation:{temperature:13.4,humidity:93,epoch:Date.now()},sky:{epoch:Date.now(),cloudOctas:8,weatherCode:3}}});
   if(url.includes('date.nager.at'))return r.fulfill({headers,json:[]});
   return r.abort();
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const icon=async(selector,key)=>{
   const el=page.locator(selector).first();assert.equal(await el.getAttribute('data-icon'),key,selector);
   assert.ok(await el.evaluate(e=>getComputedStyle(e,'::before').maskImage.includes('data:image/svg+xml')),selector+' missing local SVG');
  };
  for(const [sel,key] of [['#fullscreenBtn','fullscreen'],['#pipBtn','pip'],['#reloadPageBtn','reload'],['#themeToggleBtn','sun'],['#panelsMenuBtn','grid'],['#playbackMenuBtn','play'],['#channelDropdownBtn','list'],['#ledriumBtn','camera'],['#optionsMenuBtn','settings'],['#captureScreenBtn','screen'],['#emptyAddBtn','add']])await icon(sel,key);
  const names=await page.locator('button[data-icon-only]').evaluateAll(els=>els.every(e=>!!e.getAttribute('aria-label')));
  assert.ok(names,'icon-only controls require accessible names');
  await page.locator('#themeToggleBtn').click();await icon('#themeToggleBtn','moon');
  await page.locator('#themeToggleBtn').click();await icon('#themeToggleBtn','sun');
  for(const [trigger,menu] of [['#panelsMenuBtn','#panelsMenu'],['#playbackMenuBtn','#playbackMenu'],['#optionsMenuBtn','#optionsMenu']]){
   await page.locator(trigger).click();assert.ok(await page.locator(menu).isVisible());assert.equal(await page.locator(trigger).getAttribute('aria-expanded'),'true');
   assert.notEqual(await page.locator(trigger).evaluate(e=>getComputedStyle(e,'::after').transform),'none');
   await page.locator(trigger).click();assert.equal(await page.locator(trigger).getAttribute('aria-expanded'),'false');
  }
  await page.locator('#emptyAddBtn').click();assert.ok(await page.locator('#addDialog').isVisible());await icon('#closeDialog','close');
  await page.locator('#streamName').fill('Prueba sin red');await page.locator('#streamUrl').fill('https://example.invalid/local.mp4');await page.locator('#addDialog button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelectorAll('#dashboard>.panel').length===1);
  const p='#dashboard .panel-tools ';
  await icon(p+'button:nth-child(1)','reload');await icon(p+'button:nth-child(2)','mute');await icon(p+'button:nth-child(3)','contain');
  await page.locator(p+'button:nth-child(2)').click();await icon(p+'button:nth-child(2)','audio');assert.equal(await page.locator(p+'button:nth-child(2)').getAttribute('aria-label'),'Silenciar audio');
  await page.locator(p+'button:nth-child(2)').click();await icon(p+'button:nth-child(2)','mute');
  await page.locator(p+'button:nth-child(3)').click();await icon(p+'button:nth-child(3)','fill');
  await page.locator(p+'button:nth-child(3)').click();await icon(p+'button:nth-child(3)','contain');
  assert.equal(await page.locator('.panel-tools button[data-icon-only][aria-label]').count(),6);
  await page.locator(p+'button[data-icon="close"]').click();assert.equal(await page.locator('#dashboard>.panel').count(),0);assert.ok(await page.locator('#emptyAddBtn').isVisible());
  await page.setViewportSize({width:1280,height:800});await page.keyboard.press('F11');
  await page.locator('#f11OptionsBtn').waitFor({state:'visible'});await icon('#f11OptionsBtn','settings');
  await page.locator('#f11OptionsBtn').click();await icon('#f11ClockBtn','clock');await icon('#f11Options .cof-pip-option','pip');
  await page.locator('#f11OptionsBtn').click();await page.keyboard.press('F11');
  assert.ok(!await page.locator('#f11OptionsBtn').isVisible());
  assert.deepEqual(errors,[]);
  console.log('SVG: 11 principal pictograms; labels, menu states, theme, panel mute/fit/remove and F11 verified.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
