import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ATRIUM,OBSTACLES} from './walk-core.mjs';
import {ATRIUM_DETAIL,foliageLayout,verticalWater,poolWater,addAtriumFeatures} from './atrium.mjs';

test('deterministic tapered foliage remains within plant footprint',()=>{
 for(const [i,p] of ATRIUM.plants.entries()){
  const a=foliageLayout(i,p.r);
  assert.deepEqual(a,foliageLayout(i,p.r));
  assert.equal(a.leaves.length,ATRIUM_DETAIL.leafCount);
  assert.equal(a.branches.length,ATRIUM_DETAIL.branchCount);
  for(const l of a.leaves){
   assert.ok(Object.values(l).every(Number.isFinite));
   assert.ok(Math.hypot(l.x,l.z)+Math.hypot(l.length,l.width)/2<=p.r);
   assert.ok(l.y>=1.3&&l.y<=2.75);
  }
  for(const b of a.branches)assert.ok(Math.hypot(b.to[0],b.to[2])+b.radius<p.r);
 }
 assert.notDeepEqual(foliageLayout(0,.34),foliageLayout(1,.34));
});

test('water is view dependent, advected and bounded in update rate',()=>{
 for(const shader of [verticalWater,poolWater]){
  assert.match(shader,/cameraPosition-world/);
  assert.match(shader,/fresnel\(n,eye\)/);
  assert.match(shader,/#include <tonemapping_fragment>/);
  assert.match(shader,/#include <colorspace_fragment>/);
 }
 assert.match(verticalWater,/v\.y\+t\*\.24/);
 assert.match(poolWater,/exp\(-d\*1\.9\)/);
 assert.equal(ATRIUM_DETAIL.waterHz,24);
});

// Real Three geometry/materials; a minimal canvas CPU shim (no renderer or
// GPU is required for these scene-contract tests). Browser visuals are separate.
function fixture(room){
 const original=globalThis.document;
 globalThis.document={createElement(tag){
  assert.equal(tag,'canvas');
  return {width:0,height:0,getContext(){return {
   createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
   putImageData(){}
  }}};
 }};
 const group=new T.Group(),geometry=new T.BoxGeometry(1,1,1),hits=[];
 const add=(w,h,d,x,y,z,m,kind)=>{
  const o=new T.Mesh(geometry,m);o.scale.set(w,h,d);o.position.set(x,y,z);
  if(kind){o.userData.kind=kind;hits.push(o)}group.add(o);return o;
 };
 try{
  const features=addAtriumFeatures({T,group,room,add,renderer:{capabilities:{getMaxAnisotropy:()=>8}}});
  return {group,geometry,hits,features};
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original}
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
const bounds=o=>new T.Box3().setFromObject(o);
test('wall, pool and seats retain their navigation extents and seat metadata',()=>{
 const {group,hits,geometry,features}=fixture(0),a=ATRIUM.wall,p=ATRIUM.pool;
 const slab=hits.find(o=>o.position.x===a.x&&o.position.z===a.z&&o.scale.x===a.w);
 assert.ok(slab);assert.notEqual(slab.geometry,geometry);
 let box=bounds(slab);near(box.min.x,a.x-a.w/2);near(box.max.z,a.z+a.d/2);near(box.max.y,a.h);
 const base=hits.find(o=>o.position.z===a.z&&o.position.y===.0275);
 assert.ok(base);near(bounds(base).min.y,0);near(bounds(base).max.y,box.min.y);
 const water=group.children.filter(o=>o.userData.kind==='water-effect');
 assert.equal(water.length,2);
 const pool=water.find(o=>o.rotation.x<0),falls=water.find(o=>o.rotation.y<0);
 near(bounds(pool).min.y,bounds(falls).min.y);
 near(pool.material.uniforms.fallU.value,.5+(falls.position.x-pool.position.x)/pool.material.uniforms.poolSpan.value);
 for(const o of water){box=bounds(o);assert.ok(box.min.x>=p.x-p.w/2-1e-5&&box.max.x<=p.x+p.w/2+1e-5);assert.ok(box.min.z>=p.z-p.d/2-1e-5&&box.max.z<=p.z+p.d/2+1e-5)}
 for(const b of ATRIUM.benches.filter(b=>b.room===0)){
  const seat=hits.find(o=>o.userData.seat===b);assert.ok(seat);assert.equal(seat.userData.kind,'seat');
  box=bounds(seat);near(box.max.y,.495);near(box.min.y,.38);near(box.min.x,b.x-b.w/2);near(box.max.x,b.x+b.w/2);near(box.min.z,b.z-b.d/2);near(box.max.z,b.z+b.d/2);
  assert.notEqual(seat.geometry,geometry);assert.ok(seat.geometry.attributes.position.count>24);
  const normals=seat.geometry.attributes.normal;
  for(let i=0;i<normals.count;i++)near(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i)),1);
  assert.ok(Array.from(normals.array).some(v=>Math.abs(v)>.1&&Math.abs(v)<.99));
 }
 const instanced=group.children.filter(o=>o.isInstancedMesh);
 assert.equal(instanced.length,2*ATRIUM.plants.length);
 for(const [i,p] of ATRIUM.plants.entries()){
  const obstacle=OBSTACLES.find(o=>o.id==='plant'+i);
  for(const mesh of instanced.slice(i*2,i*2+2)){
   box=bounds(mesh);assert.ok(box.min.x>=obstacle.minX-1e-5&&box.max.x<=obstacle.maxX+1e-5);assert.ok(box.min.z>=obstacle.minZ-1e-5&&box.max.z<=obstacle.maxZ+1e-5);
  }
 }
 features.dispose();geometry.dispose();
});

test('water updates only in atrium, disposal is idempotent and room 2 allocates no detail',()=>{
 const a=fixture(0);
 assert.equal(a.features.visible({intersectsBox:()=>false}),false);
 assert.equal(a.features.visible({intersectsBox:()=>true}),true);
 assert.equal(a.features.advance(0),true);
 assert.equal(a.features.advance(20),false);
 assert.equal(a.features.advance(42),true);
 assert.equal(a.features.advance(NaN),false);
 for(const o of a.group.children.filter(o=>o.userData.kind==='water-effect'))near(o.material.uniforms.t.value,.042);
 let sharedDisposals=0;a.geometry.addEventListener('dispose',()=>sharedDisposals++);
 a.features.dispose();a.features.dispose();assert.equal(sharedDisposals,0);
 assert.equal(a.features.advance(100),false);assert.equal(a.features.visible({intersectsBox:()=>true}),false);
 const b=fixture(1);assert.equal(b.features.advance(0),false);
 assert.equal(b.hits.filter(o=>o.userData.kind==='seat').length,1);b.features.dispose();
 const c=fixture(2);assert.equal(c.group.children.length,0);assert.equal(c.features.advance(0),false);c.features.dispose();
 a.geometry.dispose();b.geometry.dispose();c.geometry.dispose();
});
