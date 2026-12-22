import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {panKey,panVector,keyboardDelta,isEditableTarget,createKeyboardPan} from './components/keyboard-pan.mjs';
test('WASD and arrows share direction, diagonal speed is normalized and opposite keys cancel',()=>{
 assert.equal(panKey('W'),'w');assert.equal(panKey('ArrowLeft'),'arrowleft');assert.equal(panKey('Escape'),null);
 assert.deepEqual(panVector(['w','ArrowUp'.toLowerCase()]),{x:0,y:-1});
 assert.deepEqual(panVector(['a','d','w','s']),{x:0,y:0});
 const v=panVector(['w','d']);assert.ok(Math.abs(Math.hypot(v.x,v.y)-1)<1e-9);assert.ok(v.x>0&&v.y<0);
});
test('movement is frame time based, bounded after long pauses, and independent of OS key repeat',()=>{
 const g={w:1440,h:900},k=createKeyboardPan();assert.equal(k.press('d','KeyD'),true);assert.equal(k.press('d','KeyD'),false);
 let x=0;for(let i=0;i<60;i++)x+=k.step(g,1000/60).x;assert.ok(Math.abs(x-855)<1e-9);
 assert.ok(keyboardDelta({x:1,y:0},g,1000).x<=45);k.release('d','KeyD');assert.equal(k.active(),false);
});
test('a short tap is applied once; release, cancellation and repeated opposing aliases do not drift',()=>{
 const g={w:400,h:800},k=createKeyboardPan();k.press('a');k.release('a');assert.ok(k.step(g,16).x<0);assert.equal(k.active(),false);assert.deepEqual(k.step(g,16),{x:0,y:0});
 k.press('w');k.press('s');assert.deepEqual(k.step(g,16),{x:0,y:0});k.clear();assert.equal(k.held(),false);
});
test('editable contexts and complete runtime lifecycle guard keyboard movement',async()=>{
 assert.equal(isEditableTarget({isContentEditable:true}),true);assert.equal(isEditableTarget({closest:()=>({})}),true);assert.equal(isEditableTarget(null),false);
 const [s,js,html,guide,css]=await Promise.all(['components/spatial-gallery.mjs','gallery.js','index.html','components/gallery-guide.mjs','gallery.css'].map(p=>readFile(new URL('./'+p,import.meta.url),'utf8')));
 assert.match(s,/function stop\(\{settleJourney=false,preserveJourney=false\}=\{\}\)\{keyboard\.clear\(\)/);
 assert.match(s,/keyboard.step\(g,dt\)/);assert.match(s,/e.repeat\|\|keyboard.has\(id\)/);assert.match(s,/window.addEventListener\('keyup'/);
 assert.match(js,/canKeyboardPan:.*!dialog.open&&!guideDialog.open&&!dockPanel&&!pageJourney.pending\(\)/);
 assert.match(html,/aria-keyshortcuts="W A S D ArrowUp ArrowLeft ArrowDown ArrowRight"/);
 assert.match(guide,/WASD \/ Pfeiltasten/);assert.match(css,/guide-mouse-keyboard-wall/);assert.match(css,/\.guide-demo-keys kbd\{animation-play-state:paused/);
});
