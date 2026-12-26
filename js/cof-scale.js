(() => {
  const key = 'multivista-cof-scale', levels = [100,125,150,175,200,250,300];
  let requested = 200;
  try { const n = Number(localStorage.getItem(key)); if (levels.includes(n)) requested = n; } catch {}
  const buttons = [...document.querySelectorAll('.cof-scale-option')];
  const groups = [
    '.shoa-clock-time,.cof-count',
    '.cof-current,.cof-unit,.cof-range,.cof-next',
    '.cof-weather-now,.shoa-clock-date',
    '.cof-weather-title,.cof-weather-values,.cof-weather-condition,.cof-weather-humidity,.cof-weather-status,.cof-sync,.cof-holiday'
  ];
  const selector = groups.join(',');
  const original = new WeakMap();
  function fit(panel) {
    if (!panel.clientWidth || !panel.clientHeight) {
      delete panel.dataset.cofEffectiveScale;
      delete panel.dataset.cofOverflow;
      return null;
    }
    const nodes = [...panel.querySelectorAll(selector)];
    for (const el of nodes) {
      if (!original.has(el)) original.set(el,[el.style.getPropertyValue('font-size'),el.style.getPropertyPriority('font-size')]);
      const [value,priority] = original.get(el);
      if (value) el.style.setProperty('font-size',value,priority); else el.style.removeProperty('font-size');
      el.removeAttribute('data-cof-scaled');
    }
    panel.classList.add('cof-priority');
    panel.classList.remove('cof-scroll');
    const sizes = nodes.map(el => parseFloat(getComputedStyle(el).fontSize));
    const factors = [1,1,1,1], cap=requested/100;
    const apply = () => nodes.forEach((el,i) => {
      const group=groups.findIndex(s=>el.matches(s));
      el.style.setProperty('font-size',(sizes[i]*factors[group]).toFixed(2)+'px','important');
      // Cloned section markup must not carry sizes between views.
      el.dataset.cofScaled='';
    });
    const fits = () => {
      const b=panel.getBoundingClientRect();
      return panel.scrollWidth<=panel.clientWidth+1 && panel.scrollHeight<=panel.clientHeight+1 &&
        nodes.every(el=>!el.getClientRects().length || (()=>{const q=el.getBoundingClientRect();return q.top>=b.top-1&&q.bottom<=b.bottom+1&&q.left>=b.left-1&&q.right<=b.right+1&&(el.clientWidth===0||el.scrollWidth<=el.clientWidth+1);})());
    };
    apply();
    // When a tile is small, compact secondary information before critical numbers.
    if(!fits()){
      factors[3]=.85;apply();
      if(!fits()){factors[2]=.85;apply();}
      if(!fits()){factors[1]=.85;apply();}
      if(!fits()){
        // Even 100% can exceed the available tile. Try a bounded common
        // reduction; never silently clip information at the minimum size.
        const base=factors.slice();
        let low=.65,high=1;
        factors.splice(0,4,...base.map(f=>f*low));apply();
        if(fits()){
          for(let i=0;i<8;i++){
            const mid=(low+high)/2;
            factors.splice(0,4,...base.map(f=>f*mid));apply();
            if(fits())low=mid;else high=mid;
          }
          factors.splice(0,4,...base.map(f=>f*low));apply();
        }
      }
    }
    if(fits()){
      for(let group=0;group<groups.length;group++){
        let low=Math.floor(factors[group]*100),high=requested;
        factors[group]=cap;apply();
        if(fits())continue;
        while(low<high){
          const candidate=Math.ceil((low+high)/2);
          factors[group]=candidate/100;apply();
          if(fits())low=candidate;else high=candidate-1;
        }
        factors[group]=low/100;apply();
      }
    }
    const overflow=!fits();
    const effective=Math.floor(factors[0]*100+1e-6);
    panel.dataset.cofEffectiveScale=String(effective);
    panel.dataset.cofOverflow=String(overflow);
    panel.classList.toggle('cof-scroll',overflow);
    if(overflow)panel.setAttribute('tabindex','0');
    else panel.removeAttribute('tabindex');
    return effective;
  }
  let lastFloatingSize='';
  function refresh() {
    const floating=document.getElementById('cofPanel');
    // Larger text needs more width too, but only the overlay may grow.
    floating.style.setProperty('--cof-overlay-width',Math.round(460*requested/100)+'px');
    floating.style.setProperty('--cof-separate-width',Math.round(390*requested/100)+'px');
    const effective=[...document.querySelectorAll('#cofPanel,#cofGridCard')].map(fit).find(n=>n!==null);
    const size=floating.clientWidth+'x'+floating.clientHeight;
    if(floating.clientWidth&&size!==lastFloatingSize)window.dispatchEvent(new Event('cof-scale-layout'));
    lastFloatingSize=size;
    const label='Escala COF: '+requested+' %'+(effective!==undefined&&effective<requested?' ('+effective+' % real)':'');
    buttons.forEach(b=>{if(b.textContent!==label)b.textContent=label;b.title='Escala solicitada. El valor real corresponde al reloj y las cuentas regresivas; el resto se ajusta al espacio disponible.';});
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
