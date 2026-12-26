// Desde la raíz del repositorio, con Playwright instalado: node tests/tvn-local.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
(async () => {
 const browser = await chromium.launch(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {});
 try {
  for(const mode of ['off','unsupported','cancel','monitor','browser','audio']){
   const page=await browser.newPage();
   page.setDefaultTimeout(4000);
   await page.route('**/*', r=>r.request().url().startsWith('file:')?r.continue():r.abort());
   await page.addInitScript(mode=>{
    window.calls=0;
    Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:mode==='unsupported'?undefined:async()=>{
     window.calls++;
     if(mode==='cancel')throw new DOMException('cancel','NotAllowedError');
     const canvas=document.createElement('canvas');
     canvas.width=960;canvas.height=720;
     const stream=canvas.captureStream(5);
     canvas.getContext('2d').fillRect(0,0,960,720);
     stream.getVideoTracks()[0].getSettings=()=>({displaySurface:mode==='monitor'?'monitor':'browser'});
     if(mode==='audio')stream.addTrack(new AudioContext().createMediaStreamDestination().stream.getAudioTracks()[0]);
     window.testMedia=stream;
     return stream;
    }});
   },mode);
   await page.goto(pathToFileURL('index.html').href+(mode==='off'?'':'?tvn=1'));
   await page.locator('#emptyAddBtn').click();
   const add=page.locator('#addForm');
   assert.equal(await add.locator('a[href="https://www.tvn.cl/en-vivo"]').count(),Number(mode!=='off'));
   const choose=add.getByText('Elegir pestaña');
   if(['off','unsupported'].includes(mode))assert.equal(await choose.count(),0);
   else{
    await choose.click();
    if(['cancel','monitor'].includes(mode)){
     await add.getByRole('status').waitFor();
     assert.equal(await page.locator('.player-wrap').count(),0);
     if(mode==='monitor')assert.equal(await page.evaluate(()=>window.testMedia.getTracks()[0].readyState),'ended');
    }else{
     await page.locator('.player-wrap video').waitFor();
     if(mode==='browser'){
      await page.waitForFunction(()=>document.querySelector('.player-wrap video').videoWidth===960);
      await page.getByTitle('Recortar área de captura').click();
      const box=await page.locator('dialog[open] canvas').boundingBox();
      assert.ok(Math.abs(box.width/box.height-4/3)<0.01);
      await page.mouse.move(box.x+box.width*.1,box.y+box.height*.2);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width*.8,box.y+box.height*.65);
      await page.mouse.up();
      await page.getByText('Aplicar recorte').click();
      for(const [width,height] of [[320,360],[780,240],[420,270]]){
       const valid=await page.evaluate(([w,h])=>{
        render();
        const wrap=document.querySelector('.player-wrap');
        wrap.style.cssText='flex:none!important;width:'+w+'px!important;height:'+h+'px!important';
        const bounds=wrap.getBoundingClientRect();
        const frame=wrap.querySelector('.capture-frame').getBoundingClientRect();
        const video=wrap.querySelector('video').getBoundingClientRect();
        const c=streams[0].crop;
        return Math.abs(video.width/video.height-4/3)<.002&&
         Math.abs(video.x+c.x*video.width-frame.x)<1&&Math.abs(video.y+c.y*video.height-frame.y)<1&&
         Math.abs(c.w*video.width-frame.width)<1&&Math.abs(c.h*video.height-frame.height)<1&&
         Math.abs(frame.x*2+frame.width-bounds.x*2-bounds.width)<1&&
         Math.abs(frame.y*2+frame.height-bounds.y*2-bounds.height)<1;
       },[width,height]);
       assert.ok(valid,'Recorte proporcional '+width+'x'+height);
      }
     }
     await page.evaluate(()=>{render();document.querySelector('#playAllBtn').click()});
     assert.equal(await page.evaluate(()=>window.calls),1);
     assert.match(await page.locator('.panel-state').innerText(),mode==='audio'?/PESTAÑA/:/SIN AUDIO/);
     await page.evaluate(()=>window.testMedia.getVideoTracks()[0].dispatchEvent(new Event('ended')));
     const retry=page.locator('.player-wrap').getByText('Elegir pestaña');
     await retry.click();
     assert.equal(await page.evaluate(()=>window.calls),2);
     await page.reload();
     await retry.waitFor();
     assert.equal(await page.evaluate(()=>window.calls),0);
     await retry.click();
     await page.evaluate(()=>removeStream(streams[0].id));
     assert.ok(await page.evaluate(()=>window.testMedia.getTracks().every(t=>t.readyState==='ended')));
    }
   }
   console.log(mode,'OK');
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
