import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulationAudio} from './simulation-audio.mjs';

// Deterministic controller tests; no browser playback, listening or device claim.
// build.mjs separately verifies the checked-in original voice asset bytes/hashes.
function element(){
 const node=new EventTarget();
 return Object.assign(node,{dataset:{},attributes:{},textContent:'',querySelector:()=>null,setAttribute(k,v){this.attributes[k]=v}});
}
async function fixture(options,run){
 const trace={fetches:[],tones:[],voices:[],contexts:0,resumes:0,suspends:0,preference:options.preference??null};
 const names=['document','window','localStorage','fetch'],prior=new Map(names.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const doc=Object.assign(new EventTarget(),{hidden:false});
 const tick=()=>new Promise(ok=>setImmediate(ok));
 let context,releaseResume;const releaseFetch=[];
 class FakeAudio {
  state=options.startSuspended?'suspended':'running';currentTime=0;destination={};
  constructor(){trace.contexts++;context=this}
  createGain(){return {gain:{value:1,setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}
  createOscillator(){const n={frequency:{setValueAtTime(){}},started:false,cancelled:false,connect(){},disconnect(){},start(){this.started=true;trace.tones.push(this)},stop(t){if(t===undefined)this.cancelled=true}};return n}
  createBufferSource(){return {buffer:null,started:false,stopped:false,connect(){},disconnect(){},start(){this.started=true;trace.voices.push(this)},stop(){this.stopped=true},end(){this.onended?.()}}}
  async decodeAudioData(bytes){if(options.decodeFailure)throw Error('decode failed');return {duration:1,name:new TextDecoder().decode(bytes)}}
  async resume(){trace.resumes++;if(options.delayedResume)await new Promise(ok=>releaseResume=ok);this.state='running';this.onstatechange?.()}
  async suspend(){trace.suspends++;this.state='suspended';this.onstatechange?.()}
 }
 const root=element(),button=element(),menuButton=element(),caption=element();
 try{
  const globals={document:doc,window:options.noAudio?{}:{AudioContext:FakeAudio},localStorage:{getItem:()=>trace.preference,setItem:(_k,v)=>{trace.preference=v}},fetch:async url=>{trace.fetches.push(url);if(options.delayedFetch)await new Promise(ok=>releaseFetch.push(ok));return {ok:!options.fetchFailure,arrayBuffer:async()=>new TextEncoder().encode(url).buffer}}};
  for(const k of names)Object.defineProperty(globalThis,k,{configurable:true,value:globals[k]});
  const audio=createSimulationAudio({root,button,menuButton,caption});
  await run({audio,root,button,menuButton,caption,trace,tick,click:(e=button)=>e.dispatchEvent(new Event('click')),visibility:hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'))},get context(){return context},releaseResume:()=>releaseResume?.(),releaseFetch:()=>releaseFetch.forEach(ok=>ok())});
 }finally{for(const [k,d] of prior){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}}
}
const paths=['/audio/initializing.mp3','/audio/construct.mp3','/audio/ready.mp3'];
const starts=f=>f.trace.tones.length+f.trace.voices.length;

test('Audio opt-in loads original clips once, phase voice queue deduplicates and mute cancels playback',async()=>{
 await fixture({},async f=>{
  f.audio.begin();assert.equal(f.root.dataset.audio,'muted');assert.equal(f.trace.contexts,0);assert.deepEqual(f.trace.fetches,[]);
  f.click();await f.tick();assert.equal(f.root.dataset.audio,'ready');assert.deepEqual(f.trace.fetches,paths);assert.equal(f.trace.preference,'on');assert.equal(f.trace.voices.length,1);
  assert.equal(f.trace.voices[0].buffer.name,paths[0]);assert.equal(f.button.attributes['aria-pressed'],'true');assert.equal(f.menuButton.attributes['aria-pressed'],'true');
  f.audio.setPhase('construct');f.audio.setPhase('construct');assert.equal(f.trace.voices.length,1);
  f.trace.voices[0].end();assert.equal(f.trace.voices.length,2);assert.equal(f.trace.voices[1].buffer.name,paths[1]);
  f.audio.finish();f.trace.voices[1].end();assert.equal(f.trace.voices.length,3);assert.equal(f.trace.voices[2].buffer.name,paths[2]);
  f.click(f.menuButton);assert.equal(f.root.dataset.audio,'muted');assert.equal(f.trace.preference,'off');assert(f.trace.voices[2].stopped);assert(f.trace.tones.every(n=>n.cancelled));assert.equal(f.root.dataset.voice,undefined);
  const resumes=f.trace.resumes;f.visibility(true);f.visibility(false);await f.tick();assert.equal(f.trace.resumes,resumes);assert.equal(f.context.state,'suspended');
 });
});
test('Audio visibility pause prevents new playback and abort cancels current source and queue',async()=>{
 await fixture({preference:'on'},async f=>{
  f.audio.begin();await f.tick();assert.equal(f.trace.voices.length,1);f.audio.setPhase('construct');
  f.visibility(true);assert.equal(f.context.state,'suspended');const n=starts(f);f.audio.setPhase('interface');assert.equal(starts(f),n);
  f.visibility(false);await f.tick();assert.equal(f.context.state,'running');assert.equal(starts(f),n);
  f.audio.abort();assert(f.trace.voices[0].stopped);assert.equal(f.root.dataset.voice,undefined);assert.equal(f.caption.textContent,'Simulation unavailable.');
  f.trace.voices[0].end();assert.equal(starts(f),n);assert(f.trace.tones.every(t=>t.cancelled));
 });
});
for(const option of ['fetchFailure','decodeFailure'])test('Audio unavailable after '+option+' stays silent through phases, visibility and toggle',async()=>{
 await fixture({[option]:true},async f=>{
  f.audio.begin();f.click();await f.tick();assert.equal(f.root.dataset.audio,'unavailable');assert.equal(f.button.attributes['aria-pressed'],'false');
  const n=starts(f),r=f.trace.resumes;f.audio.setPhase('construct');f.click();f.audio.finish();f.visibility(true);f.visibility(false);await f.tick();
  assert.equal(starts(f),n,'unavailable audio must not schedule new cues');assert.equal(f.trace.resumes,r,'unavailable audio must not resume');assert.equal(f.context.state,'suspended');assert(f.trace.tones.every(t=>t.cancelled));assert.equal(f.button.attributes['aria-disabled'],'true');assert.equal(f.menuButton.attributes['aria-disabled'],'true');assert.equal(f.trace.voices.length,0);assert.equal(f.root.dataset.ready,'true');
 });
});
test('Audio rejection before a pending resume settles cannot revive the failed context',async()=>{
 await fixture({fetchFailure:true,startSuspended:true,delayedResume:true},async f=>{
  f.audio.begin();f.click();await f.tick();assert.equal(f.root.dataset.audio,'unavailable');const n=starts(f);f.releaseResume();await f.tick();
  assert.equal(f.context.state,'suspended');f.audio.setPhase('construct');f.audio.finish();assert.equal(starts(f),n);assert.equal(f.root.dataset.audio,'unavailable');
 });
});
test('Audio unavailable without AudioContext does not fetch or block Genesis completion',async()=>{
 await fixture({noAudio:true},async f=>{f.audio.begin();f.click();assert.equal(f.root.dataset.audio,'unavailable');f.audio.finish();assert.equal(f.root.dataset.ready,'true');assert.equal(f.trace.contexts,0);assert.deepEqual(f.trace.fetches,[]);assert.equal(starts(f),0)});
});

test('Audio failure arriving after mute reports unavailable consistently without restoring consent',async()=>{
 await fixture({fetchFailure:true,delayedFetch:true},async f=>{
  f.audio.begin();f.click();f.click();assert.equal(f.trace.preference,'off');assert.equal(f.root.dataset.audio,'muted');
  f.releaseFetch();await f.tick();assert.equal(f.root.dataset.audio,'unavailable');assert.equal(f.button.textContent,'Ton nicht verfügbar');assert.equal(f.menuButton.textContent,'Ton nicht verfügbar');assert.equal(f.button.attributes['aria-disabled'],'true');assert.equal(f.audio.enabled,false);const n=starts(f),r=f.trace.resumes;f.visibility(true);f.visibility(false);f.audio.finish();await f.tick();assert.equal(starts(f),n);assert.equal(f.trace.resumes,r);assert.equal(f.trace.preference,'off');
 });
});

test('Audio activation settling after a visibility pause cannot restart the hidden context',async()=>{
 await fixture({startSuspended:true,delayedResume:true},async f=>{
  f.audio.begin();f.click();await f.tick();f.visibility(true);
  const n=starts(f);f.releaseResume();await f.tick();
  assert.equal(f.context.state,'suspended','a late resume must respect the latest visibility pause');
  f.audio.setPhase('construct');f.audio.finish();await f.tick();assert.equal(starts(f),n);
 });
});

test('Audio fallback abort suspends the active context and preserves the terminal caption',async()=>{
 await fixture({preference:'on'},async f=>{
  f.audio.begin();await f.tick();assert.equal(f.root.dataset.audio,'ready');f.audio.setPhase('construct');const n=starts(f),r=f.trace.resumes;
  f.audio.abort();assert.equal(f.context.state,'suspended','fallback must suspend the active context');assert.equal(f.root.dataset.audio,'unavailable');assert.equal(f.button.attributes['aria-pressed'],'false');assert.equal(f.menuButton.attributes['aria-disabled'],'true');assert(f.trace.voices[0].stopped);assert(f.trace.tones.every(t=>t.cancelled));
  f.audio.setPhase('ready');f.audio.finish();f.click();f.visibility(true);f.visibility(false);await f.tick();assert.equal(starts(f),n);assert.equal(f.trace.resumes,r);assert.equal(f.caption.textContent,'Simulation unavailable.');assert.equal(f.root.dataset.voice,undefined);assert.equal(f.root.dataset.ready,'true');assert.equal(f.trace.preference,'on');
 });
});

test('Audio fallback abort cannot be undone by pending activation or voice loading',async()=>{
 await fixture({startSuspended:true,delayedResume:true,delayedFetch:true},async f=>{
  f.audio.begin();f.click();await f.tick();const n=starts(f),r=f.trace.resumes;f.audio.abort();
  f.releaseFetch();f.releaseResume();await f.tick();assert.equal(f.context.state,'suspended','late activation must not revive an aborted simulation');assert.equal(f.root.dataset.audio,'unavailable');assert.equal(f.root.dataset.voice,undefined);assert.equal(f.caption.textContent,'Simulation unavailable.');
  f.click(f.menuButton);f.visibility(true);f.visibility(false);f.audio.setPhase('construct');await f.tick();assert.equal(starts(f),n);assert.equal(f.trace.resumes,r);assert.equal(f.trace.preference,'on');assert.equal(f.caption.textContent,'Simulation unavailable.');
 });
});
