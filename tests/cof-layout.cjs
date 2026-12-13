const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
(async()=>{
 const s=http.createServer((q,r)=>{const n=new URL(q.url,'http://localhost').pathname.slice(1)||'index.html';const f=path.join(root,n);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404).end();return}r.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.svg':'image/svg+xml'})[path.extname(n)]||'application/octet-stream');r.end(fs.readFileSync(f));});await new Promise(ok=>s.listen(0,'127.0.0.1',ok));
 let b;try{
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});const p=await b.newPage({viewport:{width:1280,height:720}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{localStorage.setItem('multivista-cof','1');localStorage.setItem('multivista-cof-presentation','integrated')});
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
 console.log('Chromium: ventana normal, evento F11 y 7 resoluciones; clima y controles preservados');
 }finally{await b?.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
