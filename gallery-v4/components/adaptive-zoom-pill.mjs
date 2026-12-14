const IDLE_MS=12_000,CONTROL_QUIET_MS=2_500,HOVER_MS=180,PAN_THRESHOLD=48,ZOOM_THRESHOLD=.10;
export function mountAdaptiveZoomPill({root,openButton,compactValue,reduced,getLanguage=()=>document.documentElement.lang}){
 let state='intro-hidden',context=false,blocked=false,introDone=false,meaningful=false,gestureActive=false;
 let totalPan=0,idleSince=0,lastControlIntent=0,timer=0,collapseTimer=0,hoverTimer=0,hovered=false,pauseStarted=0;
 const pauseReasons=new Set(),gestureSources=new Set(),controlPointers=new Set();
 const now=()=>Date.now(),lang=()=>getLanguage()==='en'?'en':'de';
 function words(de,en){return lang()==='en'?en:de}
 function clear(){clearTimeout(timer);timer=0;clearTimeout(collapseTimer);collapseTimer=0}
 function render(){
  root.dataset.zoomState=state;root.hidden=!context||!introDone;
  const compactState=state==='compact'||state==='collapsing';
  openButton.setAttribute('aria-expanded',String(!compactState));openButton.hidden=!compactState;
  if(compactState)openButton.setAttribute('aria-label',words('Zoomsteuerung öffnen','Open zoom controls'));
 }
 function pause(reason){
  if(pauseReasons.has(reason))return;
  if(!pauseReasons.size)pauseStarted=now();
  pauseReasons.add(reason);clear();
  if(state==='collapsing'){state='expanded-active';render();}
 }
 function resume(reason){
  if(!pauseReasons.delete(reason)||pauseReasons.size)return;
  const pausedFor=Math.max(0,now()-pauseStarted);pauseStarted=0;
  if(meaningful)idleSince+=pausedFor;
  if(lastControlIntent)lastControlIntent+=pausedFor;
  schedule();
 }
 function canCollapse(){return introDone&&context&&!blocked&&!gestureActive&&!hovered&&!pauseReasons.size&&!root.matches(':focus-within')&&state==='expanded-active'&&meaningful&&!document.hidden}
 function schedule(){
  clear();if(!canCollapse())return;
  const deadline=Math.max(idleSince+IDLE_MS,lastControlIntent+CONTROL_QUIET_MS);
  timer=setTimeout(()=>{
   timer=0;if(!canCollapse()){schedule();return}
   state='collapsing';render();
   const finish=()=>{if(state!=='collapsing')return;clearTimeout(collapseTimer);collapseTimer=0;state='compact';render()};
   if(reduced.matches){finish();return}
   root.addEventListener('transitionend',e=>{if(e.target===root&&e.propertyName==='width')finish()},{once:true});
   collapseTimer=setTimeout(finish,900);
  },Math.max(0,deadline-now()));
 }
 function markExplored(at=now()){
  if(!introDone||!context)return;
  if(!meaningful){meaningful=true;idleSince=at;state='expanded-active';render();}
  schedule();
 }
 function controlIntent(){
  if(!introDone||!context)return;
  const at=now();lastControlIntent=at;
  if(state==='compact'||state==='collapsing'){state='expanded-active';idleSince=at;}
  render();schedule();
 }
 function interaction(event){
  if(!event||!context||!introDone)return;
  if(event.kind==='pan'){
   totalPan+=Math.abs(Number(event.dx)||0)+Math.abs(Number(event.dy)||0);
   if(totalPan>=PAN_THRESHOLD)markExplored();
  }else if(event.kind==='zoom'){
   const to=Number(event.to);
   if(Number.isFinite(to)&&Math.abs(to-1)>=ZOOM_THRESHOLD)markExplored();
  }
 }
 function setContext(value){
  const next=Boolean(value);context=next;
  if(next)resume('context');
  else{
   pause('context');clearTimeout(hoverTimer);hoverTimer=0;
   if(hovered){hovered=false;resume('hover');}
  }
  render();if(context)schedule();
 }
 function setBlocked(value){
  blocked=Boolean(value);
  if(blocked)pause('blocked');else resume('blocked');
 }
 function setGestureActive(value,source='spatial'){
  const before=gestureSources.size>0;
  if(value)gestureSources.add(source);else gestureSources.delete(source);
  gestureActive=gestureSources.size>0;
  if(!before&&gestureActive)pause('gesture');
  else if(before&&!gestureActive)resume('gesture');
 }
 function introFinished(){if(introDone)return;introDone=true;state='expanded-intro';render();}
 function open(event){
  if(!context||!introDone)return;
  controlIntent();
  if(event?.detail===0)root.querySelector('#gallery-scale-reset')?.focus({preventScroll:true});
  else openButton.blur();
 }
 openButton.addEventListener('click',open);
 root.addEventListener('click',e=>{if(e.target.closest('button')&&e.target!==openButton)controlIntent()});
 root.addEventListener('pointerdown',event=>{controlPointers.add(event.pointerId);setGestureActive(true,'controls')});
 window.addEventListener('pointerup',event=>{controlPointers.delete(event.pointerId);setGestureActive(controlPointers.size>0,'controls')});
 window.addEventListener('pointercancel',event=>{controlPointers.delete(event.pointerId);setGestureActive(controlPointers.size>0,'controls')});
 window.addEventListener('blur',()=>{controlPointers.clear();setGestureActive(false,'controls')});
 root.addEventListener('focusin',event=>{
  pause('focus');
  if(event.target===openButton){if(openButton.matches(':focus-visible'))open({detail:0});return;}
  controlIntent();
 });
 root.addEventListener('focusout',()=>queueMicrotask(()=>{if(!root.matches(':focus-within'))resume('focus')}));
 root.addEventListener('pointerenter',event=>{
  if(event.pointerType!=='mouse'||!['compact','collapsing'].includes(state))return;
  clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{hovered=true;pause('hover');controlIntent();},HOVER_MS);
 });
 root.addEventListener('pointerleave',()=>{clearTimeout(hoverTimer);hoverTimer=0;if(hovered){hovered=false;resume('hover')}else schedule()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('visibility');else resume('visibility')});
 render();
 return {introFinished,setContext,setBlocked,setGestureActive,interaction,controlIntent,get state(){return state},dispose(){
  clear();clearTimeout(hoverTimer);openButton.removeEventListener('click',open);root.dataset.zoomState='';root.hidden=true;
 }};
}
