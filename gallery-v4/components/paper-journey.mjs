import {MOTION} from '../gallery-core.mjs';
// Change destinations only behind an opaque paper veil. The dock stays above
// it and can redirect a pending transition from its actual visual state.
export function createPaperJourney(veil,reduced){
 let generation=0,animation=null,pending=null,running=null,arrival=[];
 const stopAnimation=()=>{animation?.cancel();animation=null;};
 function clear(){stopAnimation();for(const a of arrival)a.cancel();arrival=[];pending=null;running=null;veil.style.opacity='0';veil.removeAttribute('data-active');}
 function cancel(){generation++;clear();}
 async function animateTo(from,to,duration,token){
  veil.style.opacity=String(to);
  if(Math.abs(from-to)<.001)return token===generation;
  const a=veil.animate([{opacity:from},{opacity:to}],{duration,easing:MOTION.ease});animation=a;
  try{await a.finished;}catch{return false;}
  return token===generation;
 }
 function run(key,commit,{immediate=false,profile={},beforeReveal=null}={}){
  if(!immediate&&pending===key&&running)return running;
  if(immediate||reduced.matches||typeof veil.animate!=='function'){cancel();commit();return Promise.resolve(true);}
  const from=Number(getComputedStyle(veil).opacity)||0,token=++generation;
  stopAnimation();for(const a of arrival)a.cancel();arrival=[];pending=key;veil.setAttribute('data-active','true');veil.style.opacity=String(from);
  running=(async()=>{
   try{
    if(!await animateTo(from,1,profile.cover??MOTION.journeyCover,token))return false;
    commit();
    await new Promise(resolve=>setTimeout(resolve,profile.hold??MOTION.journeyHold));
    if(token!==generation)return false;
    if(beforeReveal)arrival=beforeReveal()||[];
    return await animateTo(1,0,profile.reveal??MOTION.journeyReveal,token);
   }catch(error){console.error('Navigation transition failed',error);return false;}
   finally{if(token===generation)clear();}
  })();
  return running;
 }
 veil.addEventListener('wheel',e=>{if(pending!==null)e.preventDefault();},{passive:false});
 return {run,cancel,pending:()=>pending};
}
