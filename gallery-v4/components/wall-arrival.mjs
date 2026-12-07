// A short, event-driven hold while the opaque transition protects the
// destination. A slow or failed asset never traps navigation indefinitely.
export const ARRIVAL=Object.freeze({coverage:.84,timeout:760});
export function visibleCoverage(nodes,camera,g){
 let expected=0,decoded=0;
 for(const n of nodes){
  if(!n.im)continue;
  const {x,y,width,height}=n.box,left=x-camera.x+g.w/2,top=y-camera.y+g.h/2;
  const area=Math.max(0,Math.min(left+width,g.w)-Math.max(left,0))*Math.max(0,Math.min(top+height,g.h)-Math.max(top,0));
  expected+=area;if(n.el.classList.contains('loaded'))decoded+=area;
 }
 return expected?Math.min(1,decoded/expected):1;
}
export function waitForArtworkArrival({measure,subscribe,signal,coverage=ARRIVAL.coverage,timeout=ARRIVAL.timeout,setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=id=>clearTimeout(id)}){
 if(signal?.aborted)return Promise.resolve('aborted');
 if(measure()>=coverage)return Promise.resolve('ready');
 return new Promise(resolve=>{
  let timer=null,unsubscribe=null,done=false;
  function finish(status){if(done)return;done=true;if(timer!==null)clearTimer(timer);unsubscribe?.();signal?.removeEventListener('abort',abort);resolve(status);}
  const abort=()=>finish('aborted');
  const check=()=>{if(measure()>=coverage)finish('ready');};
  unsubscribe=subscribe(check);timer=setTimer(()=>finish('timeout'),timeout);
  signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)abort();else check();
 });
}
export const WALL_EXIT=Object.freeze({duration:740,stagger:180,step:24});
export function wallExitTiming(index){return {duration:WALL_EXIT.duration,delay:Math.min(WALL_EXIT.stagger,index*WALL_EXIT.step)};}
