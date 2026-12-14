// Explicit bounded request queue. Only near-viewport images receive src.
export function imageQueue(limit=4){
 const queued=new Map(),running=new Map();let paused=false,highStarts=0;
 function pump(){if(paused)return;while(running.size<limit&&queued.size){const [key,job]=[...queued].sort((a,b)=>a[1].priority-b[1].priority)[0];queued.delete(key);if(!job.node.isConnected)continue;const im=job.node;running.set(key,job);let settled=false;const finish=()=>{if(settled)return;settled=true;im.removeEventListener('load',finish);im.removeEventListener('error',finish);running.delete(key);queueMicrotask(pump);};job.cancel=()=>{im.removeAttribute('src');finish();};im.addEventListener('load',finish,{once:true});im.addEventListener('error',finish,{once:true});im.fetchPriority=job.priority<0?(highStarts++<2?'high':'auto'):'low';im.src=job.src;if(im.complete&&im.naturalWidth)queueMicrotask(finish);}}
 function add(key,node,src,priority){if(running.has(key))return;if(queued.has(key)){const job=queued.get(key);job.priority=priority;job.src=src;return;}if(node.hasAttribute('src'))return;queued.set(key,{node,src,priority});}
 function remove(key){queued.delete(key);running.get(key)?.cancel?.();}
 function setPaused(value){paused=Boolean(value);if(!paused)queueMicrotask(pump);}
 return {add,remove,pump,setPaused,stats:()=>({queued:queued.size,running:running.size,limit,paused})};
}
export const assetUrl=id=>'/api/image?id='+encodeURIComponent(id);
const localSource=w=>(typeof w._studioId==='string'&&w._studioId.startsWith('local-')||w._previewImageReplacement===true)&&typeof w._studioUrl==='string'&&w._studioUrl.startsWith('blob:')?w._studioUrl:null;
export function gallerySource(w,displayWidth){const local=localSource(w);if(local)return local;const target=displayWidth*Math.min(2,globalThis.devicePixelRatio||1),v=(w.variants||[]).filter(x=>x.kind==='gallery').sort((a,b)=>a.width-b.width),selected=v.find(x=>x.width>=target)||v.at(-1);return assetUrl(selected?.assetId||w.assetId);}
export function detailSource(w){return localSource(w)||assetUrl(w.variants?.find(v=>v.kind==='approved-detail')?.assetId||w.assetId);}

// Only upgrade a zoomed visible tile when its original can deliver materially
// more pixels than the largest gallery thumbnail. No AI candidate substitution.
export function zoomGallerySource(w,displayWidth){
 const local=localSource(w);if(local)return local;
 const target=displayWidth*Math.min(2,globalThis.devicePixelRatio||1),variants=(w.variants||[]).filter(v=>v.kind==='gallery'),largest=Math.max(0,...variants.map(v=>v.width));
 return largest&&target>largest*1.15&&w.width>largest?assetUrl(w.assetId):gallerySource(w,displayWidth);
}
