import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GALLERY_ZOOM,clampGalleryZoom,zoomViewport,cameraAtZoom,zoomSearchBounds,zoomNodeBudget,touchPair,shouldNavigate,recordDragSample,releaseDragPan} from './components/gallery-camera.mjs';
import {geometry} from './components/world-layout.mjs';
import {packWorld,packedWindow,visibleArtArea} from './components/packed-world.mjs';
test('clicking the already active Works destination is a no-op unless deliberately resetting',()=>{assert.equal(shouldNavigate('works','works',null),false);assert.equal(shouldNavigate('works','works',null,true),true);assert.equal(shouldNavigate('about','works',null),true);assert.equal(shouldNavigate('works','works','contact'),true);});
test('a mouse zoom holds the exact artwork point beneath the cursor',()=>{const c={x:125,y:-20},p={x:180,y:-90};for(const z of [.65,1.4,2.6]){const n=cameraAtZoom(c,1,z,p);assert.ok(Math.abs((c.x+p.x-n.x)*z-p.x)<1e-9);assert.ok(Math.abs((c.y+p.y-n.y)*z-p.y)<1e-9);}assert.equal(clampGalleryZoom(.1),GALLERY_ZOOM.min);assert.equal(clampGalleryZoom(99),GALLERY_ZOOM.max);});
test('a moving pinch midpoint anchors the same world point and never changes the catalogue',()=>{const a=touchPair(new Map([[1,{x:100,y:80}],[2,{x:200,y:80}]])),b=touchPair(new Map([[1,{x:50,y:90}],[2,{x:250,y:110}]]));const c={x:0,y:0},z=b.distance/a.distance,n=cameraAtZoom(c,1,z,a,b);assert.ok(Math.abs((a.x-n.x)*z-b.x)<1e-9);assert.ok(Math.abs((a.y-n.y)*z-b.y)<1e-9);});
test('zoomed-out viewport has enough bounded artwork nodes to remain filled',()=>{const works=Array.from({length:756},(_,i)=>({category:'a',file:i+'.jpg',width:200+i%5*70,height:180+i%4*55}));for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900],[2560,1080]]){const g=geometry(w,h),world=packWorld(works,g),vg=zoomViewport(g,.65),items=packedWindow({...world,g:vg},{x:0,y:0},0,zoomNodeBudget(48,.65));assert.ok(items.length>0&&items.length<=152);const opening=items.find(i=>i.cell.id==='intro'&&i.visible);const reserved=opening?opening.box.width*opening.box.height/(vg.w*vg.h):0;assert.ok(visibleArtArea(items,vg)+reserved>.85);}assert.equal(zoomNodeBudget(30,.65,true)<=96,true);});
test('filtered results pan only within their zoomed bounds',()=>{const l={g:{w:400,h:800},maxY:1200};assert.deepEqual(zoomSearchBounds(l,{x:999,y:-999},1),{x:0,y:0});assert.deepEqual(zoomSearchBounds(l,{x:999,y:-999},2),{x:100,y:-200});assert.deepEqual(zoomSearchBounds(l,{x:999,y:9999},.65),{x:0,y:800+1200-400-400/.65});});

test('drag coast uses a bounded timestamp window, respects reversal and stops after a pause',()=>{
 const samples=[];for(let i=0;i<=10;i++)recordDragSample(samples,i*10,i*5,i*10);
 assert.deepEqual(releaseDragPan(samples,100,1000,800),{x:-95,y:-47.5});
 assert.deepEqual(releaseDragPan(samples,200,1000,800),{x:0,y:0});
 assert.deepEqual(releaseDragPan(samples,100,100,100),{x:-30,y:-30});
 const reversal=[];recordDragSample(reversal,0,0,0);recordDragSample(reversal,100,0,50);recordDragSample(reversal,0,0,100);
 assert.equal(releaseDragPan(reversal,100,1000,800).x,0);
 for(let i=101;i<500;i++)recordDragSample(reversal,i,0,i);assert.ok(reversal.length<=32);
});
test('multiple direct pinch samples before a frame preserve the world point',()=>{
 const c={x:125,y:-20},a={x:40,y:-80},b={x:60,y:-60},d={x:85,y:-40};
 const n=cameraAtZoom(cameraAtZoom(c,1,1.2,a,b),1.2,1.8,b,d);
 const expected=cameraAtZoom(c,1,1.8,a,d);
 assert.ok(Math.abs(n.x-expected.x)<1e-9&&Math.abs(n.y-expected.y)<1e-9);
});
test('runtime batches direct input on RAF and applies final pointer position before coast',async()=>{
 const source=await readFile(new URL('./components/spatial-gallery.mjs',import.meta.url),'utf8');
 assert.match(source,/if\(directInput\|\|reduced\.matches\)\{directInput=false;cameraZoom=targetZoom;camera=\{\.\.\.target\}/);
 assert.match(source,/if\(direct\)\{directInput=true;schedule\(\);return;\}/);
 assert.match(source,/cameraAtZoom\(target,targetZoom,next,offset,to\)/);
 assert.match(source,/syncWorld\(\);if\(pendingCoast\)/);
 assert.match(source,/!drag&&!pinchActive&&camera\.x===target\.x/);
 assert.doesNotMatch(source,/drag\?22:108/);
});
