(() => {
  const key = 'multivista-cof-scale', levels = [100,125,150,175,200,250,300];
  let requested = 200;
  try { const n = Number(localStorage.getItem(key)); if (levels.includes(n)) requested = n; } catch {}
  const buttons = [...document.querySelectorAll('.cof-scale-option')];
  const selector = '.shoa-clock-time,.shoa-clock-date,.cof-count,.cof-current,.cof-range,.cof-next,.cof-unit,.cof-sync,.cof-weather-title,.cof-weather-values,.cof-weather-now,.cof-weather-condition,.cof-weather-humidity,.cof-weather-status,.cof-holiday';
  const original = new WeakMap();
  function fit(panel) {
    if (!panel.clientWidth || !panel.clientHeight) return;
    const nodes = [...panel.querySelectorAll(selector)];
    for (const el of nodes) {
      if (!original.has(el)) original.set(el,[el.style.getPropertyValue('font-size'),el.style.getPropertyPriority('font-size')]);
      const [value,priority] = original.get(el);
      if (value) el.style.setProperty('font-size',value,priority); else el.style.removeProperty('font-size');
    }
    panel.classList.toggle('cof-priority',requested>100);
    if (requested === 100) return;
    const width = panel.clientWidth, height = panel.clientHeight;
    const sizes = nodes.map(el => parseFloat(getComputedStyle(el).fontSize));
    const groups = [
      '.shoa-clock-time,.cof-count',
      '.cof-current,.cof-unit,.cof-range,.cof-next',
      '.cof-weather-now,.shoa-clock-date',
      '.cof-weather-title,.cof-weather-values,.cof-weather-condition,.cof-weather-humidity,.cof-weather-status,.cof-sync,.cof-holiday'
    ];
    const factors = [1,1,1,1];
    const apply = () => nodes.forEach((el,i) => {
      const group=groups.findIndex(s=>el.matches(s));
      el.style.setProperty('font-size',(sizes[i]*(factors[group]||1)).toFixed(2)+'px','important');
    });
    const fits = () => {
      const b=panel.getBoundingClientRect();
      return panel.scrollWidth<=width+1 && panel.scrollHeight<=panel.clientHeight+1 &&
        nodes.every(el=>!el.getClientRects().length || (()=>{const q=el.getBoundingClientRect();return q.top>=b.top-1&&q.bottom<=b.bottom+1&&q.left>=b.left-1&&q.right<=b.right+1&&(el.clientWidth===0||el.scrollWidth<=el.clientWidth+1);})());
    };
    apply();
    // Recover space before growing; preserve operational text ahead of metadata.
    if(!fits()){
      factors[3]=.85;apply();
      if(!fits()){factors[2]=.9;apply();}
      if(!fits()){factors[1]=.9;apply();}
    }
    for(let group=0;group<groups.length;group++){
      let low=factors[group],high=Math.max(low,requested/100);
      for(let i=0;i<7;i++){factors[group]=(low+high)/2;apply();if(fits())low=factors[group];else high=factors[group];}
      factors[group]=low;apply();
    }
    panel.dataset.cofEffectiveScale=String(Math.round(factors[0]*100));
    panel.dataset.cofOverflow=String(!fits());
  }
  function refresh() {
    buttons.forEach(b=>{const label='Escala COF: '+requested+' %';if(b.textContent!==label)b.textContent=label;});
    document.querySelectorAll('#cofPanel,#cofGridCard').forEach(fit);
  }
  let pending=false;
  function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;refresh();});}
  buttons.forEach(b=>b.addEventListener('click',()=>{requested=levels[(levels.indexOf(requested)+1)%levels.length];try{localStorage.setItem(key,String(requested));}catch{}schedule();}));
  const observer=new MutationObserver(records=>{if(records.some(m=>{const el=m.target.nodeType===1?m.target:m.target.parentElement;return el?.closest('#cofPanel,#cofGridCard') || [...m.addedNodes].some(n=>n.id==='cofGridCard');}))schedule();});
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
  const resizeObserver=new ResizeObserver(schedule);
  const dashboard=document.getElementById('dashboard');
  if(dashboard)resizeObserver.observe(dashboard);
  window.addEventListener('resize',schedule);
  document.addEventListener('fullscreenchange',schedule);
  schedule();
})();
