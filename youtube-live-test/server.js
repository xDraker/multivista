'use strict';
const http=require('node:http');
const cache=new Map(), pending=new Map();
async function resolve(handle){
 const url='https://www.youtube.com/@'+handle+'/live';
 const r=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(15000),headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'en-US,en;q=0.9'}});
 if(!r.ok)throw Error('YouTube HTTP '+r.status);
 const html=await r.text();
 const marker=html.match(/(?:var\s+)?ytInitialPlayerResponse\s*=\s*/);
 if(!marker)throw Error('Player metadata unavailable');
 const start=marker.index+marker[0].length;
 let depth=0,quoted=false,escaped=false,end=start;
 for(;end<html.length;end++){const c=html[end];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;}else if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){end++;break;}}
 const p=JSON.parse(html.slice(start,end)),d=p.videoDetails,b=p.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
 if(p.playabilityStatus?.status!=='OK'||!d?.videoId||!d.isLive||b?.isLiveNow!==true||b?.endTimestamp)return {status:'unverified',error:'No verified playable live stream',diagnostics:{playability:p.playabilityStatus?.status??null,reason:p.playabilityStatus?.reason??null,videoId:d?.videoId??null,channelId:d?.channelId??null,title:d?.title??null,isLive:d?.isLive??null,isLiveContent:d?.isLiveContent??null,isLiveNow:b?.isLiveNow??null,endTimestamp:b?.endTimestamp??null},checkedAt:new Date().toISOString()};
 if(!/^[\w-]{11}$/.test(d.videoId))throw Error('Invalid video ID');
 return {status:'live',videoId:d.videoId,channelId:d.channelId,title:d.title,checkedAt:new Date().toISOString()};
}
http.createServer(async(req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/healthz')return res.end(JSON.stringify({ok:true}));
 const h=u.searchParams.get('handle')?.toLowerCase();
 if(req.method!=='GET'||u.pathname!=='/api/youtube/live'||!['vicunaconalameda','sclskylinelive'].includes(h)){res.statusCode=400;return res.end(JSON.stringify({error:'Unsupported camera in test'}));}
 if(cache.has(h)&&Date.now()-cache.get(h).at<300000)return res.end(JSON.stringify(cache.get(h).data));
 if(!pending.has(h))pending.set(h,resolve(h).then(data=>({data,at:Date.now()})).catch(e=>({data:{status:'unverified',error:e.message,checkedAt:new Date().toISOString()},at:Date.now()})).then(v=>{cache.set(h,v);return v;}).finally(()=>pending.delete(h)));
 const v=await pending.get(h);res.end(JSON.stringify(v.data));
}).listen(Number(process.env.PORT||10000),'0.0.0.0');
