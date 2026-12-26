'use strict';
const {chromium}=require('playwright');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');
 res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(/https:\/\//,route=>route.abort());
  await page.goto(process.env.CROP_TEST_HTML||'http://127.0.0.1:'+server.address().port+'/');
  // The real capture entrypoint consumes a synthetic display stream; no screen
  // permission or external video/audio provider is needed.
  await page.evaluate(()=>{
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
   const ctx=canvas.getContext('2d');
   function paint(){ctx.fillStyle='#094';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(canvas.width/2,canvas.height/2,40,0,Math.PI*2);ctx.fill()}
   paint();const timer=setInterval(paint,50);
   const audioContext=new AudioContext(),dest=audioContext.createMediaStreamDestination();
   const stream=canvas.captureStream(20);stream.addTrack(dest.stream.getAudioTracks()[0]);
   window.cropFixture={canvas,stream,timer,audioContext,paint};
   Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async options=>{
    if(!options.video||!options.audio)throw new Error('Capture must request video and audio');
    return stream;
   }});
  });
  await page.evaluate(()=>addCapturePanel());
  await page.waitForFunction(()=>streams.length===1&&players.get(streams[0].id)?.video.videoWidth===640);
  await page.evaluate(()=>{window.originalVideo=players.get(streams[0].id).video;window.originalAudio=cropFixture.stream.getAudioTracks()[0]});
  const setCrop=async c=>page.evaluate(c=>{const s=streams[0];s.crop=c;applyCaptureCrop(s,players.get(s.id).video);save()},c);
  let geometries=0;
  async function geometry(label){
   // Wait for responsive layout and intrinsic video resize to settle.
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const g=await page.evaluate(()=>{
    const s=streams[0],v=players.get(s.id).video,frame=v.parentElement,surface=frame.parentElement;
    const b=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
    return {capture:frame.classList.contains('capture-frame'),crop:s.crop,width:v.videoWidth,height:v.videoHeight,v:b(v),f:b(frame),p:b(surface),wrap:b(surface.parentElement),fit:getComputedStyle(v).objectFit,sameVideo:v===originalVideo,sameAudio:v.srcObject.getAudioTracks()[0]===originalAudio,audioState:originalAudio.readyState};
   });
   const near=(a,b,msg,tolerance=1.5)=>assert.ok(Math.abs(a-b)<tolerance,label+' '+msg+': '+a+' != '+b);
   assert.ok(g.capture,label+' missing crop frame');
   const c=g.crop,k=Math.min(g.p.w/(g.width*c.w),g.p.h/(g.height*c.h));
   assert.ok(k>0,label+' zero area');
   near(g.f.w,g.width*c.w*k,'frame width');
   near(g.f.h,g.height*c.h*k,'frame height');
   near(g.f.x-g.p.x,(g.p.w-g.f.w)/2,'center x');
   near(g.f.y-g.p.y,(g.p.h-g.f.h)/2,'center y');
   near(g.p.w,g.wrap.w,'panel width');near(g.p.h,g.wrap.h,'panel height');
   near(g.v.w,g.width*k,'video width',3);near(g.v.h,g.height*k,'video height',3);
   near(g.f.x-g.v.x,c.x*g.width*k,'offset x',3);near(g.f.y-g.v.y,c.y*g.height*k,'offset y',3);
   assert.equal(g.fit,'contain',label+' aspect fit');
   assert.ok(g.sameVideo&&g.sameAudio&&g.audioState==='live',label+' stream replaced');
   geometries++;
  }
  const crops=[{x:.1,y:.1,w:.8,h:.8},{x:.15,y:.1,w:.25,h:.8},{x:.1,y:.3,w:.8,h:.25},{x:.2,y:.2,w:.3,h:.5}];
  for(const [width,height] of [[640,360],[360,640]]){
   await page.evaluate(([w,h])=>{cropFixture.canvas.width=w;cropFixture.canvas.height=h;cropFixture.paint()},[width,height]);
   await page.waitForFunction(([w,h])=>originalVideo.videoWidth===w&&originalVideo.videoHeight===h,[width,height]);
   if(height===640)await geometry('source resolution changed with active crop');
   const cropButton=page.getByRole('button',{name:'Recortar área de captura'});
   await cropButton.click();
   const dialog=page.getByRole('dialog',{name:'Seleccionar área de captura'});
   await dialog.waitFor();
   const editor=await dialog.locator('canvas').evaluate(c=>({ratio:c.clientWidth/c.clientHeight,source:c.width/c.height}));
   assert.ok(Math.abs(editor.ratio-editor.source)<.03,'editor distorted');
   await dialog.getByRole('button',{name:'Cancelar'}).click();
   // Add placeholders without replacing the original captured stream.
   for(let n=1;n<=6;n++){
    await page.evaluate(n=>{while(streams.length<n)addStream('Fixture '+streams.length,'https://example.invalid/video.mp4')},n);
    for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
     await page.setViewportSize(viewport);
     for(const crop of crops){
      await setCrop(crop);await geometry(width+'x'+height+' '+n+' panels '+viewport.width+' '+JSON.stringify(crop));
     }
    }
   }
   await page.setViewportSize({width:1280,height:800});
   // Check the existing grid at a 3×3 cell geometry without changing the
   // production limit of six streams or adding a new layout.
   await page.evaluate(()=>{dashboard.style.setProperty('grid-template-columns','repeat(3,minmax(0,1fr))','important');dashboard.style.setProperty('grid-template-rows','repeat(3,minmax(0,1fr))','important')});
   await geometry('3×3 cell fixture');
   await page.evaluate(()=>render());
   await page.keyboard.press('F11');await page.waitForFunction(()=>document.body.classList.contains('browser-fullscreen'));
   await geometry('F11 app on');
   await page.keyboard.press('F11');await page.waitForFunction(()=>!document.body.classList.contains('browser-fullscreen'));
   await geometry('F11 app off');
   await page.getByRole('button',{name:'Maximizar panel'}).first().click();await geometry('maximized');await page.getByRole('button',{name:'Maximizar panel'}).first().click();await geometry('restored');
   await page.evaluate(()=>{while(streams.length>1)removeStream(streams.at(-1).id)});
  }
  await page.evaluate(()=>document.querySelector('#fitModeBtn').click());
  await geometry('global fill cannot distort an active crop');
  await page.evaluate(()=>document.querySelector('#fitModeBtn').click());
  const mute=page.getByRole('button',{name:'Silenciar audio'}).first();await mute.click();
  assert.equal(await page.evaluate(()=>originalVideo.muted),true);await page.getByRole('button',{name:'Activar audio'}).first().click();
  assert.equal(await page.evaluate(()=>originalVideo.muted),false);await geometry('audio toggle');
  const cropButton=page.getByRole('button',{name:'Recortar área de captura'});await cropButton.click();
  await page.getByRole('button',{name:'Restablecer'}).click();
  const clear=await page.evaluate(()=>({crop:streams[0].crop,inline:originalVideo.style.objectFit,video:originalVideo.getBoundingClientRect().width,wrap:originalVideo.closest('.player-wrap').getBoundingClientRect().width}));
  assert.equal(clear.crop,undefined);assert.equal(clear.inline,'');assert.ok(Math.abs(clear.video-clear.wrap)<1);
  await setCrop(crops[1]);await geometry('saved normalized region');
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem(STORE))[0].crop);
  assert.deepEqual(stored,crops[1]);
  await page.evaluate(()=>{clearInterval(cropFixture.timer);removeStream(streams[0].id);cropFixture.audioContext.close()});
  assert.equal(await page.evaluate(()=>originalAudio.readyState),'ended');
  assert.deepEqual(errors,[]);
  console.log(geometries+' crop geometries verified: horizontal/vertical, four selections, 1–6 panels, 3×3 cell fixture, F11, maximize, restore, resized source and audio track continuity.');
 }finally{await browser?.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
