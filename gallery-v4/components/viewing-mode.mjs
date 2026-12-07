// Viewing time, not mouse inactivity. One one-shot timer; no idle polling.
export const VIEWING_DELAY=30000;
export function createViewingMode({onHidden,delay=VIEWING_DELAY,now=()=>Date.now(),setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=id=>clearTimeout(id)}){
 let eligible=false,blocked=false,visible=true,hidden=false,deadline=0,timer=null,disposed=false;
 function clear(){if(timer!==null){clearTimer(timer);timer=null;}}
 function setHidden(value){if(hidden===value)return;hidden=value;onHidden(value);}
 function arm(){
  clear();if(disposed||!eligible||!visible||blocked||hidden)return;
  const remaining=deadline-now();
  if(remaining<=0){setHidden(true);return;}
  timer=setTimer(()=>{timer=null;if(eligible&&visible&&!blocked&&!disposed)arm();},remaining);
 }
 function setContext(next){
  if(disposed)return;
  const e=Boolean(next.eligible),b=Boolean(next.blocked),v=next.visible!==false;
  if(e===eligible&&b===blocked&&v===visible){if(eligible&&visible&&!blocked&&!hidden&&deadline<=now())arm();return;}
  const entering=e&&!eligible;
  eligible=e;blocked=b;visible=v;
  if(!eligible){clear();deadline=0;setHidden(false);return;}
  if(entering)deadline=now()+delay;
  arm();
 }
 function reveal(){
  if(disposed||!eligible)return false;
  setHidden(false);deadline=now()+delay;arm();return true;
 }
 return {setContext,reveal,controlIntent(){if(eligible&&!hidden){deadline=now()+delay;arm();}},isHidden:()=>hidden,dispose(){clear();disposed=true;eligible=false;setHidden(false);}};
}
// Delay single taps ONLY in the quiet state, to distinguish a deliberate
// double-click/double-tap from opening a work. No change to visible-state taps.
export function createQuietTapRouter({isHidden,onReveal,onSingle,setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=id=>clearTimeout(id),now=()=>performance.now()}){
 let pending=null,timer=null;
 function cancel(){if(timer!==null)clearTimer(timer);timer=null;pending=null;}
 function tap(event){
  if(!isHidden()){cancel();return false;}
  const time=now(),pointerType=event.pointerType||'mouse',windowMs=pointerType==='touch'?360:450;
  if(pending&&pending.pointerType===pointerType&&time-pending.time<=windowMs&&Math.hypot(event.x-pending.x,event.y-pending.y)<=(pointerType==='touch'?32:24)){
   cancel();onReveal();return true;
  }
  cancel();pending={...event,pointerType,time};
  timer=setTimer(()=>{const single=pending;cancel();if(single&&isHidden()&&single.key)onSingle(single);},windowMs);
  return true;
 }
 return {tap,cancel};
}
export function revealsChrome(event){
 if(event.defaultPrevented||event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey)return false;
 if(event.key==='Tab'||event.key==='Escape')return true;
 const key=String(event.key||'').toLowerCase();
 // Normal pan, zoom and activation keys retain their function.
 if(['w','a','s','d','+','=','-','0',' '].includes(key))return false;
 return key.length===1;
}
