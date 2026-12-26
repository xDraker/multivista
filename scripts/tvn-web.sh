#!/usr/bin/env bash
# Solo diagnóstico. Un trabajo independiente, sin servicio web ni programación.
set -euo pipefail
project=proxy-multivista
region=southamerica-west1
job="tvn-web-$(date -u +%y%m%d%H%M%S)"
state="$HOME/.multivista-tvn-ultimo"
case ${1:-} in
 estado)
   [[ -s "$state" ]] || { echo "Sin prueba guardada en esta cuenta de Cloud Shell."; exit 1; }
   job=$(cat "$state")
   [[ "$job" =~ ^tvn-web-[0-9]{12}$ ]] || exit 1
   echo "Trabajo $job"
   gcloud logging read "resource.type=cloud_run_job AND resource.labels.job_name=\"$job\" AND textPayload:\"TVN_\"" --project="$project" --freshness=7d --order=desc --limit=2 --format='value(textPayload)'
   gcloud run jobs executions list --job="$job" --project="$project" --region="$region" --limit=1
   exit ;;
 estabilidad|'') ;;
 *) echo "Uso: bash tvn-web.sh [estabilidad|estado]"; exit 2 ;;
esac
image=docker.io/apify/actor-node-playwright-chrome@sha256:76740e5101b2998f2a4fc69d4d6170f0cee740e16d8d4458105a295afadfdc36
code=$(cat <<'JS'
const {chromium}=require('playwright');
const chrome=require('node:fs').existsSync('/opt/google/chrome/chrome');
(async()=>{
 const browser=await chromium.launch({channel:chrome?'chrome':undefined,headless:true,args:['--disable-dev-shm-usage']});
 const result={pagina:null,reproductor:[],listas:[],video:false,avance:false,cuadros:false,audioHabilitado:false,errores:[],geo:false,segmentos:[],fallosRed:[],play:[],clic:false,estados:[],reproduccion:false};
 const long=process.env.TVN_STABILITY==='1';
 const duration=1800000;
 const t0=performance.now();
 let first=null,prev=0,bad=0,maxBad=0,cuts=0,received=0,uploaded=0,lastLog=0;
 function metrics(now){
  const elapsed=first===null?0:now-first;
  return {observados_s:Math.floor(elapsed/1000),inicio_s:first===null?null:Math.round((first-t0)/100)/10,
   avance_pct:elapsed?Math.round(10000*result.okMs/elapsed)/100:null,
   cortes_3s:cuts,mayor_pausa_s:Math.round(maxBad/100)/10,
   recibidos_MiB:Math.round(received/1048576*10)/10,enviados_MiB:Math.round(uploaded/1048576*10)/10,
   periodoCompleto:elapsed>=duration};
 }
 result.okMs=0;
 const out=(key,value)=>{if(!result[key].includes(value)&&result[key].length<10)result[key].push(value)};
 try{
  const page=await browser.newPage({locale:'es-CL'});
  page.on('requestfinished',async req=>{
   try{
    const z=await req.sizes();
    received+=Math.max(0,z.responseBodySize)+Math.max(0,z.responseHeadersSize);
    uploaded+=Math.max(0,z.requestBodySize)+Math.max(0,z.requestHeadersSize);
   }catch{}
  });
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
  for(let i=0;main.ok()&&(first!==null||i<32);i++){
   let moving=false;
   await page.waitForTimeout(1000);
   for(const f of page.frames().slice(0,15)){
    if(!/^https:\/\/(?:[\w-]+\.)*(?:tvn\.cl|mdstrm\.com)(?:\/|$)/i.test(f.url()))continue;
    try{
     const m=await f.evaluate(step=>{
      const geo=/no est[aá] disponible en tu zona geogr[aá]fica/i.test(document.body?.innerText||'');
      const videos=Array.from(document.querySelectorAll('video')).filter(v=>v.getBoundingClientRect().width>0&&v.getBoundingClientRect().height>0).map(v=>{
       if(step>=0&&v.paused&&!v.ended&&!v.error&&(v.currentSrc||v.src||v.srcObject)&&!v.__testPlay){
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
     },first===null?i:-1);
     result.geo ||= m.geo;
     for(const v of m.videos){
      result.video=true;
      out('estados',v.state);
      if(v.play)out('play',v.play);
      if(v.advance&&v.frames){moving=true;result.reproduccion=true}
      result.avance ||= v.advance;
      result.cuadros ||= v.frames;
      result.audioHabilitado ||= v.audio;
      if(v.error)out('errores',v.error);
     }
     if(first===null&&!clicked.has(f)&&!m.videos.some(v=>v.playing)){
      const play=f.getByRole('button',{name:/^(reproducir|play|iniciar reproducción|ver en vivo)( video| vídeo| señal)?$/i}).first();
      if(await play.isVisible()){clicked.add(f);await play.click({timeout:1000});result.clic=true}
     }
    }catch{ /* El reproductor puede reemplazar su iframe al iniciar. */ }
   }
   const now=performance.now();
   if(first===null&&moving){
    first=prev=lastLog=now;
    if(!long)break;
    console.log('TVN_PROGRESO Inicio de video');
   }else if(first!==null){
    const dt=now-prev;
    prev=now;
    if(moving){result.okMs+=dt;bad=0}
    else{
     if(bad<3000&&bad+dt>=3000)cuts++;
     bad+=dt;
     maxBad=Math.max(maxBad,bad);
    }
    if(now-first>=duration||bad>=60000)break;
    if(now-lastLog>=60000){
     console.log('TVN_PROGRESO '+JSON.stringify(metrics(now)));
     lastLog=now;
    }
   }
   if(first===null&&performance.now()-t0>65000)break;
  }
 }catch(e){out('errores',e.message.match(/net::ERR_[A-Z_]+/)?.[0]||e.name)}
 finally{
  if(long)Object.assign(result,metrics(prev));
  delete result.okMs;
  console.log('TVN_RESULT '+JSON.stringify(result));await browser.close()}
})().catch(e=>{console.log('TVN_RESULT fallo de navegador '+e.name);process.exitCode=1});
JS
)
echo "Trabajo $job en $project / $region"
options=(--task-timeout=90s --wait)
if [[ ${1:-} == estabilidad ]]; then
 options=(--task-timeout=1980s --set-env-vars=TVN_STABILITY=1)
fi
gcloud run jobs create "$job" --project="$project" --region="$region" \
 --image="$image" --command=node --args="^@^-e@$code" \
 --cpu=1 --memory=2Gi --tasks=1 --max-retries=0 --execute-now "${options[@]}" || exit 1
if [[ ${1:-} == estabilidad ]]; then
 printf '%s\n' "$job" > "$state"
 echo 'Consulta el avance o resultado con bash ~/tvn-web.sh estado'
 exit 0
fi
filter="resource.type=cloud_run_job AND resource.labels.job_name=\"$job\" AND textPayload:\"TVN_RESULT\""
for attempt in {1..6}; do
 report=$(gcloud logging read "$filter" --project="$project" --limit=1 --format='value(textPayload)')
 if [[ -n "$report" ]]; then printf '%s\n' "$report"; exit 0; fi
 sleep 4
done
echo "Registro aún pendiente. Busca TVN_RESULT en los registros de $job."
