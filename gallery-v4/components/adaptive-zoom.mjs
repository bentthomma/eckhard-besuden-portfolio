// Independent of the 30-second quiet-viewing clock. One deadline and one
// optional deliberate-hover timer; no polling or animation-frame loop.
export const ZOOM_PILL=Object.freeze({distance:48,zoomRatio:1.1,delay:12000,controlGrace:2500,hover:180});
export function createAdaptiveZoom({onState,now=()=>Date.now(),setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=id=>clearTimeout(id)}){
 let state='expanded-intro',active=false,visible=false,blocked=false,editorial=false,editorialPending=false,distance=0,zoomTravel=0,deadline=null,lastIntent=-Infinity,timer=null,hoverTimer=null,disposed=false;
 function clear(){if(timer!==null)clearTimer(timer);timer=null;}
 function cancelHover(){if(hoverTimer!==null)clearTimer(hoverTimer);hoverTimer=null;}
 function publish(next){if(state===next)return;state=next;onState(next);}
 function arm(){
  clear();if(disposed||!active||!visible||blocked||state==='compact'||deadline===null)return;
  const remaining=Math.max(deadline,lastIntent+ZOOM_PILL.controlGrace)-now();
  if(remaining<=0){publish('compact');return;}
  timer=setTimer(()=>{timer=null;arm();},remaining);
 }
 function setContext(next){
  if(disposed)return;
  const enteringEditorial=Boolean(next.editorial)&&(!editorial||!active);
  active=Boolean(next.active);visible=next.visible!==false;blocked=Boolean(next.blocked);editorial=Boolean(next.editorial);
  if(!editorial)editorialPending=false;else if(enteringEditorial)editorialPending=true;
  if(!active||!visible||blocked)cancelHover();
  if(active&&visible&&!blocked&&editorialPending){editorialPending=false;publish('compact');}
  arm();
 }
 function explore({distance:delta=0,zoomRatio=1}={}){
  if(disposed||!active||!visible||state!=='expanded-intro')return;
  distance+=Math.max(0,Number.isFinite(delta)?delta:0);
  if(Number.isFinite(zoomRatio)&&zoomRatio>0)zoomTravel+=Math.log(zoomRatio);
  if(distance>=ZOOM_PILL.distance||Math.abs(zoomTravel)>=Math.log(ZOOM_PILL.zoomRatio)-1e-9){
   deadline=now()+ZOOM_PILL.delay;publish('expanded-active');arm();
  }
 }
 function intent(){
  if(disposed||!active||!visible)return false;
  lastIntent=now();editorialPending=false;
  if(state==='compact'){deadline=now()+ZOOM_PILL.delay;publish('expanded-active');}
  else if(deadline!==null)deadline=now()+ZOOM_PILL.delay;
  cancelHover();arm();return true;
 }
 function hover(){
  if(disposed||!active||!visible||blocked||state!=='compact'||hoverTimer!==null)return;
  hoverTimer=setTimer(()=>{hoverTimer=null;if(active&&visible&&!blocked&&state==='compact')intent();},ZOOM_PILL.hover);
 }
 return {setContext,explore,intent,hover,cancelHover,state:()=>state,dispose(){disposed=true;clear();cancelHover();}};
}
