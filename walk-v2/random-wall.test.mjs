import test from 'node:test';import assert from 'node:assert/strict';import {createRandomWall} from './random-wall.mjs';
const w=i=>({path:'assets/bilder/a'+i+'.jpg',file:'a'+i+'.jpg',width:400,height:300,year:2026});const tick=()=>new Promise(r=>setImmediate(r));
test('network failure, inspection hold, prepare and manual selection preserve artwork identity',async()=>{
 let now=0,attempts=0,current={work:w(0)},commitCount=0,status,disposed=0;
 const c=createRandomWall({initial:current,interval:100,clock:()=>now,reduced:()=>false,loadPool:async()=>[w(0),w(1),w(2),w(3)],prepare:async work=>{if(++attempts===1)throw Error('simulated offline');return{work}},begin:()=>{},applyFade:()=>{},commit:(a,b)=>{current=b;commitCount++},discard:()=>disposed++,request:()=>{},onStatus:s=>status=s});
 try{c.update(now,{near:true});await tick();assert.equal(c.current.work.path,w(0).path);assert.equal(status.failures,1);now=3600;c.update(now,{near:true,held:true});await tick();assert.equal(status.phase,'ready');c.update(now,{near:true,held:true});assert.equal(commitCount,0);assert(c.next());c.update(now,{near:true,held:true});assert.equal(status.phase,'switching');now=4400;c.update(now,{near:true,held:true});assert.equal(commitCount,1);assert.notEqual(current.work.path,w(0).path);c.pause();now=6000;c.update(now,{near:true});assert.equal(commitCount,1);c.resume();}finally{c.dispose()}
});

test('selecting current artwork mid-dissolve reverses continuously and retains prepared next',async()=>{
 let now=0,prepares=0,commits=0,rollbacks=0,lastFade,disposed=0,status;
 const initial={work:w(0)};
 const c=createRandomWall({initial,interval:100,clock:()=>now,loadPool:async()=>[w(0),w(1)],prepare:async work=>{prepares++;return{work}},begin:()=>{},applyFade:(a,b,i,o)=>{lastFade=[i,o]},commit:()=>commits++,rollback:()=>rollbacks++,discard:()=>disposed++,request:()=>{},onStatus:s=>status=s});
 try{
  c.update(now,{near:true});await tick();
  now=100;c.update(now,{near:true});
  now=450;c.update(now,{near:true});const before=lastFade.slice();
  assert(before[0]>0&&before[1]>0);
  assert.equal(c.holdCurrent(),initial);c.update(now,{near:true,held:true});assert.deepEqual(lastFade,before);
  now=510;c.update(now,{near:true,held:true});assert(lastFade[0]<before[0]);assert(lastFade[1]>before[1]);assert.equal(c.current,initial);
  c.pause();now=2000;c.resume();c.update(now,{near:true,held:true});assert(c.transitioning);
  now=2500;c.update(now,{near:true,held:true});assert.equal(c.current,initial);assert.deepEqual(lastFade,[0,1]);assert.equal(rollbacks,1);assert.equal(commits,0);assert.equal(status.phase,'ready');assert.equal(prepares,1);
  assert(c.next());c.update(now,{near:true,held:true});now=3300;c.update(now,{near:true,held:true});assert.equal(commits,1);assert.equal(prepares,1);assert.equal(c.current.work.path,w(1).path);assert.equal(disposed,0);
 }finally{c.dispose()}
});
