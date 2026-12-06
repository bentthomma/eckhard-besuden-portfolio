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
export function workSwapFrames(direction=1){
 const d=direction<0?-1:1;
 return {image:[{opacity:0},{opacity:1}],caption:[{opacity:0,transform:`translate3d(0,${d*7}px,0)`},{opacity:1,transform:'none'}],oldCaption:[{opacity:1,transform:'none'},{opacity:0,transform:`translate3d(0,${-d*7}px,0)`}],oldImage:[{opacity:1},{opacity:0}],options:{duration:MOTION.workSwitch,easing:MOTION.ease}};
}
