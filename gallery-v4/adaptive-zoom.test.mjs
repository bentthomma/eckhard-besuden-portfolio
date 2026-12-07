import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {createAdaptiveZoom,ZOOM_PILL} from './components/adaptive-zoom.mjs';
import {createViewingMode} from './components/viewing-mode.mjs';
function clock(){let t=0,id=0;const jobs=new Map();return {now:()=>t,setTimer:(fn,ms)=>{jobs.set(++id,{fn,time:t+ms});return id;},clearTimer:k=>jobs.delete(k),count:()=>jobs.size,advance(ms){const end=t+ms;for(;;){const next=[...jobs].sort((a,b)=>a[1].time-b[1].time)[0];if(!next||next[1].time>end)break;t=next[1].time;jobs.delete(next[0]);next[1].fn();}t=end;}};}
function fixture(){const c=clock(),states=[],z=createAdaptiveZoom({...c,onState:s=>states.push(s)});const context={active:true,visible:true,blocked:false,editorial:false};z.setContext(context);return {c,z,states,context};}
test('intro remains expanded indefinitely without meaningful user exploration; cumulative 48px starts one 12s deadline',()=>{
 const {c,z,states}=fixture();c.advance(60000);assert.equal(c.count(),0);z.explore({distance:47});c.advance(60000);assert.equal(z.state(),'expanded-intro');z.explore({distance:1});assert.equal(z.state(),'expanded-active');
 c.advance(11000);z.explore({distance:800});c.advance(999);assert.equal(z.state(),'expanded-active');c.advance(1);assert.equal(z.state(),'compact');assert.equal(c.count(),0);assert.deepEqual(states,['expanded-active','compact']);
});
test('net zoom change crosses 10% threshold; tiny reversible changes do not count',()=>{
 const {c,z}=fixture();for(let i=0;i<20;i++){z.explore({zoomRatio:1.04});z.explore({zoomRatio:1/1.04});}assert.equal(z.state(),'expanded-intro');z.explore({zoomRatio:1.05});z.explore({zoomRatio:1.1/1.05});assert.equal(z.state(),'expanded-active');c.advance(ZOOM_PILL.delay);assert.equal(z.state(),'compact');
});
test('held gestures, focus and menus defer collapse; release resolves overdue deadline',()=>{
 const {c,z,context}=fixture();z.explore({distance:48});c.advance(11000);z.setContext({...context,blocked:true});c.advance(20000);assert.equal(z.state(),'expanded-active');assert.equal(c.count(),0);z.hover();assert.equal(c.count(),0);z.setContext(context);assert.equal(z.state(),'compact');
});
test('deliberate hover takes 180ms, departure or a captured gesture cancels it',()=>{
 const {c,z,context}=fixture();z.explore({distance:48});c.advance(12000);z.hover();c.advance(179);assert.equal(z.state(),'compact');z.cancelHover();c.advance(1);assert.equal(z.state(),'compact');z.hover();z.setContext({...context,blocked:true});c.advance(1000);assert.equal(z.state(),'compact');z.setContext(context);z.hover();c.advance(180);assert.equal(z.state(),'expanded-active');c.advance(11999);assert.equal(z.state(),'expanded-active');c.advance(1);assert.equal(z.state(),'compact');
});
test('tap or keyboard intent opens without restarting exploration; later control intent resets only its own deadline',()=>{
 const {c,z}=fixture();z.explore({distance:48});c.advance(12000);assert.equal(z.intent(),true);assert.equal(z.state(),'expanded-active');c.advance(11000);z.intent();c.advance(11000);assert.equal(z.state(),'expanded-active');c.advance(1000);assert.equal(z.state(),'compact');
});
test('tab background and quiet UI suppress timers without losing the current state',()=>{
 const {c,z,context}=fixture();z.explore({distance:48});c.advance(10000);z.setContext({...context,visible:false});assert.equal(c.count(),0);c.advance(50000);assert.equal(z.state(),'expanded-active');assert.equal(z.intent(),false);z.setContext(context);assert.equal(z.state(),'compact');z.dispose();assert.equal(c.count(),0);
});
test('editorial arrival compacts after pending navigation, manual expansion survives modal round trips',()=>{
 const {c,z,context}=fixture();z.setContext({...context,editorial:true,blocked:true});assert.equal(z.state(),'expanded-intro');z.setContext({...context,editorial:true});assert.equal(z.state(),'compact');z.intent();z.setContext({...context,editorial:true,active:false,visible:false});c.advance(500);z.setContext({...context,editorial:true});assert.equal(z.state(),'expanded-active');z.setContext(context);assert.equal(z.state(),'expanded-active');c.advance(11500);assert.equal(z.state(),'compact');
});
test('12 second pill state and 30 second quiet visibility remain independent',()=>{
 const {c,z,context}=fixture();const q=createViewingMode({...c,onHidden:hidden=>z.setContext({...context,visible:!hidden})});q.setContext({eligible:true});z.explore({distance:48});c.advance(12000);assert.equal(z.state(),'compact');assert.equal(q.isHidden(),false);c.advance(18000);assert.equal(q.isHidden(),true);assert.equal(z.state(),'compact');q.reveal();assert.equal(z.state(),'compact');assert.equal(q.isHidden(),false);z.intent();assert.equal(z.state(),'expanded-active');q.dispose();z.dispose();assert.equal(c.count(),0);
});
test('one anchored shell, a non-zoom expansion button, inert inner controls and persisted wheel mode',async()=>{
 const [html,js,css,spatial]=await Promise.all(['index.html','gallery.js','components/adaptive-zoom.css','components/spatial-gallery.mjs'].map(p=>readFile(new URL('./'+p,import.meta.url),'utf8')));
 assert.equal((html.match(/id="gallery-controls"/g)||[]).length,1);assert.match(html,/id="zoom-pill-open"[^>]*aria-controls="zoom-pill-content"/);assert.match(js,/zoomTrack.inert=compact/);assert.match(js,/onExplore:delta=>zoomPill.explore\(delta\)/);assert.match(spatial,/onExplore\(\{distance:Math.hypot/);assert.match(js,/localStorage.setItem\('besuden-wheel-mode',value\)/);assert.match(css,/width 720ms var\(--motion-ease\)/);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/pointer:coarse/);
 const handler=js.slice(js.indexOf("zoomOpen.addEventListener('click'"),js.indexOf("galleryControls.addEventListener('focusin'"));assert.doesNotMatch(handler,/setZoom|zoomBy/);
});
