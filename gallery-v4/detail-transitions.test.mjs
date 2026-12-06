import test from 'node:test';import assert from 'node:assert/strict';import {createDetailCache,pointerIntent,workSwapFrames,workSwapTiming} from './components/detail-transitions.mjs';import {MOTION} from './gallery-core.mjs';import {readFile} from 'node:fs/promises';
const js=await readFile(new URL('./gallery.js',import.meta.url),'utf8');
test('direct image tap toggles zoom; pans and pinches never accidentally toggle',()=>{assert.equal(pointerIntent(0,0),'zoom');assert.equal(pointerIntent(3,4,{touch:true}),'zoom');assert.equal(pointerIntent(120,0,{zoomed:true,touch:true}),'none');assert.equal(pointerIntent(-60,2,{touch:true}),'next');assert.equal(pointerIntent(60,2,{touch:true}),'previous');assert.equal(pointerIntent(0,0,{multi:true}),'none');assert.equal(pointerIntent(0,0,{cancelled:true}),'none');assert.match(js,/if\(intent==='zoom'\)toggleZoom\(localAnchor/);});
test('decoded image cache is bounded and deduplicates requests',async()=>{let made=0;const cache=createDetailCache(()=>{made++;return {set src(v){queueMicrotask(()=>this.onload());},decode:()=>Promise.resolve()};},3);const a=cache.load('/a'),b=cache.load('/a');assert.equal(a,b);await a;await cache.load('/b');await cache.load('/c');await cache.load('/d');assert.equal(made,4);assert.equal(cache.size(),3);assert.equal(cache.has('/a'),false);});
test('a failed image load can be retried without losing the previous work',async()=>{let attempts=0;const cache=createDetailCache(()=>({set src(v){queueMicrotask(()=>{if(++attempts===1)this.onerror();else this.onload();});}}));await assert.rejects(cache.load('/bad'));await cache.load('/bad');assert.equal(attempts,2);});
test('image and caption are faded as a single pair with a stable navigation rail',()=>{
 const timing=workSwapTiming();assert.equal(timing.out+timing.enter,MOTION.workSwitch);assert.equal(timing.easing,MOTION.ease);assert.ok(timing.enter>timing.out);
 assert.deepEqual(workSwapFrames(1,0),[{opacity:1},{opacity:0}]);
 assert.deepEqual(workSwapFrames(0,1),[{opacity:0},{opacity:1}]);
 assert.match(js,/await detailCache.load\(source,'high'\);await swapCompletion/);
 assert.match(js,/token===swapRequest/);
 assert.match(js,/elements=\[picture,caption\]/);
 assert.match(js,/await fadeWorkPair\(0,timing.out\);if\(!valid\(\)\)/);
 assert.match(js,/selectWork\(i,src\);/);
 assert.match(js,/await fadeWorkPair\(1,timing.enter\)/);
 assert.doesNotMatch(js,/ghostCaption|fixedGhost|detailNav\.animate/);
});
