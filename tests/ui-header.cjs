const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const f=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:320,height:844},hasTouch:true,isMobile:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/https:\/\//,r=>r.abort());const url='http://127.0.0.1:'+server.address().port+'/';await page.goto(url);
 async function count(n){assert.match(await page.locator('#streamCount').innerText(),new RegExp('^'+n+'/6 paneles$'));assert.equal(await page.locator('#dashboard>.panel').count(),n);assert.ok(await page.locator('#streamCount').isVisible());}
 async function layout(){const dims=await page.evaluate(()=>{const header=document.querySelector('.topbar').getBoundingClientRect(),count=document.querySelector('#streamCount').getBoundingClientRect(),buttons=[...document.querySelectorAll('.top-actions>.button')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.getBoundingClientRect());return {inside:[count,...buttons].every(r=>r.left>=header.left&&r.right<=header.right&&r.bottom<=header.bottom+1),aligned:buttons.every(r=>Math.abs(r.top+r.height/2-count.top-count.height/2)<2),overflow:document.documentElement.scrollWidth-innerWidth,width:innerWidth}});assert.ok(dims.inside&&dims.aligned&&dims.overflow<=1,JSON.stringify(dims));}
 await count(0);assert.equal(await page.locator('.brand-name').innerText(),'Multivista');assert.match(await page.locator('.brand-copy').innerText(),/by xDraker \| Osvaldo C\./);assert.equal(await page.getByRole('heading',{name:'Multivista',exact:true}).count(),1);
 for(const w of [320,390,768,851,1024,1280,1920]){await page.setViewportSize({width:w,height:844});await layout()}
 await page.setViewportSize({width:320,height:844});
 for(let i=1;i<=6;i++){if(i===1)await page.locator('#emptyAddBtn').click();else{await page.locator('#panelsMenuBtn').click();await page.locator('#addBtn').click()}await page.locator('#streamName').fill('Panel '+i);await page.locator('#streamUrl').fill('https://example.invalid/fixture'+i+'.mp4');await page.locator('#addDialog button[type=submit]').click();await count(i);await layout()}
 await page.locator('#panelsMenuBtn').click();await page.locator('#addBtn').click();if(await page.locator('#addDialog').isVisible()){await page.locator('#streamName').fill('Séptimo');await page.locator('#streamUrl').fill('https://example.invalid/septimo.mp4');await page.locator('#addDialog button[type=submit]').click()}await count(6);
 await page.reload();await count(6);await layout();
 await page.locator('#dashboard>.panel').first().locator('button[data-icon="close"]').click();await count(5);
 await page.locator('#panelsMenuBtn').click();await page.locator('#closeAllBtn').click();await count(0);
 await page.locator('#themeToggleBtn').click();await layout();assert.ok(await page.evaluate(()=>document.body.classList.contains('light-mode')));
 await page.setViewportSize({width:1280,height:800});await page.keyboard.press('F11');await page.locator('#f11OptionsBtn').waitFor();assert.equal(await page.locator('#streamCount').isVisible(),false);assert.equal(await page.locator('.brand').isVisible(),false);
 await page.keyboard.press('F11');await count(0);await layout();assert.deepEqual(errors,[]);
 console.log('Header: 7 widths, count 0→6, seventh rejected, reload, remove, clear, light and F11 verified.');
 }finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
