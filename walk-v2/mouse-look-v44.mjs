// Desktop auto-look. Keyboard walking owns pointer lock only while WASD is
// held. Denied/unsupported lock keeps relative looking without a mouse button.
// No movement logic or dependency on Three; document/canvas are injected.
export function createMouseLook({doc,canvas,allowed=()=>true,onLook=()=>{},onMode=()=>{},onEscape=()=>{}}){
 let intent='off',mode='off',pending=false,exiting=false,owned=false,disposed=false,last=null,swallowed=false;
 const locked=()=>doc.pointerLockElement===canvas;
 function sync(){
  const next=intent==='off'?'off':locked()&&!exiting?'locked':'relative';
  if(next!==mode){mode=next;onMode(mode,intent)}
 }
 function exitLock(){
  if(!locked()||exiting)return;exiting=true;
  try{doc.exitPointerLock?.()}catch{exiting=false}
 }
 function reject(){pending=false;sync()}
 function requestLock(){
  if(disposed||pending||exiting||locked()||!canvas.requestPointerLock||doc.pointerLockElement)return;
  pending=true;
  try{const result=canvas.requestPointerLock();result?.catch?.(reject)}catch{reject()}
 }
 function begin(next){
  if(disposed||!allowed())return false;
  if(intent===next)return true;
  intent=next;sync();requestLock();return true;
 }
 function end(){
  intent='off';last=null;sync();exitLock();
 }
 function change(){
  pending=false;last=null;
  if(locked()){
   owned=true;
   if(disposed||intent==='off'||!allowed()){end();return}
   sync();return;
  }
  const unexpected=owned&&!exiting&&intent!=='off';
  owned=false;exiting=false;
  if(unexpected){end();onEscape()}else sync();
 }
 function pointer(e){
  if(e.pointerType!=='mouse')return;
  const before=last;last={x:e.clientX,y:e.clientY};
  if(intent==='off'||disposed)return;
  if(!allowed()){end();onEscape();return}
  // Native lock provides unbounded relative coordinates. Fallback uses
  // client deltas, never screen coordinates (which can jump across displays).
  const dx=locked()&&!exiting?e.movementX:before?e.clientX-before.x:0;
  const dy=locked()&&!exiting?e.movementY:before?e.clientY-before.y:0;
  e.stopPropagation();
  if(Number.isFinite(dx)&&Number.isFinite(dy)&&(dx||dy))onLook(dx,dy);
 }
 function down(e){
  if(e.pointerType!=='mouse')return;
  swallowed=intent!=='off';
  if(swallowed){e.preventDefault();e.stopImmediatePropagation()}
 }
 function up(e){
  if(e.pointerType==='mouse'&&(swallowed||intent!=='off')){e.preventDefault();e.stopImmediatePropagation()}
 }
 function click(e){
  if(e.detail!==0&&(swallowed||intent!=='off')){swallowed=false;e.preventDefault();e.stopImmediatePropagation()}
 }
 function error(){reject()}
 doc.addEventListener('pointerlockchange',change);doc.addEventListener('pointerlockerror',error);
 for(const [type,fn] of [['pointermove',pointer],['pointerdown',down],['pointerup',up],['pointercancel',up],['click',click]])doc.addEventListener(type,fn,true);
 function dispose(){
  if(disposed)return;disposed=true;end();
  // A pending request can acquire lock after disposal; retain only the
  // one-shot change/error cleanup until that request is resolved.
  const cleanup=()=>{doc.removeEventListener('pointerlockchange',change);doc.removeEventListener('pointerlockerror',error)};
  for(const [type,fn] of [['pointermove',pointer],['pointerdown',down],['pointerup',up],['pointercancel',up],['click',click]])doc.removeEventListener(type,fn,true);
  if(pending){
   const late=()=>{if(locked())exitLock();cleanup();doc.removeEventListener('pointerlockchange',late);doc.removeEventListener('pointerlockerror',late)};
   doc.addEventListener('pointerlockchange',late);doc.addEventListener('pointerlockerror',late);
  }else cleanup();
 }
 return{beginAuto:()=>begin('auto'),endAuto:()=>{if(intent==='auto')end()},toggleManual:()=>intent==='off'?begin('manual'):(end(),false),end,dispose,get active(){return intent!=='off'},get intent(){return intent},get mode(){return mode}};
}
