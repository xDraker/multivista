(() => {
  const key = 'multivista-cof-scale', levels = [100,125,150,175,200];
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
    if (requested === 100) return;
    const width = panel.clientWidth, height = panel.clientHeight;
    const sizes = nodes.map(el => parseFloat(getComputedStyle(el).fontSize));
    const apply = factor => nodes.forEach((el,i) => el.style.setProperty('font-size', (sizes[i]*factor).toFixed(2)+'px','important'));
    const fits = () => {
      const bounds = panel.getBoundingClientRect();
      return panel.scrollWidth <= width+1 && panel.scrollHeight <= height+1 && panel.clientHeight <= height+1 &&
        nodes.every(el => !el.getClientRects().length || (el.getBoundingClientRect().top >= bounds.top-1 && el.getBoundingClientRect().bottom <= bounds.top+height+1 && (el.clientWidth===0 || el.scrollWidth <= el.clientWidth+1)));
    };
    let low=1, high=requested/100;
    for(let i=0;i<8;i++){const mid=(low+high)/2;apply(mid);if(fits())low=mid;else high=mid;}
    if(low>1.01) apply(low); else for(const el of nodes){const [v,p]=original.get(el);if(v)el.style.setProperty('font-size',v,p);else el.style.removeProperty('font-size');}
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
