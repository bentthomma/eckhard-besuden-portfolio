import test from 'node:test';
import assert from 'node:assert/strict';
import {galleryIntro,genesisState,GENESIS_END,REDUCED_GENESIS_END} from './gallery-intro.mjs';

// Deterministic controller regression, not a physical browser-tab or audible
// playback measurement. walk.mjs suppresses rendering while document.hidden.
function node(inert=false){
 const e=new EventTarget(),css=new Map(),classes=new Set();
 Object.assign(e,{inert,hidden:false,dataset:{},textContent:'',
  style:{setProperty:(k,v)=>css.set(k,v),removeProperty:k=>css.delete(k),getPropertyValue:k=>css.get(k)||''},
  classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
  setAttribute(){}});
 return e;
}
function fixture(reducedMotion,run){
 const ids=Object.fromEntries(['gallery-intro','intro-title','genesis-caption','genesis-status','genesis-progress','genesis-skip','genesis-percent','gallery-pill'].map(id=>[id,node()]));
 const doc=new EventTarget(),stage=node(),top=node(true),meta=node();
 Object.assign(doc,{hidden:false,documentElement:node(),getElementById:id=>ids[id]||null,
  querySelector:s=>s==='.top'?top:s==='meta[name="theme-color"]'?meta:null});
 const reduced=Object.assign(new EventTarget(),{matches:reducedMotion});
 const calls=[];let now=1000,requests=0,finished=0;
 const audio=Object.fromEntries(['begin','pause','resume','setPhase','finish'].map(k=>[k,(...a)=>calls.push([k,...a])]));
 const originals=new Map(['document','performance'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 try{
  Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
  Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>now}});
  const intro=galleryIntro({stage,reduced,audio,request:()=>requests++,onFinish:()=>finished++});
  const f={intro,ids,doc,stage,top,reduced,calls,advance:ms=>{now+=ms;return now},frame:()=>intro.frame(now),
   visibility:hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'))},
   get requests(){return requests},get finished(){return finished}};
  intro.begin(now);intro.begin(now);
  run(f);
 }finally{
  for(const [k,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,k,descriptor);else delete globalThis[k]}
 }
}
for(const reduced of [false,true])test('Genesis '+(reduced?'reduced-motion':'normal')+' timeline excludes hidden time and restores interaction once',()=>{
 fixture(reduced,f=>{
  const {intro,stage,top,ids,doc,calls}=f,end=reduced?REDUCED_GENESIS_END:GENESIS_END;
  assert.equal(calls.filter(c=>c[0]==='begin').length,1);
  assert.equal(stage.inert,true);assert.equal(top.inert,true);assert.equal(ids['gallery-pill'].inert,true);
  f.advance(400);assert.equal(f.frame(),true);
  const before={...intro.state},progress=doc.documentElement.dataset.introProgress;
  f.visibility(true);assert.deepEqual(calls.at(-1),['pause']);
  // Actual gallery frame() is suspended while the document is hidden.
  f.advance(end+10000);assert.deepEqual(intro.state,before);
  f.visibility(false);assert.deepEqual(calls.at(-1),['resume']);
  assert.equal(f.frame(),true);assert.deepEqual(intro.state,before);
  assert.equal(doc.documentElement.dataset.introProgress,progress);
  // Exercise a second visibility cycle, not just a single initial pause.
  f.advance(150);assert.equal(f.frame(),true);assert.deepEqual(intro.state,genesisState(550,reduced));
  f.visibility(true);f.advance(2500);f.visibility(false);
  assert.equal(f.frame(),true);assert.deepEqual(intro.state,genesisState(550,reduced));
  assert.equal(calls.filter(c=>c[0]==='pause').length,2);
  assert.equal(calls.filter(c=>c[0]==='resume').length,2);
  f.advance(end-550);assert.equal(f.frame(),false);
  assert.equal(intro.active,false);assert.equal(f.finished,1);
  assert.equal(stage.inert,false);assert.equal(top.inert,true);assert.equal(ids['gallery-pill'].inert,false);
  assert.equal(ids['gallery-intro'].hidden,true);assert.equal(ids['genesis-skip'].hidden,true);
  assert.equal(doc.documentElement.dataset.intro,'done');assert.equal(doc.documentElement.dataset.introProgress,'1.0000');
  assert.deepEqual(calls.filter(c=>c[0]==='finish'),[['finish',false]]);
  const n=calls.length,requests=f.requests;
  f.visibility(true);f.visibility(false);f.reduced.dispatchEvent(new Event('change'));ids['genesis-skip'].dispatchEvent(new Event('click'));intro.finish();
  assert.equal(calls.length,n);assert.equal(f.requests,requests);assert.equal(f.finished,1);
 });
});
test('Explicit Genesis skip restores interaction even after a pause and never finishes twice',()=>{
 fixture(false,f=>{
  f.advance(500);f.frame();f.visibility(true);f.advance(4000);f.visibility(false);
  f.ids['genesis-skip'].dispatchEvent(new Event('click'));
  assert.equal(f.intro.active,false);assert.equal(f.stage.inert,false);assert.equal(f.top.inert,true);
  assert.equal(f.ids['gallery-pill'].inert,false);
  assert.deepEqual(f.calls.filter(c=>c[0]==='finish'),[['finish',true]]);
  f.intro.finish();assert.equal(f.finished,1);
 });
});
