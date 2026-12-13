(() => {
  'use strict';
  const endpoints = [
    ['Principal','https://multivista-shoa-meteo.onrender.com/api/time'],
    ['Respaldo','https://multivista-ledrium-proxy.onrender.com/api/time'],
  ];
  let started=false;
  window.startMultivistaClock=(paint)=>{
    if(started)return;
    started=true;
    let epoch=null,anchor=0,lastSync=null,source=null,busy=false;
    const tick=()=>paint({now:epoch===null?Date.now():epoch+performance.now()-anchor,source,lastSync});
    async function sync(){
      if(busy)return;busy=true;
      try{
        for(const [name,url] of endpoints){
          try{
            const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(5000)});
            if(!r.ok)continue;
            const d=await r.json();
            if(d.synchronized!==true||!Number.isFinite(d.unixMs)||d.unixMs<=0)continue;
            epoch=d.unixMs;anchor=performance.now();lastSync=epoch;source=name;return;
          }catch{}
        }
        source=null;
      }finally{busy=false;tick();}
    }
    tick();sync();setInterval(tick,250);setInterval(sync,60000);
  };
})();
