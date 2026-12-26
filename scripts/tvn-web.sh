#!/usr/bin/env bash
# Solo diagnóstico. Un trabajo independiente, sin servicio web ni programación.
set -euo pipefail
project=proxy-multivista
region=southamerica-west1
job="tvn-web-$(date -u +%y%m%d%H%M%S)"
image=docker.io/apify/actor-node-playwright-chrome@sha256:76740e5101b2998f2a4fc69d4d6170f0cee740e16d8d4458105a295afadfdc36
code=$(cat <<'JS'
const {chromium}=require('playwright');
const chrome=require('node:fs').existsSync('/opt/google/chrome/chrome');
(async()=>{
 const browser=await chromium.launch({channel:chrome?'chrome':undefined,headless:true,args:['--disable-dev-shm-usage']});
 const result={pagina:null,reproductor:[],listas:[],video:false,avance:false,cuadros:false,audioHabilitado:false,errores:[],geo:false,segmentos:[],fallosRed:[],play:[],clic:false,estados:[],reproduccion:false};
 const out=(key,value)=>{if(!result[key].includes(value)&&result[key].length<10)result[key].push(value)};
 try{
  const page=await browser.newPage({locale:'es-CL'});
  const segmento=/\.(ts|m4s|m4v|mp4|aac)$/i;
  page.on('requestfailed',r=>{
   if(segmento.test(new URL(r.url()).pathname)||r.resourceType()==='media')
    out('fallosRed',r.failure()?.errorText?.match(/net::ERR_[A-Z_]+/)?.[0]||'red');
  });
  page.on('response',r=>{
   if(segmento.test(new URL(r.url()).pathname))out('segmentos',r.status());
   const u=new URL(r.url());
   if(u.hostname==='live.tvn.cl'&&r.request().resourceType()==='document')out('reproductor',r.status());
   if(/\.m3u8$/i.test(u.pathname))out('listas',r.status());
  });
  const main=await page.goto('https://www.tvn.cl/en-vivo',{waitUntil:'domcontentloaded',timeout:30000});
  result.pagina=main.status();
  const clicked=new Set();
  for(let i=0;i<32&&main.ok();i++){
   await page.waitForTimeout(1000);
   for(const f of page.frames().slice(0,15)){
    if(!/^https:\/\/(?:[\w-]+\.)*(?:tvn\.cl|mdstrm\.com)(?:\/|$)/i.test(f.url()))continue;
    try{
     const m=await f.evaluate(step=>{
      const geo=/no est[aá] disponible en tu zona geogr[aá]fica/i.test(document.body?.innerText||'');
      const videos=Array.from(document.querySelectorAll('video')).map(v=>{
       if(v.paused&&!v.ended&&!v.error&&(v.currentSrc||v.src||v.srcObject)&&!v.__testPlay){
        const attempt=()=>{
         const label='original';
         v.__testPlay=label+' pendiente';
         v.play().then(()=>{v.__testPlay=label+' OK'},e=>{v.__testPlay=label+' '+e.name});
        };
        if(step>=6)attempt();
       }
       if(step>=10&&v.paused&&v.__testPlay==='original NotAllowedError'){
        v.muted=true;
        v.__testPlay='silenciado pendiente';
        v.play().then(()=>{v.__testPlay='silenciado OK'},e=>{v.__testPlay='silenciado '+e.name});
       }
       const n=v.getVideoPlaybackQuality?.().totalVideoFrames||0;
       const last=v.__tvnDiagnostic;
       v.__tvnDiagnostic={time:v.currentTime,n};
       const playing=!v.paused&&v.readyState>=2;
       return {playing,play:v.__testPlay,state:[v.paused?'pausa':'activo','ready='+v.readyState,'red='+v.networkState,'ancho='+v.videoWidth,'buffer='+(v.buffered.length>0)].join(' '),advance:playing&&!!last&&v.currentTime>last.time+0.2,
        frames:playing&&!!last&&n>last.n&&v.videoWidth>0,audio:playing&&!v.muted&&v.volume>0,error:v.error?.code};
      });
      return {videos,geo};
     },i);
     result.geo ||= m.geo;
     for(const v of m.videos){
      result.video=true;
      out('estados',v.state);
      if(v.play)out('play',v.play);
      if(v.advance&&v.frames)result.reproduccion=true;
      result.avance ||= v.advance;
      result.cuadros ||= v.frames;
      result.audioHabilitado ||= v.audio;
      if(v.error)out('errores',v.error);
     }
     if(!clicked.has(f)&&!m.videos.some(v=>v.playing)){
      const play=f.getByRole('button',{name:/^(reproducir|play|iniciar reproducción|ver en vivo)( video| vídeo| señal)?$/i}).first();
      if(await play.isVisible()){clicked.add(f);await play.click({timeout:1000});result.clic=true}
     }
    }catch{ /* El reproductor puede reemplazar su iframe al iniciar. */ }
   }
   if(result.reproduccion)break;
  }
 }catch(e){out('errores',e.message.match(/net::ERR_[A-Z_]+/)?.[0]||e.name)}
 finally{console.log('TVN_RESULT '+JSON.stringify(result));await browser.close()}
})().catch(e=>{console.log('TVN_RESULT fallo de navegador '+e.name);process.exitCode=1});
JS
)
echo "Trabajo $job en $project / $region"
gcloud run jobs create "$job" --project="$project" --region="$region" \
 --image="$image" --command=node --args="^@^-e@$code" \
 --cpu=1 --memory=2Gi --tasks=1 --max-retries=0 --task-timeout=90s --execute-now --wait || exit 1
filter="resource.type=cloud_run_job AND resource.labels.job_name=\"$job\" AND textPayload:\"TVN_RESULT\""
for attempt in {1..6}; do
 report=$(gcloud logging read "$filter" --project="$project" --limit=1 --format='value(textPayload)')
 if [[ -n "$report" ]]; then printf '%s\n' "$report"; exit 0; fi
 sleep 4
done
echo "Registro aún pendiente. Busca TVN_RESULT en los registros de $job."
