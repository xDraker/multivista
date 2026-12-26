(() => {
 const $=id=>document.getElementById(id), menu=$('f11Options'), trigger=$('f11OptionsBtn'), edit=$('f11EditBtn');
 const items=[$('shoaClock'),$('cofPanel')], key='multivista-f11-layout-v1';
 let layout={},editing=false;try{layout=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(layout))}catch{}};
 const clamp=(v,a,b)=>Math.max(a,Math.min(Math.max(a,b),v));
 const full=()=>document.body.classList.contains('browser-fullscreen');
 function apply(el){const p=layout[el.id];el.style.removeProperty('left');el.style.removeProperty('top');el.style.removeProperty('right');el.style.removeProperty('transform');if(!p||!full()||!el.offsetWidth)return;const s=clamp(Number(p.s)||1,.5,Math.min(2,innerWidth/el.offsetWidth,Math.max(.5,(innerHeight-48)/el.offsetHeight)));el.style.transformOrigin='top left';el.style.transform='scale('+s+')';el.style.right='auto';el.style.left=clamp((Number(p.x)||0)*innerWidth,0,innerWidth-el.offsetWidth*s)+'px';el.style.top=clamp((Number(p.y)||0)*innerHeight,48,innerHeight-el.offsetHeight*s)+'px';}
 function refresh(){for(const el of items)apply(el);$('f11ClockBtn').textContent=$('clockOptionBtn').textContent;$('f11CofBtn').textContent=$('cofToggleBtn').textContent;for(const [a,b] of [['f11ClockBtn','clockOptionBtn'],['f11CofBtn','cofToggleBtn']])$(a).setAttribute('aria-pressed',$(b).getAttribute('aria-pressed'));if(!full()){if(editing)setEdit(false);close()}}
 function close(restore=false){const inside=menu.contains(document.activeElement);menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(restore&&inside&&full())trigger.focus()}
 function setEdit(v){const active=document.activeElement;const restore=!v&&(active?.matches('.f11-resize,#f11DoneBtn'));editing=v;document.body.classList.toggle('f11-layout-edit',v);edit.dataset.icon=v?'check':'move';edit.textContent=v?'Terminar edición':'Editar posición y tamaño';edit.setAttribute('aria-pressed',String(v));if(restore&&full())trigger.focus()}
 trigger.onclick=()=>{menu.hidden=!menu.hidden;trigger.setAttribute('aria-expanded',String(!menu.hidden));refresh()};
 $('f11ClockBtn').onclick=()=>{$('clockToggleBtn').click();refresh()};
 $('clockOptionBtn').onclick=()=>{$('clockToggleBtn').click();refresh()};
 $('f11CofBtn').onclick=()=>{$('cofToggleBtn').click();refresh()};
 edit.onclick=()=>{setEdit(!editing);close(true)};
 $('f11ResetBtn').onclick=()=>{layout={};save();refresh()};
 $('f11DoneBtn').onclick=()=>setEdit(false);
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!trigger.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){close(true);setEdit(false)}});
 for(const el of items){const handle=document.createElement('button');handle.type='button';handle.className='f11-resize';handle.dataset.icon='resize';handle.setAttribute('data-icon-only','');handle.title='Mover con flechas; cambiar tamaño con Mayús + flechas';handle.setAttribute('aria-label','Mover o cambiar tamaño de '+(el.id==='shoaClock'?'reloj SHOA':'panel COF')+' con flechas; Mayús + flechas cambia tamaño');el.append(handle);
 handle.addEventListener('keydown',e=>{if(!editing)return;const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!delta)return;e.preventDefault();const rect=el.getBoundingClientRect(),scale=rect.width/el.offsetWidth,[dx,dy]=delta;layout[el.id]={x:(rect.left+(e.shiftKey?0:dx*8))/innerWidth,y:(rect.top+(e.shiftKey?0:dy*8))/innerHeight,s:e.shiftKey?clamp(scale+(dx+dy)*.05,.5,2):scale};apply(el);const b=el.getBoundingClientRect();layout[el.id].x=b.left/innerWidth;layout[el.id].y=b.top/innerHeight;layout[el.id].s=b.width/el.offsetWidth;save()});
 el.addEventListener('pointerdown',e=>{if(!editing||e.button!==0)return;e.preventDefault();const rect=el.getBoundingClientRect(),resize=e.target===handle,startX=e.clientX,startY=e.clientY,s=rect.width/el.offsetWidth;el.setPointerCapture(e.pointerId);
 const move=ev=>{const dx=ev.clientX-startX,dy=ev.clientY-startY;layout[el.id]={x:(rect.left+(resize?0:dx))/innerWidth,y:(rect.top+(resize?0:dy))/innerHeight,s:resize?clamp(s+(dx+dy)/(el.offsetWidth+el.offsetHeight),.5,2):s};apply(el);const b=el.getBoundingClientRect();layout[el.id].x=b.left/innerWidth;layout[el.id].y=b.top/innerHeight;layout[el.id].s=b.width/el.offsetWidth;};
 const end=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);save()};el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);});
 }
 window.addEventListener('resize',refresh);window.addEventListener('cof-scale-layout',()=>apply($('cofPanel')));new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']});refresh();
})();