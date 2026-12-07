import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {createViewingMode,createQuietTapRouter,revealsChrome,VIEWING_DELAY} from './components/viewing-mode.mjs';
function clock(){let t=0,id=0;const jobs=new Map();return {now:()=>t,setTimer:(fn,ms)=>{jobs.set(++id,{fn,time:t+ms});return id;},clearTimer:k=>jobs.delete(k),count:()=>jobs.size,advance(ms){const end=t+ms;for(;;){const next=[...jobs].sort((a,b)=>a[1].time-b[1].time)[0];if(!next||next[1].time>end)break;t=next[1].time;jobs.delete(next[0]);next[1].fn();}t=end;}};}
test('30s of viewing, repeated movement updates do not restart the clock',()=>{const c=clock(),states=[],v=createViewingMode({...c,onHidden:x=>states.push(x)});assert.equal(VIEWING_DELAY,30000);v.setContext({eligible:true});for(let i=0;i<29;i++){c.advance(1000);v.setContext({eligible:true});}assert.equal(v.isHidden(),false);c.advance(1000);assert.equal(v.isHidden(),true);assert.equal(c.count(),0);v.reveal();assert.equal(v.isHidden(),false);c.advance(30000);assert.equal(v.isHidden(),true);assert.deepEqual(states,[true,false,true]);});
test('hold controls and pointer gestures open, then collapse on release if due',()=>{const c=clock(),v=createViewingMode({...c,onHidden:()=>{}});v.setContext({eligible:true});c.advance(29000);v.setContext({eligible:true,blocked:true});c.advance(9000);assert.equal(v.isHidden(),false);v.setContext({eligible:true,blocked:false});assert.equal(v.isHidden(),true);v.setContext({eligible:false});assert.equal(v.isHidden(),false);assert.equal(c.count(),0);v.setContext({eligible:true});c.advance(20000);v.controlIntent();c.advance(10000);assert.equal(v.isHidden(),false);c.advance(20000);assert.equal(v.isHidden(),true);v.dispose();assert.equal(c.count(),0);});
test('double-click and double-tap reveal, single hidden tap opens once, visible tap is immediate',()=>{const c=clock();let hidden=true,reveals=0,singles=[];const r=createQuietTapRouter({...c,isHidden:()=>hidden,onReveal:()=>{hidden=false;reveals++;},onSingle:e=>singles.push(e.key)});const e={x:100,y:100,key:'art/a.jpg',pointerType:'mouse'};assert.equal(r.tap(e),true);c.advance(190);r.tap({...e,x:103});c.advance(1000);assert.equal(reveals,1);assert.deepEqual(singles,[]);assert.equal(r.tap(e),false);hidden=true;r.tap(e);c.advance(450);assert.deepEqual(singles,[e.key]);r.tap({...e,key:null});c.advance(450);assert.equal(singles.length,1);r.tap({...e,pointerType:'touch'});c.advance(260);r.tap({...e,pointerType:'touch',x:112});assert.equal(reveals,2);hidden=true;r.tap(e);r.cancel();c.advance(1000);assert.equal(singles.length,1);});
test('only non-navigation unmodified keys restore chrome, Tab remains accessible',()=>{for(const key of ['Tab','Escape','h','H','?','x'])assert.equal(revealsChrome({key}),true);for(const key of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','+','=','-','0',' ','Enter','Shift','F5'])assert.equal(revealsChrome({key}),false);assert.equal(revealsChrome({key:'h',ctrlKey:true}),false);assert.equal(revealsChrome({key:'h',repeat:true}),false);});
const html=await readFile(new URL('./index.html',import.meta.url),'utf8'),js=await readFile(new URL('./gallery.js',import.meta.url),'utf8'),spatial=await readFile(new URL('./components/spatial-gallery.mjs',import.meta.url),'utf8'),css=await readFile(new URL('./components/viewing-mode.css',import.meta.url),'utf8');
test('quiet mode is scoped to the actual artwork screen and never traps hidden controls',()=>{assert.match(js,/currentDestination==='works'&&!dialog.open&&!guideDialog.open&&!pageJourney.pending\(\)/);assert.match(js,/visible:!document.hidden,blocked:Boolean\(dockPanel\|\|viewPointers.size\)/);assert.match(js,/el.inert=true;ownedInert.add\(el\)/);assert.match(js,/ownedInert.delete\(el\)\)el.inert=false/);assert.match(css,/opacity:0!important;visibility:hidden;pointer-events:none!important/);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(html,/viewing-mode-hint/);assert.match(spatial,/if\(onTap\(\{x:e.clientX,y:e.clientY/);assert.match(spatial,/onGesture\(\);e.preventDefault\(\)/);});

test('repeated background tab switches never restart the 30 second wall-clock deadline',()=>{
 const c=clock(),states=[],v=createViewingMode({...c,onHidden:x=>states.push(x)});
 v.setContext({eligible:true,visible:true});c.advance(9000);
 v.setContext({eligible:true,visible:false});assert.equal(c.count(),0);c.advance(4000);
 v.setContext({eligible:true,visible:true});c.advance(6000);
 v.setContext({eligible:true,visible:false});c.advance(10000);
 v.setContext({eligible:true,visible:true});assert.equal(v.isHidden(),false);c.advance(1000);
 assert.equal(v.isHidden(),true);assert.equal(c.count(),0);
 v.setContext({eligible:true,visible:false});c.advance(90000);v.setContext({eligible:true,visible:true});assert.equal(v.isHidden(),true);assert.deepEqual(states,[true]);
});
test('a deadline passed in a hidden tab is reconciled immediately on return',()=>{
 const c=clock(),v=createViewingMode({...c,onHidden:()=>{}});
 v.setContext({eligible:true,visible:true});c.advance(11000);v.setContext({eligible:true,visible:false});
 c.advance(60000);assert.equal(v.isHidden(),false);assert.equal(c.count(),0);
 v.setContext({eligible:true,visible:true});assert.equal(v.isHidden(),true);assert.equal(c.count(),0);
 v.reveal();c.advance(29999);assert.equal(v.isHidden(),false);c.advance(1);assert.equal(v.isHidden(),true);
});
test('focus, pointer hover and browser tab restoration cannot permanently block automatic quiet mode',()=>{
 assert.doesNotMatch(js,/hoveredChrome|keyboardFocus|focusin',e=>\{if\(inChrome/);
 assert.match(js,/if\(hidden&&inChrome\(document.activeElement\)\)spatial.stage.focus/);
 assert.match(js,/manual\?\$\('#guide-help'\):spatial.stage/);
 assert.match(js,/visibilitychange',\(\)=>\{if\(document.hidden\)clearViewingPointers\(\);syncViewing\(\);\}/);
 assert.match(js,/window.addEventListener\('focus',syncViewing\)/);
 assert.match(js,/!e.buttons&&viewPointers.delete/);
});
