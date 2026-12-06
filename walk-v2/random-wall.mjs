import {AUTO_INTERVAL,SWITCH_DURATION,shuffleBag,canSwitch,dissolve,ease} from './wall-model.mjs';
// One prepared candidate at most. A pending network/decode error cannot alter
// the currently installed work or the wall's hit targets.
export function createRandomWall({initial,loadPool,prepare,begin,applyFade,commit,discard,rollback,request,onStatus=()=>{},interval=AUTO_INTERVAL,prefetchLead=Infinity,reduced=()=>false,clock=()=>performance.now()}){
 let current=initial,bag=null,candidate=null,transition=null,job=null,due=0,retry=0,timer=0,manual=false,disposed=false,pauseAt=null,swaps=0,failures=0;
 function status(){onStatus({current:current.work.path,candidate:candidate?.work.path||'',phase:transition?'switching':candidate?'ready':job?'loading':'idle',swaps,failures,manual})}
 function wake(at){if(timer)clearTimeout(timer);timer=0;if(disposed||pauseAt!==null)return;timer=setTimeout(()=>{timer=0;request()},Math.max(30,at-clock()))}
 function startPrepare(){
  if(disposed||job||candidate||transition||pauseAt!==null)return;
  const controller=new AbortController(),item={controller};job=item;status();
  const timeout=setTimeout(()=>controller.abort(),15000);
  (async()=>{let result=null;try{
    if(!bag){const pool=await loadPool();if(controller.signal.aborted||disposed||job!==item)return;bag=shuffleBag(pool,{current:current.work.path})}
    const work=bag.next();if(!work)throw Error('No eligible next painting');
    result=await prepare(work,controller.signal);if(disposed||controller.signal.aborted||job!==item){if(result)discard(result);return}
    candidate=result;result=null;retry=0;
  }catch(e){if(result)discard(result);if(!disposed&&job===item){retry=clock()+3500;failures++;console.warn('Random wall retained previous painting',e.message)}}
  finally{clearTimeout(timeout);if(job===item)job=null;if(!disposed){status();request()}}})();
 }
 function finish(){if(!transition)return current;if(transition.reverse)return finishReverse();const t=transition;transition=null;applyFade(t.old,t.next,1,0);commit(t.old,t.next);current=t.next;candidate=null;manual=false;swaps++;due=clock()+interval;status();request();return current}
 // A click during a dissolve always inspects the still-current work. Reverse
 // from the last rendered opacities instead of jumping to the incoming image.
 function finishReverse(){const t=transition;if(!t)return current;transition=null;applyFade(t.old,t.next,0,1);if(rollback){rollback(t.old,t.next);candidate=t.next}else{discard(t.next);candidate=null}manual=false;due=clock()+interval;status();request();return current}
 function holdCurrent(){const t=transition;if(!t||t.reverse)return current;if(reduced())return finishReverse();t.reverse={start:clock(),duration:Math.max(180,Math.min(420,(clock()-t.start)*.65)),incoming:t.incoming,outgoing:t.outgoing};status();request();return current}
 function update(now,{near=false,prefetch=near,held=false}={}){
  if(disposed||pauseAt!==null)return false;
  if(timer){clearTimeout(timer);timer=0}
  if(transition){if(reduced()){finish();return true}const t=transition;if(t.reverse){const r=t.reverse,f=ease((now-r.start)/r.duration);applyFade(t.old,t.next,r.incoming*(1-f),r.outgoing+(1-r.outgoing)*f);if(f>=1)finishReverse();return true}const value=dissolve(now,t.start);t.incoming=value.incoming;t.outgoing=value.outgoing;applyFade(t.old,t.next,t.incoming,t.outgoing);if(value.done)finish();return true}
  if(near){if(!due)due=now+interval}else if(!manual)due=0;
  const want=manual||(prefetch&&(!Number.isFinite(prefetchLead)||!!due&&now>=due-prefetchLead));if(want&&!candidate&&!job&&now>=retry)startPrepare();
  if(canSwitch({now,due:due||Infinity,near,held,ready:!!candidate,manual})){
   transition={old:current,next:candidate,start:now,incoming:0,outgoing:1,reverse:null};candidate=null;begin(transition.old,transition.next);status();
   if(reduced())finish();else applyFade(transition.old,transition.next,0,1);
   return true
  }
  if(want&&!job&&!candidate&&retry>now)wake(retry);
  else if(near&&prefetch&&!want&&!candidate&&!job&&due>now)wake(due-prefetchLead);
  else if(near&&!held&&candidate&&due>now)wake(due);
  return false
 }
 function next(){if(disposed||pauseAt!==null||transition||manual)return false;manual=true;retry=0;status();request();return true}
 function pause(){if(pauseAt!==null)return;pauseAt=clock();if(timer)clearTimeout(timer);timer=0;if(job){job.controller.abort();job=null}status()}
 function resume(){if(pauseAt===null)return;const gap=clock()-pauseAt;pauseAt=null;if(due)due+=gap;if(transition){transition.start+=gap;if(transition.reverse)transition.reverse.start+=gap}request()}
 function dispose(){disposed=true;if(timer)clearTimeout(timer);timer=0;job?.controller.abort();job=null;if(candidate)discard(candidate);if(transition)discard(transition.next);candidate=null;transition=null}
 status();return{update,next,pause,resume,dispose,finish,holdCurrent,get current(){return current},get transitioning(){return !!transition}};
}
