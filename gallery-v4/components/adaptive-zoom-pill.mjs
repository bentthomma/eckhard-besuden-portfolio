const IDLE_MS=12_000,CONTROL_QUIET_MS=2_500,HOVER_MS=180,PAN_THRESHOLD=48,ZOOM_THRESHOLD=.10;
export function mountAdaptiveZoomPill({root,openButton,compactValue,reduced,getLanguage=()=>document.documentElement.lang}){
 let state='intro-hidden',context=false,blocked=false,introDone=false,meaningful=false,gestureActive=false,contextOffAt=0,blockedOffAt=0;
 let totalPan=0,idleSince=0,lastControlIntent=0,timer=0,collapseTimer=0,hoverTimer=0,hovered=false;
 const gestureSources=new Set(),controlPointers=new Set();
 const now=()=>Date.now(),lang=()=>getLanguage()==='en'?'en':'de';
 function words(de,en){return lang()==='en'?en:de}
 function clear(){clearTimeout(timer);timer=0;clearTimeout(collapseTimer);collapseTimer=0}
 function render(){
  root.dataset.zoomState=state;
  root.hidden=!context||!introDone;
  const compactState=state==='compact'||state==='collapsing';
  openButton.setAttribute('aria-expanded',String(!compactState));
  openButton.hidden=!compactState;
  if(compactState)openButton.setAttribute('aria-label',words('Zoomsteuerung öffnen','Open zoom controls'));
 }
 function canCollapse(){return introDone&&context&&!blocked&&!gestureActive&&!hovered&&!root.matches(':focus-within')&&state==='expanded-active'&&meaningful&&!document.hidden}
 function schedule(){
  clear();if(!canCollapse())return;
  const deadline=Math.max(idleSince+IDLE_MS,lastControlIntent+CONTROL_QUIET_MS);
  timer=setTimeout(()=>{timer=0;if(!canCollapse()){schedule();return}state='collapsing';render();const finish=()=>{if(state!=='collapsing')return;clearTimeout(collapseTimer);collapseTimer=0;state='compact';render()};if(reduced.matches){finish();return}root.addEventListener('transitionend',e=>{if(e.target===root&&e.propertyName==='width')finish()},{once:true});collapseTimer=setTimeout(finish,900)},Math.max(0,deadline-now()));
 }
 function markExplored(at=now()){
  if(!introDone||!context)return;
  if(!meaningful){meaningful=true;idleSince=at;state='expanded-active';render()}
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
  const next=Boolean(value),at=now();
  if(context&&!next)contextOffAt=at;
  else if(!context&&next&&contextOffAt){
   const pausedFor=Math.max(0,at-contextOffAt);
   if(meaningful)idleSince+=pausedFor;
   if(lastControlIntent)lastControlIntent+=pausedFor;
   contextOffAt=0;
  }
  context=next;
  if(!context){clear();clearTimeout(hoverTimer);hovered=false;if(state==='collapsing')state='compact'}
  render();if(context)schedule();
 }
 function setBlocked(value){
  const next=Boolean(value),at=now();
  if(context&&blocked!==next){
   if(next)blockedOffAt=at;
   else if(blockedOffAt){
    const pausedFor=Math.max(0,at-blockedOffAt);
    if(meaningful)idleSince+=pausedFor;
    if(lastControlIntent)lastControlIntent+=pausedFor;
    blockedOffAt=0;
   }
  }else if(!context&&!next)blockedOffAt=0;
  blocked=next;if(blocked)clear();else schedule();
 }
 function setGestureActive(value,source='spatial'){if(value)gestureSources.add(source);else gestureSources.delete(source);gestureActive=gestureSources.size>0;if(gestureActive)clear();else schedule()}
 function introFinished(){if(introDone)return;introDone=true;state='expanded-intro';render()}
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
  if(event.target===openButton){if(openButton.matches(':focus-visible'))open({detail:0});return;}
  controlIntent();
 });
 root.addEventListener('focusout',()=>queueMicrotask(schedule));
 root.addEventListener('pointerenter',e=>{
  if(e.pointerType!=='mouse'||state!=='compact')return;
  clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{hovered=true;controlIntent()},HOVER_MS);
 });
 root.addEventListener('pointerleave',()=>{clearTimeout(hoverTimer);hovered=false;schedule()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();else schedule()});
 render();
 return {introFinished,setContext,setBlocked,setGestureActive,interaction,controlIntent,get state(){return state}};
}
