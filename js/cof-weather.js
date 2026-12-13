(() => {
 const body=document.body;
 const active=()=>body.classList.contains('cof-pip-active')||(body.classList.contains('browser-fullscreen')&&body.classList.contains('cof-enabled')&&(body.classList.contains('cof-integrated')||body.classList.contains('cof-panel-ready')));
 const url='https://api.open-meteo.com/v1/forecast?latitude=-33.45&longitude=-70.67&current=temperature_2m,weather_code,is_day&daily=temperature_2m_min,temperature_2m_max&timezone=America%2FSantiago&forecast_days=1&temperature_unit=celsius';
 const dateFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'});
 const today=()=>{const p=Object.fromEntries(dateFmt.formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
 const SKY_AGE=2*60*60*1000;
 const nowFmt=new Intl.DateTimeFormat('es-CL',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const fresh=(x,limit)=>Number.isFinite(x?.epoch)&&Date.now()-x.epoch<=limit&&x.epoch<=Date.now()+120000;
 let data=null,lastAttempt=0,busy=false,failed=false,obs=null,sky=null,dmcAttempt=0,dmcBusy=false;
 async function dmcTick(){
  if(dmcBusy||Date.now()-dmcAttempt<300000)return;
  dmcBusy=true;dmcAttempt=Date.now();
  try{
   const r=await fetch('https://multivista-shoa-meteo.onrender.com/api/weather/current',{signal:AbortSignal.timeout(20000),cache:'no-store'});
   if(!r.ok)throw Error('DMC no disponible');
   const j=await r.json();
   if(j.ok){if(Number.isFinite(j.observation?.temperature)&&fresh(j.observation,1800000))obs=j.observation;if(fresh(j.sky,SKY_AGE)&&dmcCondition(j.sky))sky=j.sky;}
  }catch{}finally{dmcBusy=false;paint();}
 }
 function dmcCondition(s){
  const w=s.weatherCode,n=s.cloudOctas;
  if(w===17||(w>=95&&w<=99))return '⛈ Tormenta';
  if(w>=42&&w<=49)return '🌫 Niebla';
  if(w===10)return '🌫 Neblina';
  if(w>=50&&w<=59)return '🌦 Llovizna';
  if((w>=60&&w<=67)||(w>=80&&w<=82))return '🌧 Lluvia';
  if((w>=68&&w<=69)||w===83||w===84)return '🌨 Lluvia y nieve';
  if((w>=70&&w<=75)||w===85||w===86)return '❄ Nieve';
  if(!Number.isInteger(n))return null;
  if(n===9)return 'Cielo oscurecido';
  if(n===8)return '☁ Cubierto';
  if(n>=6&&n<=7)return '☁ Mayormente nublado';
  if(n>=3&&n<=5)return '⛅ Parcialmente nublado';
  if(n>=1&&n<=2)return 'Poca nubosidad';
  return n===0?'Cielo despejado':null;
 }
 const fmt=n=>Number.isFinite(n)?Math.round(n)+' °C':'-- °C';
 function condition(code,day){if(code===0)return day===1?'☀ Soleado':'☾ Despejado';if(code===1)return day===1?'🌤 Mayormente soleado':'☾ Mayormente despejado';if(code===2)return '⛅ Parcialmente nublado';if(code===3)return '☁ Nublado';if([45,48].includes(code))return '🌫 Niebla';if([51,53,55,56,57].includes(code))return '🌦 Llovizna';if([61,63,65,66,67,80,81,82].includes(code))return '🌧 Lluvia';if([71,73,75,77,85,86].includes(code))return '❄ Nieve';if([95,96,99].includes(code))return '⛈ Tormenta';return 'Estado no disponible'}
 function iconFor(label,day){
 const t=label.toLowerCase();
 if(t.includes('tormenta'))return 'storm';
 if(t.includes('niebla')||t.includes('neblina')||t.includes('oscurecido'))return 'fog';
 if(t.includes('llovizna'))return 'drizzle';
 if(t.includes('lluvia')&&t.includes('nieve'))return 'sleet';
 if(t.includes('lluvia'))return 'rain';
 if(t.includes('nieve'))return 'snow';
 if(t.includes('cubierto'))return 'overcast';
 if(t.includes('mayormente nublado')||t.includes('☁')||t==='nublado')return 'cloud';
 if(t.includes('parcialmente')||t.includes('poca nubosidad')||t.includes('mayormente soleado')||t.includes('mayormente despejado'))return day===0?'partly-night':'partly';
 if(t.includes('despejado')||t.includes('soleado'))return day===0?'moon':day===1?'sun':'unknown';
 return 'unknown';
 }
 function paint(){
  const valid=data?.day===today()&&Date.now()-data.fetched<=1800000;
  const measured=fresh(obs,1800000),official=fresh(sky,SKY_AGE)&&dmcCondition(sky);
  for(const el of document.querySelectorAll('.cof-weather')){
   el.querySelector('.cof-weather-now').textContent=measured?obs.temperature.toFixed(1).replace('.',',')+' °C':fmt(valid?data.now:null);
   const skyText=el.querySelector('.cof-weather-condition');
   skyText.textContent=official||(valid?condition(data.code,data.isDay):'Estado del cielo no disponible');
   const icon=el.querySelector('.cof-weather-icon');
   const label=skyText.textContent.replace(/^[^\p{L}]+/u,'');
   skyText.textContent=label;
   const src='assets/weather/'+iconFor(label,valid?data.isDay:null)+'.svg?v=1';
   if(icon&&icon.getAttribute('src')!==src)icon.setAttribute('src',src);
   skyText.dataset.source=official?'SACLIM':valid?'Open-Meteo':'';
   el.querySelector('.cof-weather-min').textContent=fmt(valid?data.min:null);
   el.querySelector('.cof-weather-max').textContent=fmt(valid?data.max:null);
   const humidity=el.querySelector('.cof-weather-humidity');
   if(humidity)humidity.textContent=measured&&Number.isFinite(obs.humidity)?'Humedad '+obs.humidity+' %':'';
   const sources=[];
   if(measured)sources.push('MeteoChile · Quinta Normal · T° '+nowFmt.format(obs.epoch));
   if(official)sources.push('Cielo DMC (SACLIM) · '+nowFmt.format(sky.epoch));
   if(valid)sources.push(official&&measured?'Mín./máx. Open-Meteo':official?'T° y mín./máx. Open-Meteo (estimación)':'Open-Meteo · estimación de respaldo');
   if(!sources.length)sources.push(failed?'Datos meteorológicos no disponibles':'Esperando datos meteorológicos');
   el.querySelector('.cof-weather-status').textContent=sources.join(' · ');
  }
 }
 async function tick(){if(!active())return;dmcTick();paint();const now=Date.now(),interval=failed?60000:300000;if(busy||(now-lastAttempt<interval&&(!data||data.day===today()||now-lastAttempt<60000)))return;busy=true;lastAttempt=now;const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);try{const res=await fetch(url,{signal:controller.signal,cache:'no-store'});if(!res.ok)throw Error('HTTP '+res.status);const j=await res.json(),d=j.daily,c=j.current;if(![c?.temperature_2m,d?.temperature_2m_min?.[0],d?.temperature_2m_max?.[0]].every(Number.isFinite)||d?.time?.[0]!==today())throw Error('Invalid weather data');data={code:c.weather_code,isDay:c.is_day,now:c.temperature_2m,min:d.temperature_2m_min[0],max:d.temperature_2m_max[0],day:d.time[0],time:String(c.time).slice(11,16),fetched:Date.now()};failed=false;}catch(e){failed=true;console.warn('[COF] Tiempo no disponible',e)}finally{clearTimeout(timeout);busy=false;paint()}}
 new MutationObserver(tick).observe(body,{attributes:true,attributeFilter:['class']});setInterval(tick,15000);tick();
})();
