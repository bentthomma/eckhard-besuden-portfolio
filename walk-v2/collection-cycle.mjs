// A single sequential worker rotates the collection; the artwork controller
// retains the current canvas until the next original is ready.
// Clock is monotonic and the schedule is per visitor/session.
import {AUTO_INTERVAL} from './wall-model.mjs';
export function createCollectionCycle({slots,open,isHeld,request,onStatus=()=>{},interval=AUTO_INTERVAL,stagger=380,clock=()=>performance.now()}){
 let due=clock()+interval,queue=[],active=null,timer=0,paused=false,disposed=false,cycle=0,swaps=0,failures=0,nextAt=0;
 function report(){onStatus({cycle,swaps,failures,pending:queue.length+Number(!!active),active:active?.slot??null})}
 function wake(at){if(timer)clearTimeout(timer);timer=0;if(disposed||paused)return;timer=setTimeout(()=>{timer=0;request()},Math.max(30,at-clock()))}
 function retire(now,requeue=false){if(!active)return;const old=active;active=null;old.wall.dispose();if(requeue)queue.push(old.slot);nextAt=now+stagger;report()}
 function update(now){
  if(disposed||paused)return false;
  if(timer){clearTimeout(timer);timer=0}
  if(!active&&!queue.length&&now>=due){queue=slots.slice();cycle++;due=now+interval;report()}
  if(active){
   const a=active,held=isHeld(a.slot);
   if(held){
    if(a.wall.transitioning){a.wall.holdCurrent();return a.wall.update(now,{near:false,prefetch:false,held:true})}
    retire(now,true);
   }else{
    const changed=a.wall.update(now,{near:false,prefetch:true,held:false});
    if(a.status?.swaps>0){swaps++;retire(now)}
    else if((a.status?.failures||0)>=3){failures++;retire(now)}
    else return changed;
    if(changed){wake(nextAt);return true}
   }
  }
  if(!queue.length){wake(due);return false}
  if(now<nextAt){wake(nextAt);return false}
  const index=queue.findIndex(s=>!isHeld(s));
  if(index<0){wake(now+1000);return false}
  const slot=queue.splice(index,1)[0],record={slot,wall:null,status:null};
  try{
   record.wall=open(slot,s=>{record.status=s;request()});
   active=record;record.wall.next();report();return record.wall.update(now,{near:false,prefetch:true,held:false})
  }catch(e){record.wall?.dispose();active=null;failures++;nextAt=now+1000;report();wake(nextAt);return false}
 }
 function hold(slot){if(active?.slot===slot)active.wall.holdCurrent()}
 function pause(){if(paused||disposed)return;paused=true;if(timer)clearTimeout(timer);timer=0;active?.wall.pause()}
 function resume(){if(!paused||disposed)return;paused=false;active?.wall.resume();request()}
 function dispose(){disposed=true;if(timer)clearTimeout(timer);timer=0;active?.wall.dispose();active=null;queue=[]}
 report();return{update,hold,pause,resume,dispose};
}
