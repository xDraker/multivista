const STORE='multivista-v1';
window.addEventListener('error',e=>{const box=document.querySelector('#toast');if(box){box.textContent='Error de la aplicación: '+(e.message||'JavaScript');box.classList.add('show')}});
window.addEventListener('unhandledrejection',e=>{const box=document.querySelector('#toast');if(box){box.textContent='Error: '+(e.reason?.message||String(e.reason));box.classList.add('show')}});

const dashboard=document.querySelector('#dashboard'),emptyState=document.querySelector('#emptyState'),countEl=document.querySelector('#streamCount'),dialog=document.querySelector('#addDialog'),form=document.querySelector('#addForm'),toastEl=document.querySelector('#toast');
let streams=[],players=new Map(),editMode=false,toastTimer;
let backgroundHost=null;
function getBackgroundHost(){if(!backgroundHost){backgroundHost=document.createElement('div');backgroundHost.id='backgroundPlayers';backgroundHost.setAttribute('aria-hidden','true');backgroundHost.inert=true;backgroundHost.style.cssText='position:fixed;left:-10000px;top:0;width:640px;height:360px;overflow:hidden;pointer-events:none;z-index:-1';document.body.append(backgroundHost)}return backgroundHost}
function focusAvailable(...targets){
 for(const target of targets){if(target?.isConnected&&!target.disabled&&target.getClientRects().length&&!target.closest('[hidden],[inert]')){target.focus();if(document.activeElement===target)return;}}
}
function manageDialogFocus(modal,origin=document.activeElement){
 const menu=origin?.closest('.toolbar-menu');
 const trigger=menu&&document.querySelector('[aria-controls="'+menu.id+'"]');
 modal.addEventListener('close',()=>queueMicrotask(()=>{
  if(document.querySelector('dialog[open]'))return;
  // Keep focus already moved by the successful action, when still visible.
  const active=document.activeElement;
  if(active!==document.body&&!modal.contains(active)&&active.getClientRects().length)return;
  focusAvailable(origin,trigger,document.querySelector('#emptyAddBtn'),document.querySelector('#panelsMenuBtn'));
 }),{once:true});
}
function toast(msg){toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),2600)}
function id(){return 'p'+Math.random().toString(36).slice(2,10)}
function youtubeId(url){try{const u=new URL(url);if(u.hostname.includes('youtu.be'))return u.pathname.slice(1).split('/')[0];if(u.hostname.includes('youtube.com')||u.hostname.includes('youtube-nocookie.com')){if(u.pathname==='/watch')return u.searchParams.get('v');const m=u.pathname.match(/\/(?:embed|live|shorts)\/([^/?]+)/);return m?.[1]||null}}catch{}return null}
const LIVE_RESOLVER='https://multivista-youtube-live-test.onrender.com/api/youtube/live';
function liveHandle(url){try{const u=new URL(url);return ['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)?u.pathname.match(/^\/@([a-z0-9_.-]+)\/live\/?$/i)?.[1]?.toLowerCase()||null:null}catch{return null}}
function migrateLive(s){if(s.capture)return;const v=youtubeId(s.url);if(['MSlsdeg_aXU','h-IxRrsNA0o'].includes(v))s.url='https://www.youtube.com/@vicunaconalameda/live';if(v==='_Nrt155MExU')s.url='https://www.youtube.com/@SCLSkylineLive/live'}
const LIVE_DAILY=86400000,LIVE_RETRY=300000;
function watchLive(s,entry){
 let busy=false;
 const schedule=ms=>{if(players.get(s.id)!==entry)return;clearTimeout(entry.refreshTimer);entry.refreshTimer=setTimeout(poll,ms)};
 const poll=async()=>{if(busy||players.get(s.id)!==entry)return;busy=true;clearTimeout(entry.refreshTimer);let delay=LIVE_RETRY;
 try{const r=await fetch(LIVE_RESOLVER+'?handle='+encodeURIComponent(liveHandle(s.url)),{cache:'no-store',signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(players.get(s.id)!==entry)return;
 const card=dashboard.querySelector('[data-id="'+s.id+'"]'),wrap=card?.querySelector('.player-wrap'),state=card?.querySelector('.panel-state');
 if(d.status==='live'&&/^[\w-]{11}$/.test(d.videoId)){
 if(entry.liveId!==d.videoId&&wrap){startPlayer(s,wrap,card,{resolvedId:d.videoId});return;}
 delay=entry.liveFailed?LIVE_RETRY:LIVE_DAILY;
 }else if(d.status==='waiting'){if(entry.liveId&&wrap){startPlayer(s,wrap,card,{waitOnly:true});return;}setPanelStatus(state,'● SIN DIRECTO · ESPERANDO','waiting');}
 else throw Error('Unverified');
 }catch{if(players.get(s.id)===entry&&!entry.liveId)setPanelStatus(dashboard.querySelector('[data-id="'+s.id+'"] .panel-state'),'● CONSULTA NO DISPONIBLE · REINTENTANDO','recovering');}finally{busy=false;schedule(delay)}};
 entry.livePoll=()=>{entry.liveFailed=true;poll()};
 if(!entry.liveId&&!entry.waitOnly)poll();else schedule(entry.liveId?LIVE_DAILY:LIVE_RETRY);
}
function socialSource(url){try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))return null;const h=u.hostname.toLowerCase();const kind=['twitch.tv','www.twitch.tv','m.twitch.tv'].includes(h)?'twitch':['kick.com','www.kick.com'].includes(h)?'kick':null;const channel=u.pathname.match(/^\/([a-z0-9_][a-z0-9_-]*)\/?$/i)?.[1];if(kind&&channel&&!['directory','videos','settings','search','browse','following','categories','subscriptions','login','signup','about','downloads'].includes(channel.toLowerCase()))return {kind,channel};}catch{}return null}
function classify(url,sourceType){if(sourceType==='hls')return 'hls';const social=socialSource(url);if(social)return social.kind;if(liveHandle(url)||youtubeId(url))return'youtube';if(/\/api\/stream\/whep\/[a-z0-9_-]+(?:\?|$)/i.test(url))return'whep';if(/\.m3u8?(?:$|[?#])/i.test(url))return'hls';if(/\.ts(?:$|[?#])/i.test(url))return'mpegts';return'video'}
function save(){localStorage.setItem(STORE,JSON.stringify(streams.map(({id,name,url,size,tall,muted,capture,crop,sourceType})=>({id,name,url,size,tall,muted,capture:Boolean(capture),crop,sourceType:sourceType==='hls'?'hls':undefined}))));}
function load(){try{streams=JSON.parse(localStorage.getItem(STORE)||'[]').slice(0,6)}catch{streams=[]}streams.forEach(migrateLive);save();render()}
function addStream(name,url,sourceType){if(streams.length>=6){toast('Máximo de 6 paneles');return}if(!url||!/^https?:\/\//i.test(url)){toast('Introduce una URL válida (http o https)');return}streams.push({id:id(),name:name.trim()||'Transmisión '+(streams.length+1),url,size:'medium',tall:false,muted:true,sourceType:sourceType==='hls'?'hls':undefined});save();render();const added=streams[streams.length-1];if(socialSource(added.url)){const card=dashboard.querySelector('[data-id="'+added.id+'"]');if(card)startPlayer(added,card.querySelector('.player-wrap'),card)}toast('Panel agregado')}
function removeStream(pid){const focused=dashboard.querySelector('[data-id="'+pid+'"]')?.contains(document.activeElement);destroyPlayer(pid);const card=dashboard.querySelector('[data-id="'+pid+'"]');card?.querySelector('.player-wrap')?.replaceChildren();streams=streams.filter(s=>s.id!==pid);save();render();if(focused)focusAvailable(dashboard.querySelector('.panel-tools button'),document.querySelector('#emptyAddBtn'),document.querySelector('#panelsMenuBtn'));toast('Panel cerrado y transmisión detenida')}
function replaceStream(pid,channel){const current=streams.find(s=>s.id===pid);if(!current)return false;const entry=players.get(pid);if(entry?.backgroundSlot)entry.backgroundSlot.remove();destroyPlayer(pid);current.name=channel.name;current.url=channel.url;current.muted=true;delete current.capture;delete current.crop;current.sourceType=channel.sourceType==='hls'?'hls':undefined;invalidateCard(pid);save();render();const card=dashboard.querySelector('[data-id="'+pid+'"]'),wrap=card?.querySelector('.player-wrap');if(card&&wrap)startPlayer(current,wrap,card);return true}
function askPanelToReplace(channel,onSuccess){let picker=document.querySelector('#replacePanelDialog');if(!picker){picker=document.createElement('dialog');picker.id='replacePanelDialog';picker.className='dialog replace-dialog';picker.setAttribute('aria-labelledby','replacePanelTitle');picker.innerHTML='<div class="dialog-head"><div><h2 id="replacePanelTitle">Reemplazar un panel</h2><p>Ya tienes 6 paneles ocupados. ¿Cuál deseas reemplazar por este canal?</p></div><button type="button" class="icon-button" data-close aria-label="Cerrar" data-icon="close" data-icon-only></button></div><div class="replace-panel-list"></div><div class="dialog-actions"><button type="button" class="button secondary" data-close>Cancelar</button></div>';picker.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>picker.close()));document.body.append(picker)}const list=picker.querySelector('.replace-panel-list');list.innerHTML='';streams.forEach((stream,index)=>{const button=document.createElement('button');button.type='button';button.className='replace-panel-option';const name=document.createElement('strong');name.textContent='Panel '+(index+1)+': '+stream.name;const source=document.createElement('small');source.textContent=stream.url;button.append(name,source);button.addEventListener('click',()=>{if(replaceStream(stream.id,channel)){picker.close();if(onSuccess)onSuccess();toast('Panel '+(index+1)+' reemplazado por '+channel.name)}});list.append(button)});manageDialogFocus(picker);if(typeof picker.showModal==='function')picker.showModal();else picker.setAttribute('open','')}
function destroyPlayer(pid){
 const p=players.get(pid);if(!p)return;
 // Mark the entry inactive first: queued provider callbacks must not restart it.
 players.delete(pid);
 for(const timer of [p.watchdogTimer,p.refreshTimer,p.captureWatchTimer,p.fallbackTimer])clearTimeout(timer);
 const cleanups=[
  ()=>p.captureStream?.getTracks().forEach(track=>track.stop()),
  ()=>p.player?.destroy?.(),()=>p.hls?.destroy(),()=>p.mpegts?.destroy(),
  ()=>p.peerConnection?.close(),
  ()=>{if(p.video){p.video.pause();p.video.srcObject=null;p.video.removeAttribute('src');p.video.load();}},
  ()=>{if(p.whepSessionUrl)fetch(p.whepSessionUrl,{method:'DELETE',keepalive:true}).catch(()=>{})}
 ];
 // One provider's failure to destroy must not prevent native media cleanup.
 for(const cleanup of cleanups)try{cleanup()}catch{}
}
const cardSources=new WeakMap();
function invalidateCard(pid){const card=dashboard.querySelector('[data-id="'+pid+'"]');if(card)card.dataset.rebuild='true'}
// Keep surviving player DOM connected. Reparenting an iframe reloads its
// browsing context and rebuilding the card leaves old status callbacks detached.
function render(){const cards=new Map(Array.from(dashboard.querySelectorAll(':scope > .panel[data-id]'),card=>[card.dataset.id,card]));
const ids=new Set(streams.map(s=>s.id));for(const [pid,card] of cards)if(!ids.has(pid))card.remove();
const n=streams.length,cols=n>=5?3:n>=3?2:n||1,rows=Math.max(1,Math.ceil(n/cols));dashboard.className='dashboard panels-'+n;dashboard.style.height=n?'calc(100vh - 235px)':'auto';dashboard.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';dashboard.style.gridTemplateRows=n?'repeat('+rows+',minmax(0,1fr))':'none';countEl.textContent=streams.length+'/6 paneles';document.querySelector('.toolbar').dataset.priority=n?'playback':'sources';emptyState.hidden=streams.length>0;for(const s of streams){const previous=cards.get(s.id),signature=JSON.stringify([s.name,s.url,Boolean(s.capture),s.sourceType]);if(previous&&!previous.dataset.rebuild&&cardSources.get(previous)===signature){previous.draggable=editMode;continue}if(previous)destroyPlayer(s.id);const card=document.createElement('article');cardSources.set(card,signature);card.className='panel '+(s.fit==='fill'?'fit-fill ':s.fit==='contain'?'fit-contain ':'')+(s.size==='small'?'small':s.size==='wide'?'wide':s.size==='full'?'full':'')+(s.tall?' tall':'');card.dataset.id=s.id;card.draggable=editMode;
const head=document.createElement('div');head.className='panel-head';head.innerHTML='<span class="panel-name"></span><span class="panel-state">● LISTO</span><div class="panel-tools"></div>';head.querySelector('.panel-name').textContent=s.name;
const tools=head.querySelector('.panel-tools');const addTool=(icon,title,fn)=>{const b=document.createElement('button');b.className='icon-button';b.dataset.icon=icon;b.setAttribute('data-icon-only','');b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;tools.append(b)};
addTool('reload','Recargar transmisión',()=>{startPlayer(s,wrap,card);toast('Recargando '+s.name)});addTool(s.muted?'mute':'audio',s.muted?'Activar audio':'Silenciar audio',()=>toggleMute(s));addTool(s.fit==='fill'?'fill':'contain',s.fit==='fill'?'Ajuste individual: Llenar sin deformar':'Ajuste individual: Proporcional',e=>togglePanelFit(s,card,e.currentTarget));if(s.capture)addTool('crop','Recortar área de captura',()=>openCaptureCrop(s));addTool('pip','Picture-in-Picture',()=>panelPip(s));addTool('fullscreen','Maximizar panel',()=>maximize(card));addTool('close','Quitar panel',()=>removeStream(s.id));
const wrap=document.createElement('div');wrap.className='player-wrap';wrap.id='player-'+s.id;const placeholder=document.createElement('div');placeholder.className='placeholder';placeholder.innerHTML='<b data-icon="play" data-icon-only aria-hidden="true"></b>Presiona reproducir para iniciar';const play=document.createElement('button');play.className='button primary';play.dataset.icon='play';play.textContent='Reproducir';play.onclick=()=>startPlayer(s,wrap,card);placeholder.append(document.createElement('br'),play);wrap.append(placeholder);
const foot=document.createElement('div');foot.className='panel-foot';const type=s.capture?'CAPTURA':classify(s.url,s.sourceType).toUpperCase();const urlText=document.createElement('span');urlText.textContent=s.capture?'VENTANA / PANTALLA':type+' · '+(new URL(s.url).hostname);const change=document.createElement('button');change.textContent='Cambiar fuente';change.onclick=()=>changeSource(s);foot.append(urlText,change);card.append(head,wrap,foot);if(previous)previous.replaceWith(card);else dashboard.append(card);
card.addEventListener('dragstart',e=>{if(!editMode){e.preventDefault();return}card.classList.add('dragging');e.dataTransfer.setData('text/plain',s.id)});card.addEventListener('dragend',()=>card.classList.remove('dragging'));card.addEventListener('dragover',e=>{if(editMode)e.preventDefault()});card.addEventListener('drop',e=>{if(!editMode)return;e.preventDefault();const from=e.dataTransfer.getData('text/plain'),to=s.id;const a=streams.findIndex(x=>x.id===from),b=streams.findIndex(x=>x.id===to);if(a<0||b<0)return;const [m]=streams.splice(a,1);streams.splice(b,0,m);const dragged=dashboard.querySelector('[data-id="'+from+'"]');const target=dashboard.querySelector('[data-id="'+to+'"]');if(dragged&&target){const rect=target.getBoundingClientRect();if(e.clientY>rect.top+rect.height/2)target.after(dragged);else target.before(dragged)}save()});
}document.querySelector('#editBtn').dataset.icon=editMode?'check':'move';document.querySelector('#editBtn').textContent=editMode?'Terminar edición':'Editar diseño';document.body.classList.toggle('edit-mode',editMode)}
function togglePanelFit(s,card,button){if(s.capture&&s.crop){toast('El recorte conserva su proporción. Restablécelo para cambiar el ajuste.');return;}s.fit=s.fit==='fill'?'contain':'fill';card.classList.toggle('fit-fill',s.fit==='fill');card.classList.toggle('fit-contain',s.fit==='contain');button.dataset.icon=s.fit==='fill'?'fill':'contain';button.title=s.fit==='fill'?'Ajuste individual: Llenar sin deformar':'Ajuste individual: Proporcional';button.setAttribute('aria-label',button.title);save();toast(s.fit==='fill'?'Panel ajustado para llenar sin deformar':'Panel ajustado a proporción original')}
function cycleSize(s){const sizes=['small','medium','wide','full'];s.size=sizes[(sizes.indexOf(s.size||'medium')+1)%sizes.length];const card=dashboard.querySelector('[data-id="'+s.id+'"]');if(card){card.classList.remove('small','wide','full');if(s.size!=='medium')card.classList.add(s.size)}save()}
function updateMuteButton(s,card){const button=card?.querySelector('.panel-tools button:nth-child(2)');if(button){button.dataset.icon=s.muted?'mute':'audio';button.title=s.muted?'Activar audio':'Silenciar audio';button.setAttribute('aria-label',button.title)}}
function syncMuteState(s){const p=players.get(s.id);if(!p)return;let muted=s.muted;if(p.video)muted=p.video.muted;else if(p.player?.isMuted)try{muted=p.player.isMuted()}catch{}if(muted!==s.muted){s.muted=muted;save()}updateMuteButton(s,dashboard.querySelector('[data-id="'+s.id+'"]'))}
function toggleMute(s){const p=players.get(s.id);const nextMuted=!s.muted;s.muted=nextMuted;if(p?.social){const card=dashboard.querySelector('[data-id="'+s.id+'"]'),wrap=card?.querySelector('.player-wrap');if(p.social==='twitch'&&p.player?.setMuted){try{p.player.setMuted(nextMuted)}catch{if(card&&wrap)startPlayer(s,wrap,card)}}else if(card&&wrap)startPlayer(s,wrap,card);updateMuteButton(s,card);save();return}if(p?.player?.mute){if(nextMuted)p.player.mute();else p.player.unMute()}if(p?.video)p.video.muted=nextMuted;updateMuteButton(s,dashboard.querySelector('[data-id="'+s.id+'"]'));save()}
setInterval(()=>{for(const s of streams)syncMuteState(s)},500)

let pipComposite=null;
function stopCompositePip(){
 const p=pipComposite;if(!p)return;pipComposite=null;if(p.cof){p.video.pause();p.video.srcObject=null;document.body.classList.remove('cof-pip-active');document.querySelectorAll('.cof-pip-option').forEach(b=>{b.dataset.icon='pip';b.textContent='PiP Modo COF'});}clearInterval(p.timer);p.stream.getTracks().forEach(t=>t.stop());p.video.remove();
}
function pipSupported(video){return !!(video&&(video.requestPictureInPicture&&document.pictureInPictureEnabled||video.webkitSetPresentationMode&&video.webkitSupportsPresentationMode?.('picture-in-picture')))}
async function openVideoPip(video){
 if(video.webkitPresentationMode==='picture-in-picture'){video.webkitSetPresentationMode('inline');return;}
 if(document.pictureInPictureElement===video){await document.exitPictureInPicture();return;}
 if(video.requestPictureInPicture&&document.pictureInPictureEnabled){await video.requestPictureInPicture();return;}
 if(video.webkitSetPresentationMode&&video.webkitSupportsPresentationMode?.('picture-in-picture')){video.webkitSetPresentationMode('picture-in-picture');return;}
 throw new Error('PiP no disponible para este vídeo');
}
function externalPip(s){return !s.capture&&['twitch','kick','youtube'].includes(classify(s.url,s.sourceType))}
function permitExternalPip(frame){if(!frame)return;const allow=frame.getAttribute('allow')||'';if(!allow.split(';').some(x=>x.trim().split(/\s+/)[0]==='picture-in-picture'))frame.setAttribute('allow',allow+(allow?'; ':'')+'picture-in-picture')}
async function panelPip(s){
 const video=players.get(s.id)?.video;
 if(!video){
  const card=dashboard.querySelector('[data-id="'+s.id+'"]'),frame=card?.querySelector('iframe');
  if(!externalPip(s)||!frame){toast('Inicia la transmisión antes de abrir PiP');return;}
  permitExternalPip(frame);frame.allowFullscreen=true;
  card.scrollIntoView({behavior:'smooth',block:'center'});
  const platform=classify(s.url,s.sourceType).toUpperCase();
  const instruction='En '+platform+', toca ⛶ dentro del vídeo y luego el botón PiP de iOS.';
  // An iframe fullscreen request is not the same as native video fullscreen.
  // On iOS, leave the native player gesture to the user.
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(!ios){
   const request=frame.requestFullscreen||frame.webkitRequestFullscreen;
   if(request){try{await request.call(frame);toast('Activa PiP desde los controles de '+platform);return;}catch{}}
  }
  const old=card.querySelector('.pip-guide');if(old)old.remove();
  const guide=document.createElement('div');guide.className='pip-guide';guide.style.cssText='display:flex;align-items:center;gap:8px;padding:9px 12px;background:var(--surface,#172334);color:inherit;font-size:13px;line-height:1.4;border-bottom:1px solid var(--line)';
  const message=document.createElement('span');message.style.flex='1';message.textContent=instruction;
  const close=document.createElement('button');close.type='button';close.className='icon-button';close.dataset.icon='close';close.setAttribute('data-icon-only','');close.setAttribute('aria-label','Cerrar ayuda PiP');close.onclick=()=>guide.remove();
  guide.append(message,close);card.querySelector('.player-wrap')?.before(guide);
  toast(instruction);return;
 }
 try{await openVideoPip(video)}catch(e){toast('PiP: '+e.message)}
}
function canCompose(v){
 if(!v||v.readyState<2||!v.videoWidth)return false;
 try{const c=document.createElement('canvas');c.width=c.height=2;const x=c.getContext('2d');x.drawImage(v,0,0,2,2);x.getImageData(0,0,1,1);return true}catch{return false}
}
function cofPipAvailable(){const b=document.body.classList;return b.contains('cof-enabled')}
let cofPipBusy=false;
async function openCofPip(){
 if(cofPipBusy)return;cofPipBusy=true;try{
 if(pipComposite){const same=pipComposite.cof;await combinedPip();if(same)return;}
 if(!cofPipAvailable())document.getElementById('cofToggleBtn')?.click();
 if(!cofPipAvailable()){toast('No se pudo activar Modo COF');return;}
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;
 if(!canvas.captureStream){toast('PiP COF no compatible con este navegador');return;}
 const ctx=canvas.getContext('2d');
 const draw=()=>{
  const root=document.getElementById('cofPanel');if(!root)return;
  const get=(sel,node=root)=>node.querySelector(sel)?.textContent.trim()||'';
  const line=(value,x,y,size,color='#edf3fb',align='left',max=600)=>{ctx.font='600 '+size+'px system-ui,sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y,max)};
  ctx.fillStyle='#0c1320';ctx.fillRect(0,0,640,480);
  line(get('#cofClockTime'),20,48,40);line(get('#cofClockDate'),20,72,15);line(get('.cof-sync'),20,92,12,get('.cof-sync').startsWith('SHOA ·')?'#39c889':'#fbbf24');
  line(get('.cof-weather-now'),620,43,30,'#edf3fb','right',250);line('Santiago de Chile',620,64,14,'#fcd34d','right',250);
  line('Mín. '+get('.cof-weather-min')+'  Máx. '+get('.cof-weather-max'),620,83,13,'#edf3fb','right',260);
  const icon=root.querySelector('.cof-weather-icon');
  if(icon?.complete&&icon.naturalWidth>0)ctx.drawImage(icon,375,24,38,38);
  const weather=root.querySelector('.cof-weather-condition');
  const source=weather?.dataset.source;
  line((weather?.textContent??'')+(source==='SACLIM'?' · DMC':source==='Open-Meteo'?' · estim. Open-Meteo':''),620,101,12,'#edf3fb','right',270);
  line('MODO COF',320,127,19,'#7dd3fc','center');
  root.querySelectorAll('section[data-unit]').forEach((section,i)=>{
   const y=150+i*157,c=section.querySelector('.cof-count'),urgent=c?.classList.contains('cof-imminent'),soon=c?.classList.contains('cof-soon');
   const alert=urgent?(section.style.getPropertyValue('--cof-alert-phase')||'#fbbf24'):soon?'#fbbf24':null;
   const dayColor=({'0':'#c5faff','1':'#ffff99','2':'#ffcc99'})[section.dataset.dayKind]||'#edf3fb';
   ctx.fillStyle='#26344a';ctx.fillRect(20,y-8,600,1);
   line(i===0?'U4':'U14 / U15',20,y+20,22,'#fb923c');line(c?.textContent||'',620,y+20,28,alert||'#edf3fb','right',250);
   line(get('.cof-current',section),20,y+45,18,dayColor);line(get('.cof-range',section),20,y+66,15,'#b6c5d8');
   line('Próximas:',20,y+88,13,'#c4b5fd');
   const next=section.querySelector('.cof-next');const lines=next?.children.length?Array.from(next.children).map(e=>e.textContent):get('.cof-next',section).split('\\n');
   lines.slice(0,2).forEach((v,j)=>line(v,20,y+109+j*20,15,j?'#c4b5fd':(alert||'#6ee7b7')));
  });
 };
 let stream;try{draw();stream=canvas.captureStream(5)}catch(e){toast('PiP COF: '+e.message);return;}
 const video=document.createElement('video');video.muted=true;video.playsInline=true;video.autoplay=true;video.srcObject=stream;video.style.cssText='position:fixed;bottom:0;left:0;width:2px;height:2px;opacity:.01;pointer-events:none';document.body.append(video);
 pipComposite={cof:true,video,stream,timer:setInterval(draw,200)};document.body.classList.add('cof-pip-active');document.querySelectorAll('.cof-pip-option').forEach(b=>{b.dataset.icon='pip-exit';b.textContent='Cerrar PiP COF'});
 video.addEventListener('leavepictureinpicture',()=>{if(pipComposite?.video===video)stopCompositePip()});
 video.addEventListener('webkitpresentationmodechanged',()=>{if(video.webkitPresentationMode==='inline'&&pipComposite?.video===video)stopCompositePip()});
 try{await video.play();if(pipComposite?.video!==video)return;await openVideoPip(video)}catch(e){if(pipComposite?.video===video)stopCompositePip();toast('PiP COF: '+e.message)}
 }finally{cofPipBusy=false;}
}
window.addEventListener('pagehide',()=>{if(pipComposite?.cof)stopCompositePip()});
document.addEventListener('click',e=>{if(e.target.closest('.cof-pip-btn,.cof-pip-option'))openCofPip()});
async function combinedPip(){
 if(pipComposite){const p=pipComposite;try{if(document.pictureInPictureElement===p.video)await document.exitPictureInPicture();else if(p.video.webkitPresentationMode==='picture-in-picture')p.video.webkitSetPresentationMode('inline')}catch{}stopCompositePip();return;}
 let d=document.querySelector('#pipPicker');if(d)d.remove();
 d=document.createElement('dialog');d.id='pipPicker';d.className='dialog';d.setAttribute('aria-labelledby','pipPickerTitle');d.setAttribute('aria-describedby','pipPickerNote');
 const heading=document.createElement('h2');heading.id='pipPickerTitle';heading.textContent='Seleccionar fuentes PiP';d.append(heading);
 const note=document.createElement('p');note.id='pipPickerNote';note.textContent='Selecciona una fuente para PiP nativo o varias compatibles para combinar.';d.append(note);
 const choices=[];
 for(const s of streams){
  const v=players.get(s.id)?.video, compatible=canCompose(v),native=!!v&&v.readyState>=2&&pipSupported(v);
  const label=document.createElement('label');label.style.cssText='display:flex;align-items:center;gap:8px;padding:8px 0';
  const input=document.createElement('input');input.type='checkbox';input.checked=compatible;input.disabled=!compatible&&!native&&!externalPip(s);
  const text=document.createElement('span');text.textContent=s.name+' · '+(compatible?'Combinable':native?'Solo PiP individual':v?'No disponible':externalPip(s)?'PiP desde el reproductor':'No disponible');
  label.append(input,text);d.append(label);choices.push({s,input,compatible,native});
 }
 const go=document.createElement('button');go.className='button primary';go.textContent='Abrir PiP';
 const cancel=document.createElement('button');cancel.className='button secondary';cancel.textContent='Cancelar';cancel.onclick=()=>d.close();
 d.append(go,cancel);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});
 go.onclick=()=>{const selected=choices.filter(x=>x.input.checked);if(!selected.length){toast('Selecciona una fuente disponible');return;}if(selected.length>1&&selected.some(x=>!x.compatible)){toast('Selecciona una sola fuente nativa o varias fuentes combinables');return;}d.close();if(selected.length===1)panelPip(selected[0].s);else startCompositePip(selected.map(x=>x.s));};
 manageDialogFocus(d);d.showModal();
}
async function startCompositePip(selected){
 const sources=selected.filter(s=>canCompose(players.get(s.id)?.video));
 if(sources.length<2){if(sources.length)panelPip(sources[0]);else toast('No hay fuentes combinables activas');return;}
 const canvas=document.createElement('canvas');const cols=sources.length>4?3:2,rows=Math.ceil(sources.length/cols),w=480,h=270;canvas.width=cols*w;canvas.height=rows*h;
 if(!canvas.captureStream){toast('PiP combinado no compatible con este navegador');return;}
 const ctx=canvas.getContext('2d'),blocked=new WeakSet(),scratch=document.createElement('canvas');scratch.width=w;scratch.height=h;
 const draw=()=>{ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);sources.forEach((s,i)=>{const v=players.get(s.id)?.video;const row=Math.floor(i/cols),count=Math.min(cols,sources.length-row*cols),x=(cols-count)*w/2+(i%cols)*w,y=row*h;if(!v||v.readyState<2||!v.videoWidth||blocked.has(v))return;try{scratch.width=w;const sc=scratch.getContext('2d');const k=Math.min(w/v.videoWidth,h/v.videoHeight);sc.drawImage(v,(w-v.videoWidth*k)/2,(h-v.videoHeight*k)/2,v.videoWidth*k,v.videoHeight*k);sc.getImageData(0,0,1,1);ctx.drawImage(scratch,x,y)}catch{blocked.add(v);toast('PiP: fuente excluida por restricciones de captura')}})};
 let stream;try{draw();stream=canvas.captureStream(15)}catch(e){toast('PiP combinado no disponible: '+e.message);return;}
 const video=document.createElement('video');video.muted=true;video.playsInline=true;video.autoplay=true;video.srcObject=stream;video.style.cssText='position:fixed;bottom:0;left:0;width:2px;height:2px;opacity:0.01;pointer-events:none';document.body.append(video);
 pipComposite={video,stream,timer:setInterval(draw,67)};
 video.addEventListener('leavepictureinpicture',()=>{if(pipComposite?.video===video)stopCompositePip()},{once:true});
 video.addEventListener('webkitpresentationmodechanged',()=>{if(video.webkitPresentationMode==='inline'&&pipComposite?.video===video)stopCompositePip()});
 try{await video.play();await openVideoPip(video);toast('PiP: '+sources.length+' fuentes, sin audio')}catch(e){stopCompositePip();toast('PiP combinado no disponible: '+e.message)}
}

function maximize(card){const was=card.classList.contains('full');card.classList.toggle('full',!was);card.classList.toggle('maximized',!was);if(!was)card.scrollIntoView({behavior:'smooth',block:'center'});else card.classList.remove('maximized')}
function changeSource(s){const next=prompt('Pega la nueva URL de YouTube, Twitch, Kick o M3U8:',s.url);if(!next)return;if(!/^https?:\/\//i.test(next)){toast('URL no válida');return}destroyPlayer(s.id);if(s.url!==next.trim())delete s.sourceType;s.url=next.trim();delete s.capture;delete s.crop;invalidateCard(s.id);save();render()}

function waitForIceGatheringComplete(pc,timeout=10000){
 return new Promise(resolve=>{
  let finished=false;
  const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve()};
  const check=()=>{if(pc.iceGatheringState==='complete')finish()};
  const timer=setTimeout(finish,timeout);
  pc.addEventListener('icegatheringstatechange',check);
  check();
 });
}
async function startWhep(s,video,state,entry){
 if(!window.RTCPeerConnection)throw new Error('Este navegador no admite WebRTC');
 const endpoint=new URL(s.url);
 const iceResponse=await fetch(new URL('/api/stream/ice',endpoint.origin),{cache:'no-store'});
 if(!iceResponse.ok)throw new Error('No se pudo obtener la configuración ICE (HTTP '+iceResponse.status+')');
 const iceConfig=await iceResponse.json();
 if(players.get(s.id)!==entry)return;
 const pc=new RTCPeerConnection({iceServers:Array.isArray(iceConfig.iceServers)?iceConfig.iceServers:[]});
 entry.peerConnection=pc;
 pc.addTransceiver('video',{direction:'recvonly'});
 pc.addTransceiver('audio',{direction:'recvonly'});
 pc.ontrack=event=>{
  if(players.get(s.id)!==entry)return;
  if(event.streams&&event.streams[0])video.srcObject=event.streams[0];
  else{
   if(!video.srcObject)video.srcObject=new MediaStream();
   video.srcObject.addTrack(event.track);
  }
  video.play().catch(()=>{});
 };
 pc.onconnectionstatechange=()=>{
  if(players.get(s.id)!==entry)return;
  if(pc.connectionState==='connected')setPanelStatus(state,'● CONECTADO · ESPERANDO VIDEO','waiting');
  else if(pc.connectionState==='failed'||pc.connectionState==='disconnected')setPanelStatus(state,'● DESCONECTADO','disconnected');
 };
 const offer=await pc.createOffer();
 await pc.setLocalDescription(offer);
 await waitForIceGatheringComplete(pc);
 if(players.get(s.id)!==entry){pc.close();return}
 const response=await fetch(endpoint.href,{
  method:'POST',
  headers:{'Content-Type':'application/sdp','Accept':'application/sdp'},
  body:pc.localDescription.sdp,
  cache:'no-store'
 });
 if(!response.ok){
  const detail=(await response.text().catch(()=>'' )).slice(0,180);
  throw new Error('El servidor WHEP respondió HTTP '+response.status+(detail?' · '+detail:''));
 }
 const answer=await response.text();
 const location=response.headers.get('Location');
 if(location){
  const sessionUrl=new URL(location,endpoint.origin);
  sessionUrl.protocol=endpoint.protocol;
  sessionUrl.host=endpoint.host;
  entry.whepSessionUrl=sessionUrl.href;
 }
 if(players.get(s.id)!==entry){
  if(entry.whepSessionUrl)fetch(entry.whepSessionUrl,{method:'DELETE',keepalive:true}).catch(()=>{});
  pc.close();return;
 }
 await pc.setRemoteDescription({type:'answer',sdp:answer});
 if(players.get(s.id)!==entry)return;
 setPanelStatus(state,'● CONECTADO · ESPERANDO VIDEO','waiting');
}

function setPanelStatus(state,text,status){if(!state)return;state.textContent=text;state.classList.remove('status-live','status-connecting','status-waiting','status-recovering','status-error','status-disconnected');if(status)state.classList.add('status-'+status)}
function trackVideoState(video,state,pid){
 const active=()=>video.isConnected&&players.get(pid)?.video===video;
 let hasPlayed=false;
 video.addEventListener('playing',()=>{if(!active())return;hasPlayed=true;setPanelStatus(state,'● EN VIVO','live')});
 const buffering=()=>{if(active())setPanelStatus(state,hasPlayed?'● RECUPERANDO SEÑAL':'● CONECTANDO',hasPlayed?'recovering':'connecting')};
 video.addEventListener('waiting',buffering);video.addEventListener('stalled',buffering);
 video.addEventListener('error',()=>{if(active())setPanelStatus(state,'● ERROR DE FUENTE','error')});
}
function startWhepWatchdog(s,entry){
 let lastFrames=null,lastTime=null,lastProgress=Date.now(),busy=false;
 entry.watchdogTimer=setInterval(async()=>{
  if(busy||players.get(s.id)!==entry)return;
  busy=true;
  try{
   const video=entry.video,pc=entry.peerConnection;
   if(entry.hasPlayed&&video.paused&&!entry.whepError&&pc?.connectionState==='connected'){lastProgress=Date.now();return;}
   let frames=null;
   try{const stats=await pc?.getStats();stats?.forEach(report=>{if(report.type==='inbound-rtp'&&(report.kind==='video'||report.mediaType==='video')&&Number.isFinite(report.framesDecoded))frames=(frames??0)+report.framesDecoded;});}catch{}
   if(players.get(s.id)!==entry)return;
   const now=Date.now(),current=video.currentTime;
   if(!entry.whepError&&pc?.connectionState!=='failed'&&pc?.connectionState!=='disconnected'&&((frames!==null&&(lastFrames===null||frames>lastFrames))||(frames===null&&video.readyState>=2&&lastTime!==null&&current>lastTime+0.15)))lastProgress=now;
   lastFrames=frames;lastTime=current;
   if(now-lastProgress<30000)return;
   const card=dashboard.querySelector('[data-id="'+s.id+'"]'),wrap=card?.querySelector('.player-wrap');
   if(!wrap)return;
   startPlayer(s,wrap,card);
   toast('Reconectando Ledrium: '+s.name);
  }finally{busy=false;}
 },5000);
}
function startVideoWatchdog(entry,state){
 let lastTime=entry.video.currentTime||0,stalledSince=0,recoveryAt=0;
 entry.watchdogTimer=setInterval(()=>{
  const video=entry.video;if(!video||players.get(entry.id)!==entry)return;
  if(video.ended||video.paused){stalledSince=0;lastTime=video.currentTime||0;return;}
  const current=video.currentTime||0;
  if(video.readyState>=2&&current>lastTime+0.15){lastTime=current;stalledSince=0;return;}
  if(!stalledSince)stalledSince=Date.now();
  if(Date.now()-stalledSince<18000||Date.now()-recoveryAt<20000)return;
  recoveryAt=Date.now();stalledSince=0;
  setPanelStatus(state,'● RECUPERANDO SEÑAL','recovering');
  if(entry.hls){try{if(video.readyState<2)entry.hls.startLoad();else if(!entry.mediaRecoveryTried){entry.mediaRecoveryTried=true;entry.hls.recoverMediaError();}}catch{}}
  else if(entry.mpegts){try{entry.mpegts.unload();entry.mpegts.load();entry.mpegts.play().catch(()=>{});}catch{}}
  else video.play().catch(()=>{});
 },5000);
}

const IPTV_PROXY_BASE='https://multivista-ledrium-proxy.onrender.com';
const IPTV_MODE_STORE='multivista-iptv-routes-v1';
function getIptvRouteMemory(){try{return JSON.parse(localStorage.getItem(IPTV_MODE_STORE)||'{}')}catch{return {}}}
function rememberIptvMode(url,mode){const data=getIptvRouteMemory();data[url]=mode;try{localStorage.setItem(IPTV_MODE_STORE,JSON.stringify(data))}catch{}}
function getIptvProxyUrl(url){return IPTV_PROXY_BASE+'/iptv?url='+encodeURIComponent(url)}
// Scale the crop in source pixels, not to the shape of the panel.
function applyCaptureCrop(s,video){
 const frame=video.parentElement;
 if(!frame?.classList.contains('capture-frame'))return;
 const c=s.crop;
 const valid=c&&[c.x,c.y,c.w,c.h].every(Number.isFinite)&&c.w>0&&c.h>0&&c.x>=0&&c.y>=0&&c.x+c.w<=1.000001&&c.y+c.h<=1.000001;
 if(!valid||!video.videoWidth||!video.videoHeight){
  frame.style.width=frame.style.height='100%';
  for(const key of ['width','height','left','top','right','bottom','object-fit'])video.style.removeProperty(key);
  return;
 }
 const ratio=(video.videoWidth*c.w)/(video.videoHeight*c.h);
 frame.style.width='min(100cqw, '+(100*ratio)+'cqh)';
 frame.style.height='min(100cqh, '+(100/ratio)+'cqw)';
 video.style.setProperty('width',(100/c.w)+'%','important');
 video.style.setProperty('height',(100/c.h)+'%','important');
 video.style.setProperty('left',(-100*c.x/c.w)+'%','important');
 video.style.setProperty('top',(-100*c.y/c.h)+'%','important');
 video.style.setProperty('object-fit','contain','important');
 video.style.right='auto';video.style.bottom='auto';
}
function openCaptureCrop(s){
 const video=players.get(s.id)?.video;
 if(!video?.videoWidth){toast('Inicia la captura antes de recortar');return;}
 const dialog=document.createElement('dialog');dialog.className='dialog';dialog.setAttribute('aria-labelledby','captureCropTitle');dialog.setAttribute('aria-describedby','captureCropHint');dialog.style.width='min(850px,94vw)';
 const title=document.createElement('h2');title.id='captureCropTitle';title.textContent='Seleccionar área de captura';
 const hint=document.createElement('p');hint.id='captureCropHint';hint.textContent='Arrastra sobre la imagen o usa las flechas para mover la selección. Mayús + flechas cambia su tamaño.';
 const stage=document.createElement('div');stage.style.cssText='position:relative;width:100%;margin:12px auto;touch-action:none;overflow:hidden;cursor:crosshair';stage.style.maxWidth=(55*video.videoWidth/video.videoHeight)+'vh';stage.tabIndex=0;stage.setAttribute('role','group');stage.setAttribute('aria-label','Área seleccionada');stage.setAttribute('aria-describedby','captureCropHint');
 const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;canvas.style.cssText='display:block;width:100%;height:auto';
 canvas.getContext('2d').drawImage(video,0,0);
 const selection=document.createElement('div');selection.style.cssText='position:absolute;border:2px dashed #39c889;box-shadow:0 0 0 9999px #0008;pointer-events:none;box-sizing:border-box';
 stage.append(canvas,selection);
 const dimensions=document.createElement('p');dimensions.setAttribute('role','status');
 let crop=s.crop?{...s.crop}:{x:0,y:0,w:1,h:1},anchor=null;
 const draw=()=>{Object.assign(selection.style,{left:crop.x*100+'%',top:crop.y*100+'%',width:crop.w*100+'%',height:crop.h*100+'%'});dimensions.textContent='Área: '+Math.round(crop.w*100)+' % × '+Math.round(crop.h*100)+' % · Posición: '+Math.round(crop.x*100)+' %, '+Math.round(crop.y*100)+' %'};
 const point=e=>{const b=stage.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),y:Math.max(0,Math.min(1,(e.clientY-b.top)/b.height))}};
 stage.addEventListener('keydown',e=>{
  const delta={ArrowLeft:[-0.02,0],ArrowRight:[0.02,0],ArrowUp:[0,-0.02],ArrowDown:[0,0.02]}[e.key];
  if(!delta)return;e.preventDefault();const [dx,dy]=delta;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  if(e.shiftKey){crop.w=clamp(crop.w+dx,.03,1-crop.x);crop.h=clamp(crop.h+dy,.03,1-crop.y);}
  else{crop.x=clamp(crop.x+dx,0,1-crop.w);crop.y=clamp(crop.y+dy,0,1-crop.h);}
  draw();
 });
 stage.onpointerdown=e=>{anchor=point(e);stage.setPointerCapture(e.pointerId)};
 stage.onpointermove=e=>{if(!anchor)return;const p=point(e);crop={x:Math.min(anchor.x,p.x),y:Math.min(anchor.y,p.y),w:Math.abs(p.x-anchor.x),h:Math.abs(p.y-anchor.y)};draw()};
 stage.onpointerup=stage.onpointercancel=()=>{anchor=null};
 const actions=document.createElement('div');actions.className='dialog-actions';
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='button secondary';b.textContent=label;b.onclick=fn;actions.append(b)};
 button('Cancelar',()=>dialog.close());
 button('Restablecer',()=>{delete s.crop;applyCaptureCrop(s,video);save();dialog.close()});
 button('Aplicar recorte',()=>{if(crop.w<0.03||crop.h<0.03){toast('Selecciona un área mayor');return;}s.crop=crop;applyCaptureCrop(s,video);save();dialog.close()});
 dialog.append(title,hint,stage,dimensions,actions);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});draw();manageDialogFocus(dialog);dialog.showModal();
}
function attachCaptureStream(s,wrap,state,card,stream){
 const video=document.createElement('video');
 video.autoplay=true;video.playsInline=true;video.controls=true;video.muted=s.muted;
 const surface=document.createElement('div'),frame=document.createElement('div');
 surface.className='capture-surface';frame.className='capture-frame';
 surface.append(frame);frame.append(video);wrap.replaceChildren(surface);
 const updateCrop=()=>applyCaptureCrop(s,video);
 video.addEventListener('loadedmetadata',updateCrop);
 video.addEventListener('resize',updateCrop);
 video.srcObject=stream;updateCrop();
 const entry={video,captureStream:stream};players.set(s.id,entry);
 video.play().catch(()=>{});
 // Vigila el elemento de reproducción y lo reanuda si el navegador lo pausa,
 // sin reiniciar getDisplayMedia ni volver a solicitar permisos.
 entry.captureWatchTimer=setInterval(()=>{
  const active=stream.getVideoTracks().some(track=>track.readyState==='live');
  if(!active)return;
  if(video.paused){
   video.play().then(()=>setPanelStatus(state,'● CAPTURANDO VENTANA / PANTALLA','live')).catch(()=>setPanelStatus(state,'● CAPTURA EN ESPERA DEL NAVEGADOR','recovering'));
  }
 },2500);
 stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{
  if(players.get(s.id)!==entry)return;
  if(entry.captureWatchTimer)clearInterval(entry.captureWatchTimer);
  players.delete(s.id);video.srcObject=null;
  setPanelStatus(state,'● CAPTURA FINALIZADA','disconnected');
  toast('La captura de '+s.name+' ha finalizado');
 }));
 video.addEventListener('volumechange',()=>{const muted=video.muted;if(s.muted!==muted){s.muted=muted;save();updateMuteButton(s,card)}});
 setPanelStatus(state,'● CAPTURANDO VENTANA / PANTALLA','live');
}
async function addCapturePanel(){
 if(streams.length>=6){toast('Máximo de 6 paneles. Libera uno antes de capturar.');return;}
 if(!navigator.mediaDevices?.getDisplayMedia){toast('La captura requiere Chrome o Edge y una conexión HTTPS');return;}
 try{
  const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
  if(streams.length>=6){stream.getTracks().forEach(track=>track.stop());toast('Máximo de 6 paneles. Libera uno antes de capturar.');return;}
  const item={id:id(),name:'Captura de pantalla',url:'https://multivista.local/capture',capture:true,size:'medium',tall:false,muted:false};
  streams.push(item);save();render();
  const card=dashboard.querySelector('[data-id="'+item.id+'"]'),wrap=card?.querySelector('.player-wrap');
  if(card&&wrap)attachCaptureStream(item,wrap,card.querySelector('.panel-state'),card,stream);
 }catch(error){if(error.name!=='NotAllowedError')toast('Error de captura: '+error.message);}
}
function startPlayer(s,wrap,card,options={}){
 destroyPlayer(s.id);
 wrap.innerHTML='';
 const state=card.querySelector('.panel-state');
 setPanelStatus(state,'● CONECTANDO','connecting');
 if(s.capture){
  const captureStream=options.captureStream;
  if(captureStream){attachCaptureStream(s,wrap,state,card,captureStream);return;}
  if(!navigator.mediaDevices?.getDisplayMedia){setPanelStatus(state,'● CAPTURA NO DISPONIBLE','error');toast('Usa Chrome o Edge en una conexión HTTPS para capturar ventanas');return;}
  const pending={id:s.id};players.set(s.id,pending);
  navigator.mediaDevices.getDisplayMedia({video:true,audio:true}).then(stream=>{
   if(players.get(s.id)!==pending||!card.isConnected){stream.getTracks().forEach(track=>track.stop());return;}
   attachCaptureStream(s,wrap,state,card,stream);
  }).catch(error=>{if(players.get(s.id)!==pending)return;players.delete(s.id);if(error.name!=='NotAllowedError')toast('No se pudo iniciar la captura: '+error.message);setPanelStatus(state,'● CAPTURA CANCELADA','disconnected')});
  return;
 }
 const kind=classify(s.url,s.sourceType);
 if(kind==='twitch'||kind==='kick'){
  const source=socialSource(s.url);
  const entry={id:s.id,social:kind};players.set(s.id,entry);
  const frame=document.createElement('iframe');
  frame.title=kind+' · '+source.channel;
  frame.allow='autoplay; fullscreen; picture-in-picture';frame.allowFullscreen=true;
  frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0';
  const currentState=()=>dashboard.querySelector('[data-id="'+s.id+'"] .panel-state');
  if(kind==='kick'){
   frame.src='https://player.kick.com/'+encodeURIComponent(source.channel)+'?autoplay=true&muted='+String(s.muted);
   frame.addEventListener('load',()=>{if(players.get(s.id)===entry)setPanelStatus(currentState(),'● KICK · REPRODUCTOR','waiting')});
   wrap.append(frame);return;
  }
  const host=document.createElement('div');host.id='twitch-'+s.id;host.style.cssText='position:absolute;inset:0';wrap.append(host);
  const create=()=>{
   if(players.get(s.id)!==entry||!host.isConnected)return;
   try{
    const player=new Twitch.Player(host.id,{channel:source.channel,parent:[location.hostname],width:'100%',height:'100%',autoplay:true,muted:s.muted});
    entry.player=player;
    const status=(label,mode)=>{if(players.get(s.id)===entry)setPanelStatus(currentState(),label,mode)};
    player.addEventListener(Twitch.Player.READY,()=>{if(players.get(s.id)!==entry)return;permitExternalPip(host.querySelector('iframe')||document.getElementById(host.id)?.querySelector('iframe'));player.setMuted(s.muted);status('● TWITCH · CONECTADO','waiting')});
    player.addEventListener(Twitch.Player.PLAYING,()=>status('● EN VIVO','live'));
    player.addEventListener(Twitch.Player.OFFLINE,()=>status('● SIN DIRECTO','waiting'));
    player.addEventListener(Twitch.Player.ONLINE,()=>status('● DIRECTO DISPONIBLE','connecting'));
   }catch(error){console.warn(error);setPanelStatus(currentState(),'● ERROR TWITCH','error')}
  };
  if(window.Twitch?.Player)create();else{
   if(!window.multivistaTwitchLoader)window.multivistaTwitchLoader=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://player.twitch.tv/js/embed/v1.js';script.onload=resolve;script.onerror=()=>{script.remove();reject(new Error('Twitch SDK no disponible'))};document.head.append(script)}).catch(error=>{window.multivistaTwitchLoader=null;throw error});
   window.multivistaTwitchLoader.then(create).catch(()=>{if(players.get(s.id)===entry)setPanelStatus(currentState(),'● ERROR TWITCH','error')});
  }
  return;
 }
 if(kind==='youtube'){
  const dynamic=liveHandle(s.url);
  if(dynamic&&!options.resolvedId){const entry={id:s.id,waitOnly:options.waitOnly};players.set(s.id,entry);setPanelStatus(state,options.waitOnly?'● SIN DIRECTO · ESPERANDO':'● BUSCANDO DIRECTO','waiting');watchLive(s,entry);return;}
  const host=document.createElement('div');host.id='yt-'+s.id;host.style.cssText='position:absolute;inset:0';wrap.append(host);
  const entry={id:s.id,player:null,watchdogTimer:null};
  players.set(s.id,entry);
  if(dynamic){entry.liveId=options.resolvedId;watchLive(s,entry);}
  let lastTime=null,stalledSince=0;
  const create=()=>{
   if(players.get(s.id)!==entry||!host.isConnected||entry.player)return;
   entry.player=new YT.Player(host.id,{videoId:options.resolvedId||youtubeId(s.url),width:'100%',height:'100%',playerVars:{autoplay:1,controls:1,playsinline:1,rel:0,modestbranding:1},events:{
    onReady:e=>{
     if(players.get(s.id)!==entry)return;
     permitExternalPip(e.target.getIframe?.());if(s.muted)e.target.mute();else e.target.unMute();
     setPanelStatus(state,'● CONECTADO · ESPERANDO VIDEO','waiting');
     entry.watchdogTimer=setInterval(()=>{
      if(players.get(s.id)!==entry)return;
      try{
       const mode=e.target.getPlayerState(),current=e.target.getCurrentTime();
       if(mode!==1&&mode!==3){lastTime=null;stalledSince=0;return;}
       if(!Number.isFinite(current))return;
       if(lastTime===null||Math.abs(current-lastTime)>0.15){lastTime=current;stalledSince=0;return;}
       if(!stalledSince)stalledSince=Date.now();
       if(Date.now()-stalledSince<30000)return;
       const activeCard=dashboard.querySelector('[data-id="'+s.id+'"]'),activeWrap=activeCard?.querySelector('.player-wrap');
       if(!activeWrap)return;
       startPlayer(s,activeWrap,activeCard);
       toast('Recuperando señal de '+s.name);
      }catch(error){console.warn('[Multivista] YouTube watchdog:',error);}
     },5000);
    },
    onStateChange:e=>{if(players.get(s.id)!==entry)return;setPanelStatus(state,e.data===1?'● EN VIVO / REPRODUCIENDO':e.data===3?'● CARGANDO':e.data===0?'● FINALIZADO':'● YOUTUBE',e.data===1?'live':e.data===3?'connecting':'waiting');if(e.data===1)entry.liveFailed=false;if(e.data===0)entry.livePoll?.()},
    onError:()=>{if(players.get(s.id)!==entry)return;setPanelStatus(state,'● NO DISPONIBLE','error');entry.livePoll?.();toast('YouTube no permite reproducir este vídeo incrustado')}
   }});
  };
  if(window.YT?.Player)create();else{
   const previous=window.onYouTubeIframeAPIReady;
   window.onYouTubeIframeAPIReady=()=>{try{previous?.()}finally{create()}};
  }
  return;
 }
 if(kind==='whep'){
  const video=document.createElement('video');video.controls=true;video.autoplay=true;video.playsInline=true;video.muted=s.muted;trackVideoState(video,state,s.id);wrap.append(video);
  const entry={id:s.id,video};players.set(s.id,entry);video.addEventListener('playing',()=>{entry.hasPlayed=true});startWhepWatchdog(s,entry);
  video.addEventListener('volumechange',()=>{const nowMuted=video.muted;if(s.muted!==nowMuted){s.muted=nowMuted;save();updateMuteButton(s,card)}});
  startWhep(s,video,state,entry).catch(error=>{if(players.get(s.id)===entry){entry.whepError=true;entry.peerConnection?.close();setPanelStatus(state,'● ERROR WHEP · REINTENTO AUTOMÁTICO','recovering')}});
  return;
 }
 const useProxy=options.useProxy===true;
 const sourceUrl=useProxy?getIptvProxyUrl(s.url):s.url;
 const video=document.createElement('video');
 video.controls=true;video.autoplay=true;video.playsInline=true;video.muted=s.muted;
 trackVideoState(video,state,s.id);wrap.append(video);
 const entry={id:s.id,video,mode:useProxy?'proxy':'direct',fallbackTimer:null,fallbackStarted:false};
 players.set(s.id,entry);startVideoWatchdog(entry,state);
 const cleanupTimer=()=>{if(entry.fallbackTimer){clearTimeout(entry.fallbackTimer);entry.fallbackTimer=null}};
 const fallback=(reason)=>{
  if(useProxy||entry.fallbackStarted||players.get(s.id)!==entry)return;
  entry.fallbackStarted=true;cleanupTimer();
  rememberIptvMode(s.url,'proxy');
  toast('La conexión directa falló. Probando proxy para '+s.name+'…');
  setPanelStatus(state,'● REINTENTANDO POR PROXY','recovering');
  startPlayer(s,wrap,card,{useProxy:true});
 };
 video.addEventListener('playing',()=>{if(players.get(s.id)!==entry)return;cleanupTimer();rememberIptvMode(s.url,useProxy?'proxy':'direct');if(useProxy)setPanelStatus(state,'● EN VIVO · PROXY','live')});
 video.addEventListener('volumechange',()=>{const nowMuted=video.muted;if(s.muted!==nowMuted){s.muted=nowMuted;save();updateMuteButton(s,card)}});
 video.addEventListener('loadedmetadata',()=>{if(players.get(s.id)===entry)setPanelStatus(state,useProxy?'● PROXY · METADATOS OK':'● CONECTADO · ESPERANDO VIDEO','waiting')},{once:true});
 video.addEventListener('error',()=>{if(players.get(s.id)!==entry)return;if(!useProxy)fallback('video element error');else setPanelStatus(state,'● ERROR DE FUENTE / PROXY','error')});
 if(!useProxy){
  const remembered=getIptvRouteMemory()[s.url]==='proxy';
  entry.fallbackTimer=setTimeout(()=>fallback('timeout'),remembered?6500:12000);
 }
 if(kind==='mpegts'&&window.mpegts?.isSupported()){
  const player=mpegts.createPlayer({type:'mpegts',url:sourceUrl,isLive:true});
  player.attachMediaElement(video);player.load();player.play().catch(()=>{});
  entry.mpegts=player;
  if(player.on&&window.mpegts.Events?.ERROR)player.on(window.mpegts.Events.ERROR,()=>fallback('mpegts network error'));
  setPanelStatus(state,useProxy?'● CONECTANDO POR PROXY':'● CONECTANDO','connecting');
 }else if(kind==='mpegts'){
  setPanelStatus(state,'● NO COMPATIBLE','error');toast('Este navegador no admite reproducción MPEG-TS');
 }else if(kind==='hls'){
  if(video.canPlayType('application/vnd.apple.mpegurl'))video.src=sourceUrl;
  else if(window.Hls?.isSupported()){
   const hls=new Hls({enableWorker:true,capLevelToPlayerSize:true});
   entry.hls=hls;hls.loadSource(sourceUrl);hls.attachMedia(video);
   hls.on(Hls.Events.MANIFEST_PARSED,()=>{video.play().catch(()=>{})});
   hls.on(Hls.Events.ERROR,(_,data)=>{
    if(players.get(s.id)!==entry||!data.fatal)return;
    const networkFailure=data.type===Hls.ErrorTypes.NETWORK_ERROR||/manifestLoad|levelLoad|fragLoad|keyLoad|subtitleTrackLoad|audioTrackLoad/i.test(data.details||'');
    if(networkFailure&&!useProxy){fallback(data.details||'hls network error');return}
    if(data.type===Hls.ErrorTypes.MEDIA_ERROR&&!entry.mediaRecoveryTried){
     entry.mediaRecoveryTried=true;try{hls.recoverMediaError();return}catch{}
    }
    setPanelStatus(state,useProxy?'● ERROR DE FUENTE / PROXY':'● ERROR DE FUENTE','error');
    if(useProxy)toast('La fuente también falló mediante proxy: '+s.name);
   });
  }else{
   setPanelStatus(state,'● NO COMPATIBLE','error');toast('Este navegador no admite HLS');
  }
 }else{
  video.src=sourceUrl;
 }
 video.play().catch(()=>{});
 if(useProxy)setPanelStatus(state,'● CONECTANDO POR PROXY','connecting');
}


function isHlsManifest(content){
 return content.split(/[\r\n]+/).some(line=>/^#EXT-X-(?:TARGETDURATION|MEDIA-SEQUENCE|STREAM-INF|I-FRAME-STREAM-INF|ENDLIST|PLAYLIST-TYPE|VERSION|MEDIA|MAP)(?::|$)/i.test(line.trim()));
}
async function importRemotePlaylist(presetUrl){
 const raw=presetUrl||prompt('Pega una URL de Twitch, Kick, YouTube o lista M3U/M3U8:');
 if(!raw)return;
 let url;
 try{
  url=new URL(String(raw ?? '').trim());
  if(!/^https?:$/.test(url.protocol))throw new Error('La dirección debe comenzar con http:// o https://');
 }catch(err){toast(err.message||'URL no válida');return}
 if(socialSource(url.href)||youtubeId(url.href)||liveHandle(url.href)){
  const info=document.querySelector('#playlistInfo');info.hidden=true;
  const source=socialSource(url.href);const channel={name:source?source.channel:'YouTube',url:url.href};
  if(streams.length>=6){askPanelToReplace(channel);return;}
  addStream(channel.name,channel.url);
  const added=streams[streams.length-1];if(!source&&added){const card=dashboard.querySelector('[data-id="'+added.id+'"]');if(card)startPlayer(added,card.querySelector('.player-wrap'),card);}
  return;
 }
 if(streams.length>=6){toast('Ya tienes 6 paneles. Elimina uno antes de importar.');return}
 const info=document.querySelector('#playlistInfo');
 const showError=message=>{
  info.hidden=false;info.textContent=message;toast(message);
 };
 function githubFileApi(u){
  if(u.hostname!=='raw.githubusercontent.com')return null;
  const p=u.pathname.split('/').filter(Boolean);
  if(p.length<4)return null;
  let branch,path;
  if(p[2]==='refs'&&p[3]==='heads'){branch=p[4];path=p.slice(5)}
  else{branch=p[2];path=p.slice(3)}
  if(!branch||!path.length)return null;
  return 'https://api.github.com/repos/'+p[0]+'/'+p[1]+'/contents/'+path.map(encodeURIComponent).join('/')+'?ref='+encodeURIComponent(branch);
 }
 async function fetchText(target){
  const response=await fetch(target,{cache:'no-store',headers:{'Accept':'application/vnd.github.raw, text/plain, */*'}});
  if(!response.ok)throw new Error('El servidor respondió HTTP '+response.status);
  return await response.text();
 }
 async function fetchGitHubApi(api){
  const response=await fetch(api,{cache:'no-store',headers:{'Accept':'application/vnd.github+json'}});
  if(!response.ok)throw new Error('GitHub API respondió HTTP '+response.status);
  const data=await response.json();
  if(typeof data.content!=='string')throw new Error('GitHub no entregó el contenido del archivo');
  const binary=atob(data.content.replace(/\s/g,''));
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
 }
 try{
  info.hidden=false;info.textContent='Conectando con la lista remota…';toast('Descargando lista…');
  let content,lastError;
  const api=githubFileApi(url);
  if(api){
   try{content=await fetchGitHubApi(api)}catch(err){lastError=err}
  }
  // M3U.CL no permite CORS desde el navegador: usar exclusivamente el proxy.
  // No hacer fallback directo, porque ocultaría el error real del proxy.
  if(url.hostname==='m3u.cl'||url.hostname.endsWith('.m3u.cl')){
   const proxyUrl=IPTV_PROXY_BASE+'/playlist?url='+encodeURIComponent(url.href);
   let response;
   try{
    response=await fetch(proxyUrl,{cache:'no-store'});
   }catch(err){
    throw new Error('No se pudo conectar con el proxy de listas ('+(err?.message||'error de red')+'). URL: '+proxyUrl);
   }
   const responseText=await response.text();
   if(!response.ok){
    throw new Error('Proxy de listas respondió HTTP '+response.status+': '+responseText.slice(0,300));
   }
   content=responseText;
  }else if(typeof content!=='string'){
   try{content=await fetchText(url.href)}catch(err){lastError=err}
  }
  if(typeof content!=='string')throw lastError||new Error('No se pudo descargar el archivo');
  content=content.replace(/^\uFEFF/,'').trim();
  if(!content.startsWith('#EXTM3U'))throw new Error('El archivo no comienza con #EXTM3U. Comprueba que el enlace apunte al archivo M3U y no a una página web.');
  // Fetches may finish after the user has opened other sources. Calculate the
  // free positions at commit time, not before the network request.
  const available=6-streams.length;
  if(available<=0){showError('Ya tienes 6 paneles. No se agregó ningún canal. Libera uno antes de importar.');return;}
  if(isHlsManifest(content)){
   // The URL of the manifest, not the URLs of its fragments or variants, is the source.
   addStream(url.pathname.split('/').pop()||'Transmisión HLS',url.href,'hls');
   info.textContent='Se detectó un manifiesto HLS individual. Se creó un panel; pulsa Reproducir para iniciar.';
   return;
  }
  const lines=content.split(/\r?\n/);
  const found=[];let name='';
  for(const rawLine of lines){
   const line=rawLine.trim();
   if(!line)continue;
   if(line.startsWith('#EXTINF')){
    const comma=line.indexOf(',');
    name=comma>=0?line.slice(comma+1).trim():'Canal '+(found.length+1);
    continue;
   }
   if(line.startsWith('#'))continue;
   try{
    const streamUrl=new URL(line,url.href);
    if(/^https?:$/.test(streamUrl.protocol)){
     found.push({name:name||'Canal '+(found.length+1),url:streamUrl.href});
     name='';
    }
   }catch{}
  }
  if(!found.length)throw new Error('La lista se descargó, pero no contiene enlaces HTTP/HTTPS reconocibles.');
  const selected=found.slice(0,available);
  for(const item of selected){
   streams.push({id:id(),name:item.name,url:item.url,size:'medium',tall:false,muted:true});
  }
  save();render();
  info.hidden=false;
  const remaining=found.length-selected.length;
  info.textContent='Importación correcta: '+found.length+(found.length===1?' canal detectado; ':' canales detectados; ')+selected.length+(selected.length===1?' panel creado. ':' paneles creados. ')+(remaining?(remaining===1?'Queda 1 canal':'Quedan '+remaining+' canales')+' por importar porque el máximo es 6.':'');
  toast(selected.length===1?'Se creó 1 panel':'Se crearon '+selected.length+' paneles');
 }catch(err){
  console.error('Multivista importRemotePlaylist:',err);
  showError('No se pudo importar la lista: '+(err?.message||'error desconocido'));
 }
}
function toggleDialog(){manageDialogFocus(dialog);document.querySelector('#streamName').value='';document.querySelector('#streamUrl').value='';if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','')}
document.querySelector('#remoteM3uBtn').onclick=()=>importRemotePlaylist();
let activeChannelListUrl='https://raw.githubusercontent.com/xDraker/TV_Chile_Grabable/refs/heads/main/TV%20Chile%20Grabable';
async function showRemoteChannels(rawUrl){
 activeChannelListUrl=rawUrl;
 const browser=document.querySelector('#channelBrowser'),list=document.querySelector('#channelList'),label=document.querySelector('#channelListCount');
 browser.hidden=false;list.innerHTML='<div class="channel-loading">Cargando canales…</div>';
 browser.scrollIntoView({behavior:'smooth',block:'start'});
 try{
  const refreshButton=document.querySelector('#refreshChannelsBtn');if(refreshButton)refreshButton.disabled=false;
  const u=new URL(rawUrl);
  let textContent='';
  if(u.hostname==='raw.githubusercontent.com'){
   const p=u.pathname.split('/').filter(Boolean).map(part=>decodeURIComponent(part));let branch,path;
   if(p[2]==='refs'&&p[3]==='heads'){branch=p[4];path=p.slice(5)}else{branch=p[2];path=p.slice(3)}
   if(p.length>=4&&branch&&path.length){
    const api='https://api.github.com/repos/'+p[0]+'/'+p[1]+'/contents/'+path.map(encodeURIComponent).join('/')+'?ref='+encodeURIComponent(branch);
    const response=await fetch(api,{headers:{'Accept':'application/vnd.github+json'},cache:'no-store'});
    if(!response.ok)throw new Error('GitHub respondió HTTP '+response.status);
    const data=await response.json();
    if(typeof data.content!=='string')throw new Error('GitHub no entregó el archivo M3U');
    const binary=atob(data.content.replace(/\s/g,''));
    textContent=new TextDecoder().decode(Uint8Array.from(binary,ch=>ch.charCodeAt(0)));
   }
  }
  if(!textContent){
   const response=await fetch(rawUrl,{cache:'no-store'});
   if(!response.ok)throw new Error('El servidor respondió HTTP '+response.status);
   textContent=await response.text();
  }
  textContent=textContent.replace(/^\uFEFF/,'');
  if(!textContent.trim().startsWith('#EXTM3U'))throw new Error('El archivo no contiene una lista M3U válida');
  if(isHlsManifest(textContent))throw new Error('Esta URL es un manifiesto HLS individual. Usa Fuentes → Importar URL para reproducirlo, no como lista de canales.');
  const channels=[];let pendingName='',pendingHasExtinf=false;
  for(const raw of textContent.split(/\r?\n/)){
   const line=String(raw ?? '').trim();if(!line)continue;
   if(line.startsWith('#EXTINF')){
    const comma=line.indexOf(',');
    pendingName=comma>=0?line.slice(comma+1).trim():'';
    const tvgName=line.match(/tvg-name=["']([^"']+)["']/i)?.[1]?.trim();
    if(!pendingName&&tvgName)pendingName=tvgName;
    pendingHasExtinf=true;
    continue;
   }
   if(line.startsWith('#'))continue;
   try{
    const streamUrl=new URL(line,u.href);
    if(/^https?:$/.test(streamUrl.protocol)){
     const fallbackName=streamUrl.hostname.replace(/^www\./i,'');
     channels.push({name:pendingName||fallbackName,url:streamUrl.href});
     pendingName='';pendingHasExtinf=false;
    }
   }catch{}
  }
  if(rawUrl===ledriumListUrl){
   const youtubeCameras=[
    {name:'Ñuñoa - San Eugenio',url:'https://www.youtube.com/@SCLSkylineLive/live'},
    {name:'Alameda/Vicuña',url:'https://www.youtube.com/@vicunaconalameda/live'}
   ];
   for(const camera of youtubeCameras){
    if(!channels.some(channel=>channel.url===camera.url))channels.unshift(camera);
   }
  }
  if(!channels.length)throw new Error('No se encontraron canales en la lista');
  label.textContent=channels.length+' canales · Elige cuáles quieres reproducir';
  list.innerHTML='';
  const activeChannelUrls=new Set(streams.map(stream=>{try{return new URL(stream.url).href}catch{return stream.url}}));
  channels.forEach((channel,index)=>{
   const item=document.createElement(activeChannelUrls.has(new URL(channel.url).href)?'article':'button');item.className='channel-item';
   if(item.tagName==='BUTTON')item.type='button';
   const number=document.createElement('span');number.className='channel-number';number.textContent=String(index+1).padStart(2,'0');
   const details=document.createElement('span');details.className='channel-details';
   const title=document.createElement('strong');title.textContent=channel.name;
   const host=document.createElement('small');host.textContent=new URL(channel.url).hostname;
   details.append(title,host);
   const channelUrl=new URL(channel.url).href;
   const alreadyPlaying=activeChannelUrls.has(channelUrl);
   if(alreadyPlaying){
    item.classList.add('channel-in-use');
    item.title='Este canal ya está abierto en un panel';
    const status=document.createElement('small');status.className='channel-status';status.textContent='EN REPRODUCCIÓN';
    details.append(status);
   }else{
    item.classList.add('channel-available');
    item.title='Seleccionar '+channel.name;
   }
   const chooseChannel=()=>{
    const finishSelection=()=>{
     const next=[...list.querySelectorAll('button.channel-available')].find(el=>el!==item);
     item.remove();
     const remaining=list.querySelectorAll('.channel-item').length;
     label.textContent=remaining+' canales disponibles · Selecciona uno para reproducir';
     if(streams.length>=6){
      closeChannelBrowser(true);
     }else focusAvailable(next,document.querySelector('#hideChannelsBtn'));
    };
    if(streams.length>=6){askPanelToReplace(channel,finishSelection);return}
    const stream={id:id(),name:channel.name,url:channel.url,size:'medium',tall:false,muted:true};
    streams.push(stream);save();render();
    const card=dashboard.querySelector('[data-id="'+stream.id+'"]'),wrap=card?.querySelector('.player-wrap');
    if(card&&wrap)startPlayer(stream,wrap,card);
    finishSelection();toast(channel.name+' reproduciéndose');
   };
   if(!alreadyPlaying)item.addEventListener('click',chooseChannel);
   item.append(number,details);list.append(item);
  });
 }catch(err){list.innerHTML='';const error=document.createElement('p');error.className='channel-error';error.textContent='No se pudo cargar la lista: '+err.message;list.append(error);label.textContent='Error al leer la lista';}
}
const channelDropdown=document.querySelector('#channelDropdownBtn');
const channelBrowser=document.querySelector('#channelBrowser');
const ledriumBtn=document.querySelector('#ledriumBtn');
const ledriumListUrl=new URL('ledrium-cameras.m3u',window.location.href).href;
function closeChannelBrowser(restore=false){
 const opener=document.querySelector('[aria-controls=channelBrowser][aria-expanded=true]')||document.querySelector('#panelsMenuBtn');
 channelBrowser.hidden=true;
 channelDropdown.setAttribute('aria-expanded','false');
 channelDropdown.textContent='Lista de canales';
 ledriumBtn.setAttribute('aria-expanded','false');
 ledriumBtn.textContent='Cámaras YouTube/Ledrium';
 if(restore)focusAvailable(opener);
}
channelDropdown.onclick=()=>{
 if(channelBrowser.hidden){
  closeChannelBrowser();
  channelBrowser.hidden=false;
  channelDropdown.setAttribute('aria-expanded','true');
  channelDropdown.textContent='Lista de canales';
  showRemoteChannels('https://raw.githubusercontent.com/xDraker/TV_Chile_Grabable/refs/heads/main/TV%20Chile%20Grabable');
 }else{
  closeChannelBrowser();
 }
};
ledriumBtn.onclick=()=>{
 if(!channelBrowser.hidden && activeChannelListUrl===ledriumListUrl){
  closeChannelBrowser();
  return;
 }
 closeChannelBrowser();
 channelBrowser.hidden=false;
 ledriumBtn.setAttribute('aria-expanded','true');
 ledriumBtn.textContent='Cámaras YouTube/Ledrium';
 showRemoteChannels(ledriumListUrl);
};
document.querySelector('#hideChannelsBtn').onclick=()=>closeChannelBrowser(true);
channelBrowser.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeChannelBrowser(true)}});
document.querySelector('#refreshChannelsBtn').onclick=()=>showRemoteChannels(activeChannelListUrl);


document.querySelector('#addBtn').onclick=toggleDialog;
document.querySelector('#captureScreenBtn').onclick=addCapturePanel;
document.querySelector('#playAllBtn').onclick=()=>{let started=0;for(const s of streams){const card=dashboard.querySelector('[data-id=\"'+s.id+'\"]'),wrap=card?.querySelector('.player-wrap');if(card&&wrap){startPlayer(s,wrap,card);started++}}toast(started?'Iniciando '+started+' transmisiones':'No hay paneles para reproducir')};
document.querySelector('#closeAllBtn').onclick=()=>{if(!streams.length){toast('No hay paneles abiertos');return}for(const s of streams)destroyPlayer(s.id);streams=[];save();render();toast('Todos los paneles cerrados')};
document.querySelector('#stopAllBtn').onclick=()=>{if(!streams.length){toast('No hay paneles para detener');return}for(const s of streams){destroyPlayer(s.id);const card=dashboard.querySelector('[data-id="'+s.id+'"]'),wrap=card?.querySelector('.player-wrap');if(wrap){wrap.replaceChildren();const placeholder=document.createElement('div');placeholder.className='placeholder';placeholder.innerHTML='<b data-icon="play" data-icon-only aria-hidden="true"></b>Reproducción detenida';const play=document.createElement('button');play.className='button primary';play.dataset.icon='play';play.textContent='Reproducir';play.onclick=()=>startPlayer(s,wrap,card);placeholder.append(document.createElement('br'),play);wrap.append(placeholder)}const state=card?.querySelector('.panel-state');if(state)setPanelStatus(state,'● DETENIDO','disconnected')}toast('Todas las transmisiones detenidas')};document.querySelector('#emptyAddBtn').onclick=toggleDialog;document.querySelector('#closeDialog').onclick=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')};document.querySelector('#cancelDialog').onclick=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')};
form.addEventListener('submit',e=>{e.preventDefault();addStream(document.querySelector('#streamName').value,document.querySelector('#streamUrl').value.trim());dialog.close()});
document.querySelector('#editBtn').onclick=()=>{editMode=!editMode;document.body.classList.toggle('edit-mode',editMode);dashboard.querySelectorAll('.panel').forEach(card=>card.draggable=editMode);document.querySelector('#editBtn').dataset.icon=editMode?'check':'move';document.querySelector('#editBtn').textContent=editMode?'Terminar edición':'Editar diseño';toast(editMode?'Arrastra los paneles para reordenarlos':'Edición finalizada')};
let fallbackCleanView=false;
function setCleanView(enabled){if(!enabled)fallbackCleanView=false;document.body.classList.toggle('clean-view',enabled);const button=document.querySelector('#fullscreenBtn');const native=Boolean(document.fullscreenElement);button.dataset.icon=native||fallbackCleanView?'fullscreen-exit':'fullscreen';button.title=native?'Salir de pantalla completa':fallbackCleanView?'Mostrar controles':'Pantalla completa';button.setAttribute('aria-label',button.title)}
document.addEventListener('keydown',event=>{
 if(event.key==='F11'&&!event.repeat){setCleanView(!document.body.classList.contains('clean-view'))}
});
document.addEventListener('fullscreenchange',()=>{fallbackCleanView=false;setCleanView(Boolean(document.fullscreenElement))});
document.querySelector('#pipBtn')?.addEventListener('click',combinedPip);
document.querySelector('#reloadPageBtn').onclick=()=>window.location.reload();
document.querySelector('#fullscreenBtn').onclick=()=>{
 if(document.fullscreenElement){document.exitFullscreen?.();return}
 if(fallbackCleanView){setCleanView(false);return}
 fallbackCleanView=true;setCleanView(true);
 // A browser which lacks or refuses native fullscreen still has a reversible
 // monitoring mode, without a reload or losing the active sources.
 try{const request=document.documentElement.requestFullscreen?.();if(request?.catch)request.catch(()=>{});}catch{}
};
document.querySelector('#saveBtn').onclick=()=>{save();toast('Distribución guardada en este dispositivo')};
document.querySelector('#m3uFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 const info=document.querySelector('#playlistInfo');
 const browser=document.querySelector('#channelBrowser');
 const list=document.querySelector('#channelList');
 const label=document.querySelector('#channelListCount');
 const refresh=document.querySelector('#refreshChannelsBtn');
 try{
  const content=(await file.text()).replace(/^\uFEFF/,'').replace(/^\u0000+/,'');
  if(!content.trim().startsWith('#EXTM3U'))throw new Error('El archivo no comienza con #EXTM3U. No parece ser una lista M3U válida.');
  if(isHlsManifest(content))throw new Error('Este archivo es un manifiesto HLS individual. Usa Fuentes → Importar URL con la dirección original del manifiesto para conservar sus segmentos.');
  const channels=[];let pendingName='';
  // Acepta LF, CRLF y CR, y extrae la URL aunque venga acompañada de espacios o comillas.
  for(const raw of content.split(/[\r\n]+/)){
   const line=String(raw??'').replace(/^\uFEFF/,'').trim();if(!line)continue;
   if(/^#EXTINF/i.test(line)){
    const comma=line.indexOf(',');
    const tvgName=line.match(/tvg-name=["']([^"']+)["']/i)?.[1]?.trim();
    pendingName=(comma>=0?line.slice(comma+1).trim():'')||tvgName||'';
    continue;
   }
   if(line.startsWith('#'))continue;
   const matches=line.match(/https?:\/\/[^\s"'<>]+/ig)||[];
   for(const candidate of matches){
    try{
     const clean=candidate.replace(/[),;]+$/,'');
     const streamUrl=new URL(clean);
     if(/^https?:$/.test(streamUrl.protocol)){
      channels.push({name:pendingName||streamUrl.hostname||('Canal '+(channels.length+1)),url:streamUrl.href});
      pendingName='';
     }
    }catch{}
   }
  }
  if(!channels.length)throw new Error('La lista se leyó, pero no contiene enlaces HTTP/HTTPS reconocibles.');
  activeChannelListUrl='';
  browser.hidden=false;
  browser.scrollIntoView({behavior:'smooth',block:'start'});
  if(refresh)refresh.disabled=true;
  list.innerHTML='';
  const activeUrls=new Set(streams.map(stream=>{try{return new URL(stream.url).href}catch{return stream.url}}));
  channels.forEach((channel,index)=>{
   const item=document.createElement('article');item.className='channel-item';
   const number=document.createElement('span');number.className='channel-number';number.textContent=String(index+1).padStart(2,'0');
   const details=document.createElement('div');details.className='channel-details';
   const title=document.createElement('strong');title.textContent=channel.name;
   const host=document.createElement('small');host.textContent=new URL(channel.url).hostname;
   details.append(title,host);
   const button=document.createElement('button');button.type='button';button.className='button secondary channel-add';
   const normalized=new URL(channel.url).href;
   if(activeUrls.has(normalized)){
    button.textContent='En panel';button.disabled=true;item.classList.add('channel-in-use');
   }else{
    button.dataset.icon='add';button.textContent='Abrir';button.setAttribute('aria-label','Abrir '+channel.name);
    button.addEventListener('click',()=>{
     const finish=()=>{
      activeUrls.add(normalized);const next=[...list.querySelectorAll('.channel-add:not(:disabled)')].find(el=>el!==button);item.remove();focusAvailable(next,document.querySelector('#hideChannelsBtn'));
      const remaining=list.querySelectorAll('.channel-item').length;
      label.textContent=remaining+' canales disponibles · '+file.name;
      if(!remaining)label.textContent='Todos los canales del archivo fueron seleccionados · '+file.name;
     };
     if(streams.length>=6){askPanelToReplace(channel,finish);return}
     const stream={id:id(),name:channel.name,url:channel.url,size:'medium',tall:false,muted:true};
     streams.push(stream);save();render();
     const card=dashboard.querySelector('[data-id="'+stream.id+'"]'),wrap=card?.querySelector('.player-wrap');
     if(card&&wrap)startPlayer(stream,wrap,card);
     finish();toast(channel.name+' reproduciéndose');
    });
   }
   item.append(number,details,button);list.append(item);
  });
  label.textContent=channels.length+' canales · Archivo: '+file.name+' · Selecciona cuáles quieres reproducir';
  info.hidden=false;
  info.textContent='Lista '+file.name+' cargada: '+channels.length+' canales disponibles. Selecciona cada canal para abrirlo en un panel; la lista permanecerá visible.';
  toast('Lista M3U cargada: '+channels.length+' canales');
 }catch(err){
  console.error('Multivista importación M3U local:',err);
  info.hidden=false;info.textContent='No se pudo leer la lista: '+(err?.message||'error desconocido');
  toast('No se pudo importar el archivo M3U');
 }
 e.target.value='';
}); 
const fitBtn=document.querySelector('#fitModeBtn');
let fitMode=localStorage.getItem('multivista-fit-mode')||'contain';
function applyFitMode(){document.body.classList.toggle('fit-fill',fitMode==='fill');if(fitBtn){fitBtn.dataset.icon=fitMode==='fill'?'fill':'contain';fitBtn.textContent=fitMode==='fill'?'Ajuste: Llenar sin deformar':'Ajuste: Proporcional'}}
if(fitBtn){applyFitMode();fitBtn.addEventListener('click',()=>{fitMode=fitMode==='contain'?'fill':'contain';localStorage.setItem('multivista-fit-mode',fitMode);applyFitMode();toast(fitMode==='fill'?'El contenido llenará el panel sin deformarse; puede recortar los bordes':'Se conserva la proporción original del contenido')})}
load();
// Reanudar automáticamente todas las transmisiones guardadas al abrir o recargar la web.
function autoplaySavedStreams(){
 for(const stream of streams){
  const card=dashboard.querySelector('[data-id="'+stream.id+'"]');
  const wrap=card?.querySelector('.player-wrap');
  if(card&&wrap)startPlayer(stream,wrap,card);
 }
}
autoplaySavedStreams();


// Menús desplegables de acciones de la barra principal.
function setupToolbarMenu(buttonId,menuId){
 const button=document.querySelector('#'+buttonId),menu=document.querySelector('#'+menuId);
 if(!button||!menu)return;
 const close=(restore=false)=>{const inside=menu.contains(document.activeElement);menu.hidden=true;button.setAttribute('aria-expanded','false');if(restore&&inside&&!document.querySelector('dialog[open]'))focusAvailable(button)};
 button.addEventListener('click',event=>{
  event.stopPropagation();
  const opening=menu.hidden;
  document.querySelectorAll('.toolbar-menu').forEach(other=>{other.hidden=true});
  document.querySelectorAll('.menu-trigger').forEach(trigger=>{trigger.setAttribute('aria-expanded','false')});
  menu.hidden=!opening;
  button.setAttribute('aria-expanded',String(opening));
 });
 menu.addEventListener('click',event=>{if(event.target.closest('button')||event.target.closest('label'))close(true)});
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true)}});
 button.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){event.preventDefault();close(true)}});
 document.addEventListener('click',event=>{if(!menu.contains(event.target)&&!button.contains(event.target))close()});
}
setupToolbarMenu('panelsMenuBtn','panelsMenu');
setupToolbarMenu('playbackMenuBtn','playbackMenu');
setupToolbarMenu('optionsMenuBtn','optionsMenu');

// Preserve the sole options menu and its listeners across the responsive layout.
const compactMedia=matchMedia('(max-width:850px)');
const normalOptionsWrap=document.getElementById('normalOptionsWrap');
const toolbarActions=document.querySelector('.toolbar-actions');
const topActions=document.querySelector('.top-actions');
function placeNormalOptions(){
 const mobile=compactMedia.matches, parent=mobile?topActions.parentElement:toolbarActions;
 if(normalOptionsWrap.parentElement===parent)return;
 const active=document.activeElement,hadFocus=normalOptionsWrap.contains(active);
 if(mobile)parent.insertBefore(normalOptionsWrap,topActions);else parent.append(normalOptionsWrap);
 if(hadFocus)active.focus({preventScroll:true});
}
compactMedia.addEventListener('change',placeNormalOptions);
placeNormalOptions();



// Alternar tema claro/oscuro y conservar la preferencia en este dispositivo.
const themeToggleBtn=document.querySelector('#themeToggleBtn');
let colorTheme=localStorage.getItem('multivista-color-theme')||'dark';
function applyColorTheme(){
 document.body.classList.toggle('light-mode',colorTheme==='light');
 if(themeToggleBtn){
  const next=colorTheme==='dark'?'claro':'oscuro';
  themeToggleBtn.dataset.icon=colorTheme==='light'?'moon':'sun';
  themeToggleBtn.title='Cambiar a modo '+next;
  themeToggleBtn.setAttribute('aria-label','Cambiar a modo '+next);
  themeToggleBtn.setAttribute('aria-pressed',String(colorTheme==='light'));
 }
}
if(themeToggleBtn){
 applyColorTheme();
 themeToggleBtn.addEventListener('click',()=>{
  colorTheme=colorTheme==='dark'?'light':'dark';
  localStorage.setItem('multivista-color-theme',colorTheme);
  applyColorTheme();
  toast(colorTheme==='light'?'Modo claro activado':'Modo oscuro activado');
 });
}
