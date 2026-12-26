const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
(async()=>{
 const s=http.createServer((q,r)=>{const n=new URL(q.url,'http://localhost').pathname.slice(1)||'index.html';const f=path.join(root,n);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404).end();return}r.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.svg':'image/svg+xml'})[path.extname(n)]||'application/octet-stream');r.end(fs.readFileSync(f));});await new Promise(ok=>s.listen(0,'127.0.0.1',ok));
 let b;try{
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});const p=await b.newPage({viewport:{width:1280,height:720}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{localStorage.setItem('multivista-cof','1');if(!localStorage.getItem('multivista-cof-presentation'))localStorage.setItem('multivista-cof-presentation','integrated')});
 await p.route(/https:\/\//,r=>{const u=r.request().url();const headers={'access-control-allow-origin':'*'};if(u.endsWith('/api/time'))return r.fulfill({headers,json:{unixMs:Date.now(),synchronized:true}});if(u.endsWith('/api/weather/current'))return r.fulfill({headers,json:{ok:true,observation:{temperature:13.4,humidity:93,epoch:Date.now()},sky:{epoch:Date.now(),cloudOctas:8,weatherCode:3}}});if(u.includes('date.nager.at'))return r.fulfill({headers,json:[{date:'2026-12-25',localName:'Navidad',global:true,types:['Public']}]});return r.abort()});
 await p.goto('http://127.0.0.1:'+s.address().port+'/');assert.equal(await p.locator('#cofPanel').isVisible(),false);assert.equal(await p.locator('#ledriumBtn').count(),1);
 assert.equal(await p.locator('.cof-scale-option').first().innerText(),'Escala COF: 200 %');
 await p.keyboard.press('F11');await p.locator('#cofPanel').waitFor({state:'visible'});
 const geometry=()=>p.locator('#dashboard').evaluate(d=>[...d.children].filter(e=>e.id!=='cofGridCard').map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
 const before=await geometry();
 await p.locator('#f11OptionsBtn').click();
 await p.locator('#f11Options .cof-scale-option').click();
 await p.waitForFunction(()=>localStorage.getItem('multivista-cof-scale')==='250');
 await p.locator('#f11Options .cof-scale-option').click();
 await p.waitForFunction(()=>localStorage.getItem('multivista-cof-scale')==='300');
 await p.locator('#f11Options .cof-scale-option').click();
 await p.waitForFunction(()=>localStorage.getItem('multivista-cof-scale')==='100');
 await p.locator('#f11Options .cof-scale-option').click();
 await p.waitForFunction(()=>localStorage.getItem('multivista-cof-scale')==='125');
 await p.locator('#f11OptionsBtn').click();
 assert.deepEqual(await geometry(),before);
 for(const [w,h] of [[1280,720],[1366,768],[1600,900],[1920,1080],[2560,1440],[3840,2160],[390,844]]){
  await p.setViewportSize({width:w,height:h});const dims=await p.locator('#cofPanel').evaluate(x=>({right:x.getBoundingClientRect().right,left:x.getBoundingClientRect().left,content:x.scrollWidth,client:x.clientWidth}));
  assert.ok(dims.left>=0&&dims.right<=w+1&&dims.content<=dims.client+1,JSON.stringify({w,h,...dims}));
 }
 assert.match(await p.locator('#cofPanel .cof-weather-condition').innerText(),/Cubierto/);
 assert.ok(await p.locator('#cofPanel .cof-sync').isVisible());assert.deepEqual(errors,[]);
 const inspect=async stamp=>p.evaluate(value=>{
  window.renderCOF(Date.parse(value),true);
  return [...document.querySelectorAll('#cofPanel section')].map(s=>({count:s.querySelector('.cof-count').className,color:getComputedStyle(s.querySelector('.cof-count')).color,next:getComputedStyle(s.querySelector('.cof-next-first')).color,id:s.querySelector('.cof-current').textContent}));
 },'2026-12-14T'+stamp+'Z');
 for(const [stamp,soon,urgent] of [['09:19:59',false,false],['09:20:00',true,false],['09:28:00',true,false],['09:28:01',true,true],['09:28:02',true,true],['09:30:00',false,false]]){
  const [a,b]=await inspect(stamp);assert.equal(a.count.includes('cof-soon'),soon);assert.equal(a.count.includes('cof-imminent'),urgent);assert.ok(!b.count.includes('cof-imminent'));
  if(urgent){assert.equal(a.color,a.next);assert.equal(a.color,stamp.endsWith('01')?'rgb(248, 113, 113)':'rgb(251, 191, 36)');}
 }
 const [u4,u1415]=await inspect('08:59:00');assert.ok(!u4.count.includes('cof-imminent'));assert.ok(u1415.count.includes('cof-imminent'));
 // All seven actual scales in desktop overlay modes, grid fitting, and saved setting.
 await p.setViewportSize({width:1920,height:1080});
 await p.keyboard.press('F11');await p.locator('#emptyAddBtn').click();
 await p.locator('#streamName').fill('Fuente sintética');await p.locator('#streamUrl').fill('https://example.invalid/test.mp4');
 await p.locator('#addDialog button[type=submit]').click();await p.waitForFunction(()=>document.querySelectorAll('#dashboard>.panel').length===1);
 await p.keyboard.press('F11');await p.locator('#cofPanel').waitFor({state:'visible'});
 const limits=[100,125,150,175,200,250,300];
 const setScale=async value=>{
   for(let i=0;i<7;i++){
     const selected=Number(await p.evaluate(()=>localStorage.getItem('multivista-cof-scale')||200));
     if(selected===value)break;
     await p.locator('#f11Options .cof-scale-option').evaluate(el=>el.click());
     await p.waitForFunction(previous=>Number(localStorage.getItem('multivista-cof-scale'))!==previous,selected);
   }
   await p.waitForFunction(value=>[...document.querySelectorAll('.cof-scale-option')].every(b=>b.textContent.startsWith('Escala COF: '+value+' %')),value);
   await p.waitForTimeout(120);
 };
 const measure=async sel=>p.locator(sel).evaluate(el=>({
   actual:Number(el.dataset.cofEffectiveScale),overflow:el.dataset.cofOverflow,
   count:parseFloat(getComputedStyle(el.querySelector('.cof-count')).fontSize),
   width:el.clientWidth,height:el.clientHeight,scrollHeight:el.scrollHeight,
   label:document.querySelector('#f11Options .cof-scale-option').textContent,
   scrollable:el.classList.contains('cof-scroll')
 }));
 const changeMode=async()=>{await p.locator('#f11CofPresentation').evaluate(el=>el.click());await p.waitForTimeout(150);};
 for(const mode of ['integrated','panel','separate']){
   const sel=mode==='panel'?'#cofGridCard':'#cofPanel';
   await p.locator(sel).waitFor({state:'visible'});
   await setScale(100);const base=await measure(sel);assert.equal(base.actual,100);
   const beforeScale=await geometry();assert.equal(beforeScale.length,1);
   let prev=0;
   for(const value of limits){
     await setScale(value);const m=await measure(sel);
     assert.ok(m.actual>0&&m.actual<=value,JSON.stringify({mode,value,m}));
     assert.ok(m.count+0.05>=prev,JSON.stringify({mode,value,m,prev}));prev=m.count;
     assert.ok(Math.abs(m.count/base.count-m.actual/100)<.02,JSON.stringify({mode,value,m,base}));
     if(mode!=='panel')assert.equal(m.actual,value,JSON.stringify({mode,value,m}));
     assert.equal(m.overflow,'false',JSON.stringify({mode,value,m}));
     if(m.actual<value)assert.match(m.label,new RegExp(m.actual+' % real'));
     assert.deepEqual(await geometry(),beforeScale);
   }
   await changeMode();
 }
 // On phones grid slots are too small; retain the chosen mode but use the readable overlay.
 await changeMode(); // integrated -> panel
 await p.setViewportSize({width:390,height:844});await p.locator('#cofPanel').waitFor({state:'visible'});
 assert.equal(await p.locator('#cofGridCard').count(),0);
 assert.equal(await p.evaluate(()=>localStorage.getItem('multivista-cof-presentation')),'panel');
 await setScale(300);const narrow=await measure('#cofPanel');assert.ok(narrow.actual>0&&narrow.actual<=300);
 assert.ok(narrow.overflow==='false'||narrow.scrollable);
 await p.setViewportSize({width:1920,height:1080});await p.locator('#cofGridCard').waitFor({state:'visible'});
 await setScale(150);await p.reload();await p.keyboard.press('F11');
 await p.locator('#cofGridCard').waitFor({state:'visible'});await p.waitForFunction(()=>document.querySelector('#cofGridCard').dataset.cofEffectiveScale==='150');
 assert.equal(await p.evaluate(()=>localStorage.getItem('multivista-cof-scale')),'150');
 assert.deepEqual(errors,[]);
 console.log('Chromium: ventana normal, F11, 7 resoluciones, 21 escalas reales, adaptación móvil y persistencia; clima y controles preservados');
 }finally{await b?.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
