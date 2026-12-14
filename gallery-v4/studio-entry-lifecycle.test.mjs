import test from 'node:test';
import assert from 'node:assert/strict';
import {createSessionRefresh,studioUnlockDestination} from './components/studio-entry-state.mjs';
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
const owner={authenticated:false,ownerRemembered:true};
test('concurrent focus, pageshow and hash checks share the same result before routing',async()=>{
 const d=deferred();let reads=0,session=null;
 const {refresh}=createSessionRefresh(()=>{reads++;return d.promise},data=>{session=data});
 const a=refresh(),b=refresh(),c=refresh();assert.equal(a,b);assert.equal(b,c);
 await Promise.resolve();assert.equal(reads,1);
 d.resolve(owner);assert.deepEqual(await Promise.all([a,b,c]),[true,true,true]);
 assert.equal(studioUnlockDestination(session),'/zugang/');
});
test('cookie changes force a fresh request after the previous one settles',async()=>{
 const first=deferred(),next=deferred();let reads=0;const seen=[];
 const {refresh,afterChange}=createSessionRefresh(()=>++reads===1?first.promise:next.promise,data=>seen.push(data));
 const a=refresh(),b=afterChange();await Promise.resolve();assert.equal(reads,1);
 first.resolve({authenticated:false});await a;await Promise.resolve();assert.equal(reads,2);
 const artist={authenticated:true,role:'artist'};next.resolve(artist);assert.equal(await b,true);assert.equal(seen.at(-1),artist);
});
test('HTTP failure, network rejection and malformed session leave the last verified state intact',async()=>{
 let calls=0;const seen=[];const results=[()=>owner,()=>null,()=>{throw Error('offline')},()=>({role:'owner'}),()=>({authenticated:false})];
 const {refresh}=createSessionRefresh(()=>results[calls++](),data=>seen.push(data));
 assert.equal(await refresh(),true);assert.equal(await refresh(),false);assert.equal(await refresh(),false);assert.equal(await refresh(),false);assert.equal(await refresh(),true);
 assert.deepEqual(seen,[owner,{authenticated:false}]);
});
test('verified owner and artist go to the protected studio; remembered owner goes to login',()=>{
 assert.equal(studioUnlockDestination({authenticated:true,role:'owner'}),'/atelier/');
 assert.equal(studioUnlockDestination({authenticated:true,role:'artist'}),'/atelier/');
 assert.equal(studioUnlockDestination(owner),'/zugang/');
 assert.equal(studioUnlockDestination({authenticated:false,registered:true}),null);
 assert.equal(studioUnlockDestination(null),null);
});
