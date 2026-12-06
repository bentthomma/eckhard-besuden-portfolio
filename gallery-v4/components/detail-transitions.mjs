import {MOTION} from '../gallery-core.mjs';
// Bounded decoded-image cache; failed loads can be retried.
export function createDetailCache(makeImage=()=>new Image(),limit=5){
 const entries=new Map();
 function load(src,priority='auto'){
  if(entries.has(src)){const entry=entries.get(src);entries.delete(src);entries.set(src,entry);if(priority==='high')entry.image.fetchPriority='high';return entry.promise;}
  const image=makeImage();image.decoding='async';image.fetchPriority=priority;
  const entry={image,promise:null};entry.promise=new Promise((resolve,reject)=>{
   image.onload=()=>{const ready=()=>resolve(image);if(typeof image.decode==='function')image.decode().then(ready,reject);else ready();};
   image.onerror=()=>reject(new Error('Artwork could not be loaded'));image.src=src;
  }).catch(error=>{if(entries.get(src)===entry)entries.delete(src);throw error;});
  entries.set(src,entry);while(entries.size>limit)entries.delete(entries.keys().next().value);
  return entry.promise;
 }
 return {load,has:src=>entries.has(src),size:()=>entries.size};
}
export function pointerIntent(dx,dy,{zoomed=false,touch=false,multi=false,cancelled=false}={}){
 if(multi||cancelled)return 'none';
 if(Math.hypot(dx,dy)<7)return 'zoom';
 if(touch&&!zoomed&&Math.abs(dx)>=48&&Math.abs(dx)>Math.abs(dy)*1.4)return dx<0?'next':'previous';
 return 'none';
}
// One logical pair. A fade-through avoids displaying a new title over an old
// painting or two overlapping captions. Navigation geometry never animates.
export function workSwapTiming(duration=MOTION.workSwitch){
 const total=Math.max(0,Math.round(duration)),out=Math.round(total*.4);
 return {out,enter:total-out,easing:MOTION.ease};
}
export function workSwapFrames(from,to){return [{opacity:Math.max(0,Math.min(1,from))},{opacity:Math.max(0,Math.min(1,to))}];}
