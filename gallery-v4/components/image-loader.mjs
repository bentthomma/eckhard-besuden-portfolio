// Explicit bounded request queue. Only near-viewport images receive src.
export function imageQueue(limit=4){
 const queued=new Map(),running=new Map();let paused=false,highStarts=0,reserved=0;
 function pump(){
  if(paused)return;
  while(running.size+reserved<limit&&queued.size){
   const [key,job]=[...queued].sort((a,b)=>a[1].priority-b[1].priority)[0];queued.delete(key);
   if(!job.node.isConnected)continue;
   const im=job.node;running.set(key,job);let settled=false,decoding=false;
   const finish=()=>{if(settled)return;settled=true;im.removeEventListener('load',loaded);im.removeEventListener('error',finish);running.delete(key);queueMicrotask(pump);};
   const loaded=()=>{if(settled||decoding)return;decoding=true;if(typeof im.decode==='function'){try{Promise.resolve(im.decode()).then(finish,finish);}catch{finish();}}else finish();};
   job.cancel=()=>{finish();im.removeAttribute('src');};
   im.addEventListener('load',loaded,{once:true});im.addEventListener('error',finish,{once:true});
   im.fetchPriority=job.priority<0?(highStarts++<2?'high':'auto'):'low';im.src=job.src;
   if(im.complete&&im.naturalWidth)queueMicrotask(loaded);
  }
 }
 function add(key,node,src,priority){
  if(running.has(key)){const job=running.get(key);if(priority<0&&job.priority>=0)node.fetchPriority='auto';job.priority=priority;return;}
  if(queued.has(key)){const job=queued.get(key);job.priority=priority;job.src=src;return;}
  if(node.hasAttribute('src'))return;queued.set(key,{node,src,priority});
 }
 function remove(key){queued.delete(key);running.get(key)?.cancel?.();}
 function setPaused(value){paused=Boolean(value);if(!paused)queueMicrotask(pump);}
 // Resolution upgrades share the same total slot budget, and cannot jump
 // ahead of already waiting base images. Release is safe more than once.
 function reserve(){
  if(paused||queued.size||running.size+reserved>=limit)return null;
  reserved++;let released=false;return ()=>{if(released)return;released=true;reserved--;queueMicrotask(pump);};
 }
 return {add,remove,pump,setPaused,reserve,stats:()=>({queued:queued.size,running:running.size,reserved,limit,paused})};
}
export const assetUrl=p=>'/'+p.split('/').map(encodeURIComponent).join('/');
export function gallerySource(w,displayWidth){const target=displayWidth*Math.min(2,globalThis.devicePixelRatio||1),v=(w.variants||[]).filter(x=>x.kind==='gallery').sort((a,b)=>a.width-b.width);return assetUrl((v.find(x=>x.width>=target)||v.at(-1))?.path||w.path);}
export function detailSource(w){return assetUrl(w.variants?.find(v=>v.kind==='approved-detail')?.path||w.path);}

// Only upgrade a zoomed visible tile when its original can deliver materially
// more pixels than the largest gallery thumbnail. No AI candidate substitution.
export function zoomGallerySource(w,displayWidth){
 const target=displayWidth*Math.min(2,globalThis.devicePixelRatio||1),variants=(w.variants||[]).filter(v=>v.kind==='gallery'),largest=Math.max(0,...variants.map(v=>v.width));
 return largest&&target>largest*1.15&&w.width>largest?assetUrl(w.path):gallerySource(w,displayWidth);
}
