'use strict';
const http=require('node:http');
const cache=new Map(), pending=new Map();
const channels=new Map(), current=new Map(), nextSearch=new Map();
async function api(resource,params){
 const key=process.env.YOUTUBE_API_KEY;
 if(!key)throw Error('YOUTUBE_API_KEY not configured');
 const u=new URL('https://www.googleapis.com/youtube/v3/'+resource);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 u.searchParams.set('key',key);
 const r=await fetch(u,{signal:AbortSignal.timeout(15000)}).catch(()=>{throw Error('YouTube API network error');});
 if(!r.ok)throw Error('YouTube API HTTP '+r.status);
 return r.json();
}
async function resolve(handle){
 let channelId=channels.get(handle);
 if(!channelId){
 const c=await api('channels',{part:'id',forHandle:'@'+handle});
 channelId=c.items?.[0]?.id;
 if(!channelId)throw Error('Channel not found');
 channels.set(handle,channelId);
 }
 async function verify(id){
 const v=await api('videos',{part:'snippet,status,liveStreamingDetails',id});
 const d=v.items?.[0];
 if(d?.snippet?.channelId===channelId&&d.snippet.liveBroadcastContent==='live'&&d.status?.embeddable===true&&d.liveStreamingDetails?.actualStartTime&&!d.liveStreamingDetails?.actualEndTime)return {status:'live',videoId:id,channelId,title:d.snippet.title,checkedAt:new Date().toISOString()};
 }
 const old=current.get(handle);
 if(old){const v=await verify(old);if(v)return v;current.delete(handle);}
 if(Date.now()<(nextSearch.get(handle)||0))return {status:'waiting',channelId,checkedAt:new Date().toISOString()};
 nextSearch.set(handle,Date.now()+3600000);
 const s=await api('search',{part:'snippet',channelId,eventType:'live',type:'video',maxResults:'5'});
 for(const item of s.items||[]){const id=item.id?.videoId;if(!id)continue;const v=await verify(id);if(v){current.set(handle,id);return v;}}
 return {status:'waiting',channelId,checkedAt:new Date().toISOString()};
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
