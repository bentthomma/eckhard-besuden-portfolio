import test from 'node:test';import assert from 'node:assert/strict';import {createRandomWall} from './random-wall.mjs';
const w=i=>({path:'assets/bilder/a'+i+'.jpg',file:'a'+i+'.jpg',width:400,height:300,year:2026});const tick=()=>new Promise(r=>setImmediate(r));
test('network failure, inspection hold, prepare and manual selection preserve artwork identity',async()=>{
 let now=0,attempts=0,current={work:w(0)},commitCount=0,status,disposed=0;
 const c=createRandomWall({initial:current,interval:100,clock:()=>now,reduced:()=>false,loadPool:async()=>[w(0),w(1),w(2),w(3)],prepare:async work=>{if(++attempts===1)throw Error('simulated offline');return{work}},begin:()=>{},applyFade:()=>{},commit:(a,b)=>{current=b;commitCount++},discard:()=>disposed++,request:()=>{},onStatus:s=>status=s});
 try{c.update(now,{near:true});await tick();assert.equal(c.current.work.path,w(0).path);assert.equal(status.failures,1);now=3600;c.update(now,{near:true,held:true});await tick();assert.equal(status.phase,'ready');c.update(now,{near:true,held:true});assert.equal(commitCount,0);assert(c.next());c.update(now,{near:true,held:true});assert.equal(status.phase,'switching');now=4400;c.update(now,{near:true,held:true});assert.equal(commitCount,1);assert.notEqual(current.work.path,w(0).path);c.pause();now=6000;c.update(now,{near:true});assert.equal(commitCount,1);c.resume();}finally{c.dispose()}
});
