import {MOTION} from '../gallery-core.mjs';
// A single reversible paper front serves both the full page and the spatial
// wall. The surface is separate from the paintings, never a filter on them.
export const PAPER_PROGRESS='--paper-front-progress';
export const PAPER_SETTLE=560;
const clamp01=n=>Math.min(1,Math.max(0,Number.isFinite(n)?n:0));
export function paperDuration(from,to,full){return Math.max(120,Math.round(full*Math.abs(clamp01(to)-clamp01(from))));}
export function createPaperJourney(veil,reduced,{onActive=()=>{}}={}){
 const css=veil.ownerDocument?.defaultView?.CSS;
 const masked=typeof css?.registerProperty==='function'&&css.supports?.('mask-image','radial-gradient(black,transparent)');
 const property=masked?PAPER_PROGRESS:'opacity';
 if(masked)veil.classList.add('paper-front-ready');
 let generation=0,animation=null,pending=null,running=null,arrival=[],controller=null,active=false;
 function read(){const style=getComputedStyle(veil);return clamp01(parseFloat(masked?style.getPropertyValue(PAPER_PROGRESS):style.opacity));}
 function write(p){p=clamp01(p);if(masked){veil.style.setProperty(PAPER_PROGRESS,String(p));veil.style.opacity='1';}else veil.style.opacity=String(p);}
 function setActive(value){if(active===value)return;active=value;if(value)veil.setAttribute('data-active','true');else veil.removeAttribute('data-active');onActive(value);}
 function stopAnimation(){animation?.cancel();animation=null;}
 function stopPending(){controller?.abort();controller=null;stopAnimation();for(const a of arrival)a.cancel();arrival=[];pending=null;running=null;}
 function clear(){stopPending();write(0);veil.style.opacity='0';setActive(false);}
 function wait(ms,signal){return new Promise(resolve=>{if(signal.aborted){resolve();return;}const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};const timer=setTimeout(finish,ms);signal.addEventListener('abort',finish,{once:true});});}
 async function animateTo(from,to,duration,token){
  write(to);if(Math.abs(from-to)<.001)return token===generation;
  const a=veil.animate([{[property]:String(from)},{[property]:String(to)}],{duration:paperDuration(from,to,duration),easing:MOTION.ease});animation=a;
  try{await a.finished;}catch{return false;}
  if(animation===a)animation=null;return token===generation;
 }
 function cancel({settle=false}={}){
  if(!active&&!running&&!animation)return;
  if(settle&&!active&&!running&&animation)return;
  const from=read(),token=++generation;stopPending();
  if(!settle||reduced.matches||typeof veil.animate!=='function'||from<.001){clear();return;}
  // Let the user move immediately. A partially visible veil withdraws
  // smoothly rather than freezing the camera or restarting its journey.
  write(from);setActive(false);
  animateTo(from,0,PAPER_SETTLE,token).finally(()=>{if(token===generation)clear();});
 }
 function run(key,commit,{immediate=false,profile={},beforeReveal=null,waitForArrival=null}={}){
  if(!immediate&&pending===key&&running)return running;
  if(immediate||reduced.matches||typeof veil.animate!=='function'){++generation;clear();commit();return Promise.resolve(true);}
  const from=read(),token=++generation;stopPending();
  controller=new AbortController();const signal=controller.signal;
  pending=key;setActive(true);write(from);
  running=(async()=>{
   try{
    if(!await animateTo(from,1,profile.cover??MOTION.journeyCover,token))return false;
    commit();
    await Promise.all([wait(profile.hold??MOTION.journeyHold,signal),waitForArrival?.(signal)]);
    if(signal.aborted||token!==generation)return false;
    if(beforeReveal)arrival=beforeReveal()||[];
    return await animateTo(1,0,profile.reveal??MOTION.journeyReveal,token);
   }catch(error){console.error('Navigation transition failed',error);return false;}
   finally{if(token===generation)clear();}
  })();
  return running;
 }
 write(0);veil.style.opacity='0';
 veil.addEventListener('wheel',e=>{if(pending!==null&&veil.id==='site-journey-veil')e.preventDefault();},{passive:false});
 return {run,cancel,pending:()=>pending};
}
