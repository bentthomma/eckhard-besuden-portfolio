import test from 'node:test';import assert from 'node:assert/strict';
import {geometry,screenBox,LIMITS} from './components/world-layout.mjs';
import {packWorld,packedWindow,packedAnchor,rebasePacked,visibleArtArea,openingEdgeDistances,editorialClearance,identitySize} from './components/packed-world.mjs';
const works=Array.from({length:758},(_,i)=>({file:i+'.jpg',category:'abstract',width:160+(i%7)*75,height:140+(i%5)*90}));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
test('all originals appear once in the finite periodic layout',()=>{const w=packWorld(works,geometry(1440,900));const ids=w.items.filter(i=>i.cell.kind==='work').map(i=>i.cell.index);assert.equal(ids.length,758);assert.equal(new Set(ids).size,758);});
test('actual ratios and equal horizontal and vertical seams',()=>{const w=packWorld(works,geometry(1440,900));for(let j=0;j<w.rows.length;j++){const row=w.rows[j];for(let i=0;i<row.items.length;i++){const a=row.items[i],b=row.items[i+1];if(a.cell.kind==='work')near(a.box.width/a.box.height,a.cell.work.width/a.cell.work.height);if(b)near(b.box.x-a.box.x-a.box.width,w.gap);}near(row.items.at(-1).box.x+row.items.at(-1).box.width+w.gap,row.x+w.periodX);if(j+1<w.rows.length)near(w.rows[j+1].y-row.end,w.gap);}});
for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1440,900],[2560,1080]])test('packed opening '+width+'x'+height,()=>{const g=geometry(width,height),world=packWorld(works,g),items=packedWindow(world,{x:0,y:0},LIMITS.margin,LIMITS.maxNodes);const id=items.find(x=>x.cell.id==='intro'&&x.visible);assert.ok(id);near(id.box.x+id.box.width/2,0);near(id.box.y+id.box.height/2,0);assert.ok(items.length<=LIMITS.maxNodes);const a=visibleArtArea(items,g);assert.ok(a>.42&&a<=1.000001,'coverage '+a);});
test('no-identity comparison still contains every work',()=>{const g=geometry(390,844),w=packWorld(works,g,{identity:false});assert.ok(!w.anchors.has('intro'));assert.equal(w.items.filter(i=>i.cell.kind==='work').length,758);assert.deepEqual(packedAnchor(w,'intro',{x:0,y:0}),{x:0,y:0});assert.ok(visibleArtArea(packedWindow(w,{x:0,y:0},280,48),g)>.75);});
test('anchor selects nearest periodic module instance',()=>{const w=packWorld(works,geometry(900,700)),p=packedAnchor(w,'intro',{x:w.periodX+20,y:0});near(p.x,w.periodX);near(p.y,0);});
test('periodic rebasing preserves offsets and visible work keys',()=>{const w=packWorld(works,geometry(900,700)),camera={x:w.periodX*4+100,y:-w.periodY*2+50},target={x:camera.x+140,y:camera.y-90},r=rebasePacked(w,camera,target);near(r.target.x-r.camera.x,140);near(r.target.y-r.camera.y,-90);const keys=c=>packedWindow(w,c,140,30).filter(i=>i.visible).map(i=>i.serial).sort((a,b)=>a-b);assert.deepEqual(keys(camera),keys(r.camera));});

test('information modules never occupy the centre of ordinary packed rows',()=>{for(const g of [geometry(390,844),geometry(1440,900)]){const world=packWorld(works,g);for(const row of world.rows.slice(1)){assert.equal(row.items[0].cell.kind,'work');near(row.items[0].box.x+row.items[0].box.width/2,0);}}});
test('opening edge checks account for a designed gutter without masking larger voids',()=>{const g={w:100,h:100},cell={kind:'work'},items=[{cell,visible:true,box:{x:-48,y:-47,width:96,height:94}}];assert.deepEqual(openingEdgeDistances(items,g),{left:2,right:2,top:3,bottom:3});});

test('opening is exclusively artwork and the title, including the periodic seam',()=>{
 for(const [w,h] of [[320,568],[390,844],[768,1024],[844,390],[1440,900],[2560,1080]]){
  const g=geometry(w,h),world=packWorld(works,g);
  for(const cy of [-h*1.95,-h,-h*.29,0,h*.29,h,h*1.95,world.periodY,-world.periodY]){
   const visible=packedWindow(world,{x:0,y:cy},0,1000).filter(i=>i.visible);
   assert.ok(visible.every(i=>i.cell.kind==='work'||i.cell.id==='intro'));
  }
  assert.equal(world.items.filter(i=>i.cell.id==='contact').length,1);
  for(const id of ['about','exhibitions','partner','contact'])assert.ok(packedAnchor(world,id,{x:0,y:0}));
  const b=world.items.find(i=>i.cell.id==='contact').box;
  const clearance=Math.min(...[-world.periodY,0,world.periodY].map(y=>Math.max(0,b.y+y,-(b.y+b.height+y))));
  assert.ok(clearance>=h*editorialClearance('contact')-1e-6,'contact too close '+clearance);
  for(const item of world.items.filter(i=>i.cell.kind==='module'&&i.cell.id!=='intro')){const b=item.box;const d=Math.min(...[-world.periodY,0,world.periodY].map(y=>Math.max(0,b.y+y,-(b.y+b.height+y))));assert.ok(d>=h*editorialClearance(item.cell.id)-1e-6,item.cell.id+' too close');}
  near(world.intro.box.width,identitySize(g).width);near(world.intro.box.height,identitySize(g).height);assert.ok(world.gap>=7&&world.gap<=16);
 }
});
test('small catalogues remain full of artworks without invented module anchors',()=>{
 for(const n of [1,2,7,24,48]){const world=packWorld(works.slice(0,n),geometry(390,844));assert.equal(world.items.filter(i=>i.cell.kind==='work').length,n);assert.ok(packedWindow(world,{x:0,y:0},0,1000).every(i=>i.cell.kind==='work'||i.cell.id==='intro'));}
});

test('identity is a genuine reserved cell, with all originals preserved and no artwork behind it',()=>{
 for(const [w,h] of [[320,568],[390,844],[768,1024],[844,390],[1440,900],[2560,1080]]){
  const g=geometry(w,h),a=packWorld(works,g),b=packWorld(works,g,{identity:false}),id=a.intro;
  assert.ok(id);assert.ok(id.box.width<=g.w&&id.box.height<=g.h);assert.equal(a.rows[0].items[0],id);assert.equal(a.items.filter(i=>i.cell.id==='intro').length,1);
  assert.deepEqual(a.items.filter(i=>i.cell.kind==='work').map(i=>i.cell.index).sort((x,y)=>x-y),b.items.filter(i=>i.cell.kind==='work').map(i=>i.cell.index).sort((x,y)=>x-y));
  for(const i of packedWindow(a,{x:0,y:0},0,1000)){
   if(i.cell.kind!=='work')continue;const r=i.box,t=id.box;
   assert.ok(Math.min(r.x+r.width,t.x+t.width)-Math.max(r.x,t.x)<=1e-7||Math.min(r.y+r.height,t.y+t.height)-Math.max(r.y,t.y)<=1e-7,'artwork overlaps the title');
  }
  assert.ok(Object.values(openingEdgeDistances(packedWindow(a,{x:0,y:0},0,1000),g)).every(d=>d<=a.gap+1e-6));
 }
});
