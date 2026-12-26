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
     const stream=document.createElement('canvas').captureStream(1);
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
