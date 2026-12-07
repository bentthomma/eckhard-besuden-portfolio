import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {GUIDE_STEPS,GUIDE_STEP_MS,guideWallLayout,createGuideSequence} from './components/gallery-guide.mjs';
const html=await readFile(new URL('./index.html',import.meta.url),'utf8'),js=await readFile(new URL('./gallery.js',import.meta.url),'utf8'),css=await readFile(new URL('./gallery.css',import.meta.url),'utf8'),guide=await readFile(new URL('./components/gallery-guide.mjs',import.meta.url),'utf8');
test('desktop scroll is default and touch has independent pinch instructions',()=>{assert.match(html,/id="wheel-scroll" aria-pressed="true"/);assert.match(html,/id="wheel-zoom" aria-pressed="false"/);assert.match(html,/Zwei Finger zusammen- oder auseinanderziehen/);assert.match(css,/@media \(hover:none\) and \(pointer:coarse\)\{\.gallery-controls \.wheel-mode\{display:none\}/);});
test('guide is offered after intro, remembers dismissal and does not interrupt exploration',()=>{assert.match(js,/onFinish:\(\)=>\{spatial.finishIntro\(\);maybeGuide\(\);syncViewing\(\);\}/);assert.match(guide,/1680/);assert.match(guide,/localStorage.setItem\(seenKey,'1'\)/);assert.match(guide,/\(!manual&&seen\(\)\)/);assert.match(guide,/performance.now\(\)-lastIntent<1800/);assert.match(guide,/lastIntent=performance.now\(\);if\(timer\)cancelSchedule\(\)/);assert.match(js,/lab==='guide'\)guide.open\(\{manual:true\}\)/);});
test('guide uses original catalogue assets in a justified miniature with exact normal ratios',()=>{
 const works=Array.from({length:12},(_,i)=>({width:200+i*10,height:150+i*13}));
 const layout=guideWallLayout(works);assert.equal(layout.tiles.length,12);assert.ok(layout.focus);assert.ok(layout.ratio>0);
 for(const t of layout.tiles){assert.ok(Math.abs(t.width/t.height-t.work.width/t.work.height)<1e-8);assert.ok(t.x>=0&&t.x+t.width<=layout.width+1e-6&&t.y+t.height<=layout.height+1e-6);}
 for(let i=0;i<12;i+=4)assert.ok(Math.abs(layout.tiles[i+3].x+layout.tiles[i+3].width-layout.width)<1e-6);
 assert.match(guide,/gallerySource\(w,240\)/);assert.match(css,/\.guide-demo-art img\{position:absolute;display:block;object-fit:contain/);assert.doesNotMatch(css,/\.guide-demo::after/);
});
test('three real buttons control synchronized move, zoom and open scenes',()=>{
 for(const step of GUIDE_STEPS)assert.match(html,new RegExp('data-guide-step="'+step+'"'));
 assert.match(html,/id="guide-play"/);assert.match(css,/@keyframes guide-zoom-wall[^\n]*scale\(1.42\)/);assert.match(css,/animation-play-state:paused/);assert.match(css,/@keyframes guide-open-art/);
 assert.match(guide,/sequence.select\(index\)/);assert.match(guide,/guide-title'\)\?\.focus/);assert.doesNotMatch(guide,/guide-dismiss'\)\?\.focus/);
});
test('pause, visibility, selection and closing share a single cancellable timer',()=>{
 let clock=0,serial=0;const timers=new Map(),steps=[],plays=[];
 const seq=createGuideSequence({onStep:(s)=>steps.push(s),onPlaying:p=>plays.push(p),now:()=>clock,setTimer:(fn,ms)=>{timers.set(++serial,{fn,due:clock+ms});return serial;},clearTimer:id=>timers.delete(id)});
 function advance(ms){const end=clock+ms;for(;;){const next=[...timers].sort((a,b)=>a[1].due-b[1].due)[0];if(!next||next[1].due>end)break;clock=next[1].due;timers.delete(next[0]);next[1].fn();}clock=end;}
 seq.open();assert.equal(timers.size,1);advance(1000);seq.setPlaying(false);assert.equal(timers.size,0);advance(5000);assert.equal(seq.getStep(),'move');seq.setPlaying(true);advance(GUIDE_STEP_MS.move-1001);assert.equal(seq.getStep(),'move');advance(1);assert.equal(seq.getStep(),'zoom');seq.setVisible(false);advance(9000);assert.equal(seq.getStep(),'zoom');assert.equal(timers.size,0);seq.setVisible(true);seq.select(2);assert.equal(seq.getStep(),'open');assert.equal(timers.size,1);advance(GUIDE_STEP_MS.open);assert.equal(seq.getStep(),'move');seq.close();assert.equal(timers.size,0);assert.equal(plays.at(-1),false);seq.open(false);assert.equal(timers.size,0);
});
test('Simulation remains an independent primary destination',()=>{assert.match(html,/id="simulation-title"[^>]*data-de="Simulation"/);assert.match(html,/id="dock-simulation"[^>]*title="Simulation"/);});

test('paused scene selection shows the useful example, and localized CTA keeps its arrow',()=>{
 assert.match(guide,/if\(!sequence.isPlaying\(\)\)dialog.dataset.staticPreview='true'/);
 assert.match(css,/\[data-static-preview=true\]\[data-step=open\] \.guide-demo-detail\{opacity:1\}/);
 assert.match(html,/<button id="guide-dismiss" type="button"><span data-de="Entdecken" data-en="Start exploring">Entdecken<\/span><svg/);
 assert.match(css,/grid-template-areas:"demo head" "demo steps" "demo instruction" "demo foot"/);
});
