import test from 'node:test';import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,Object3D} from 'three';
import {cameraFov,entranceView,exhibitionView,roomView,seatView} from './view-v44.mjs';
import {ATRIUM,ENTRANCE,walkable,safeRoute,segmentClear,dist} from './walk-core.mjs';
test('camera presets retain safe reachable destinations at representative display aspects',()=>{for(const [w,h] of [[320,568],[412,824],[1100,760],[1920,1080],[2560,1080]]){const fov=cameraFov(w,h),aspect=w/h;assert(Number.isFinite(fov)&&fov>=35&&fov<=100);const e=entranceView(fov,aspect);assert(Number.isFinite(e.yaw)&&Number.isFinite(e.pitch));const views=[e,...['new','random','water'].map(k=>exhibitionView(k,fov,aspect)),...[0,1,2].map(i=>roomView(i,fov,aspect)),...ATRIUM.benches.map(b=>seatView(b,fov,aspect))];for(const v of views){assert(walkable(v.point));if(v.slot)assert(Number.isFinite(v.slot.x+v.slot.y+v.slot.z));const route=safeRoute(ENTRANCE,v.point);assert(route.length);let p=ENTRANCE;for(const q of route){assert(segmentClear(p,q));p=q}assert(dist(p,v.point)<.01)}}});


import {projectComposition,artworkCorners,artworkView,searchArtworkView,seatedComposition,SEATED_FOV_MAX,seatedLensFov} from './view-v44.mjs';
import {EYE_HEIGHT,center,slots,fit,benchApproach,lineOfSight,cameraYaw} from './walk-core.mjs';
import {exhibitSlot,SEARCH_ROOM,SEARCH_SLOT} from './wall-model.mjs';
const displays=[[320,568],[412,824],[360,800],[768,1024],[1100,760],[1920,1080],[2560,1080]];
const inside=(box,x=1,y=1)=>!!box&&box.minX>=-x&&box.maxX<=x&&box.minY>=-y&&box.maxY<=y;
const near=(a,b)=>Math.abs(a-b)<1e-8;
test('continuous optics preserve the entire maximum central artwork on phone, tablet and desktop',()=>{
 const s=exhibitSlot(0,3),corners=artworkCorners(s,{w:s.maxW,h:s.maxH});
 for(const [w,h] of displays){
  const fov=cameraFov(w,h),a=w/h,e=entranceView(fov,a);
  assert(inside(projectComposition(e.point,e.slot,corners,fov,a),.91,.75));
  assert(corners.every(q=>lineOfSight(e.point,q)));
  assert(near(e.yaw,cameraYaw(e.point,e.slot)));
  assert(near(e.pitch,Math.atan2(e.slot.y-EYE_HEIGHT,dist(e.point,e.slot))));
  assert.deepEqual(roomView(0,fov,a),{point:e.point,slot:e.slot});
 }
 assert(Math.abs(cameraFov(699,800)-cameraFov(700,800))<.1);
});
test('landscape entrance balances the central painting and visible water installation',()=>{
 const s=exhibitSlot(0,3),p=ATRIUM.pool;
 const water=[p.z-p.d/2,p.z+p.d/2].flatMap(z=>[.21,4.70].map(y=>({x:p.x+p.w/2-.223,y,z})));
 for(const [w,h] of [[1100,760],[1920,1080],[2560,1080]]){
  const f=cameraFov(w,h),a=w/h,e=entranceView(f,a);
  const art=projectComposition(e.point,e.slot,artworkCorners(s,{w:s.maxW,h:s.maxH}),f,a);
  const pool=projectComposition(e.point,e.slot,water,f,a);
  assert(art.maxX<.10&&pool&&pool.minX>0&&pool.minX<.8);
  assert(art.width>.30&&pool.width>.35);
 }
});
test('630 representative individual artwork approaches preserve complete perspective and safe routes',()=>{
 for(const [w,h] of displays){
  const fov=cameraFov(w,h),a=w/h;
  for(let room=0;room<3;room++)for(let j=0;j<10;j++)for(const ar of [.65,1.4,2.3]){
   const slot=exhibitSlot(room,j),size=fit(ar,1,slot.maxW,slot.maxH),start=center((room+1)%3);
   const v=artworkView(start,slot,size,fov,a);
   assert(v&&walkable(v.point));
   const vertices=artworkCorners(slot,size);
   assert(inside(projectComposition(v.point,slot,vertices,fov,a)));
   assert(vertices.every(q=>lineOfSight(v.point,q)));
   let p=start;for(const q of v.route){assert(segmentClear(p,q));p=q}
   assert(dist(p,v.point)<.01);
  }
 }
});
test('rear rooms have deterministic sightlines and all seated anchors remain physical',()=>{
 for(const [w,h] of displays){
  const f=cameraFov(w,h),a=w/h;
  for(const room of [1,2]){
   const v=roomView(room,f,a),s=exhibitSlot(room,1);
   assert(v.slot&&walkable(v.point));assert(lineOfSight(v.point,s));
   assert(inside(projectComposition(v.point,v.slot,artworkCorners(s,{w:s.maxW,h:s.maxH}),f,a)));
  }
  for(const bench of ATRIUM.benches){
   const v=seatView(bench,f,a),s=bench.room===0?{...exhibitSlot(0,3),y:1.86}:{...exhibitSlot(bench.room,8),y:1.60},eye={x:bench.x,z:bench.z};
   assert.deepEqual(v.point,benchApproach(bench));
   assert(near(cameraYaw(v.point,v.slot),cameraYaw(eye,s)));
   const optics=seatedComposition(bench,f,a,undefined,{maxFov:f});
   assert(near(Math.atan2(v.slot.y-EYE_HEIGHT,dist(v.point,v.slot)),optics.pitch));
   assert(near(optics.yaw,cameraYaw(eye,s)));
   assert(Math.abs(optics.pitch-Math.atan2(s.y-(EYE_HEIGHT-.50),dist(eye,s)))<.13);
  }
 }
});
test('invalid optical inputs never create an invalid route',()=>{
 assert(Number.isFinite(cameraFov(0,0)));
 assert.equal(artworkView({x:NaN,z:0},exhibitSlot(0,3),{w:1,h:1},55,1.5),null);
 assert.equal(artworkView(ENTRANCE,exhibitSlot(0,3),{w:0,h:1},55,1.5),null);
});

test('extreme portrait and wide gallery formats retain a safe fully visible primary work',()=>{
 const hero=exhibitSlot(0,3),heroCorners=artworkCorners(hero,{w:hero.maxW,h:hero.maxH});
 for(let i=0;i<=270;i++){
  const a=.35+i*.01,fov=cameraFov(a,1),entry=entranceView(fov,a);
  assert(walkable(entry.point));assert(inside(projectComposition(entry.point,entry.slot,heroCorners,fov,a),.92,.8));
  for(const room of [1,2]){
   const view=roomView(room,fov,a),s=exhibitSlot(room,1),primary=artworkCorners(s,{w:s.maxW,h:s.maxH});
   assert(walkable(view.point));assert(inside(projectComposition(view.point,view.slot,primary,fov,a)));
   if(a>=1.35){
    const sequence=[0,1,2].flatMap(j=>{const q=exhibitSlot(room,j);return artworkCorners(q,{w:q.maxW,h:q.maxH})});
    const frame=projectComposition(view.point,view.slot,sequence,fov,a);
    assert(inside(frame,.90,.80),'entire three-work sequence requires a safe screen margin');
    assert(Math.abs(frame.minX+frame.maxX)<.025,'oblique gallery sequence must be angularly balanced');
   }
  }
 }
});

test('seated composition preserves physical eye and bounded lens, reporting impossible envelopes honestly',()=>{
 for(const [w,h] of [[320,568],[320,800],[360,800],[390,844],[412,824],[430,932],[768,1024],[1100,760],[1920,1080],[2560,1080]]){
  const a=w/h,base=cameraFov(w,h);
  for(const bench of ATRIUM.benches){
   const v=seatedComposition(bench,base,a);
   assert.deepEqual(v.eye,{x:bench.x,z:bench.z,y:EYE_HEIGHT-.50});
   assert(v.fov>=base&&v.fov<=SEATED_FOV_MAX);
   assert.equal(v.fullyVisible,inside(v.bounds));
   assert(v.bounds.width<=v.baseBounds.width+1e-8&&v.bounds.height<=v.baseBounds.height+1e-8);
   assert(v.fits=== (Math.max(0,-.90-v.bounds.minX,v.bounds.maxX-.90)+Math.max(0,v.bounds.maxY-.70,-.57-v.bounds.minY)<1e-7));
   if(a>=.75)assert(v.fits);
   assert.deepEqual(seatView(bench,base,a).point,benchApproach(bench));
  }
  const current=seatedComposition(ATRIUM.benches[0],base,a,{w:2.45,h:2.82});
  assert(current.fits,'representative portrait work fits with bounded seated lens');
 }
 const desktop=seatedComposition(ATRIUM.benches[0],55,1100/760);
 assert(desktop.fov>64&&desktop.fov<68);
 assert(desktop.bounds.maxY<=.700001&&desktop.bounds.minY>=-.570001);
 const extreme=seatedComposition(ATRIUM.benches[0],77,.40);
 assert.equal(extreme.fov,SEATED_FOV_MAX);
 assert(!extreme.fits&&!extreme.fullyVisible&&extreme.requiredFov>SEATED_FOV_MAX);
 const normalPhone=seatedComposition(ATRIUM.benches[0],76.6,.50);
 assert(normalPhone.fullyVisible&&!normalPhone.fits);
 const narrow=seatedComposition(ATRIUM.benches[0],76.6,.50,{w:2.45,h:2.82});
 const seat=seatView(ATRIUM.benches[0],76.6,.50,{w:2.45,h:2.82},{maxFov:SEATED_FOV_MAX});
 assert(near(Math.atan2(seat.slot.y-EYE_HEIGHT,dist(seat.point,seat.slot)),narrow.pitch));
 assert(extreme.bounds.maxX>1);
});

test('memoized static destinations remain exact, isolated and deterministic after eviction',()=>{
 const base=55,aspect=1100/760;
 const original=Object.fromEntries(['new','random','water','search'].map(k=>[k,exhibitionView(k,base,aspect)]));
 for(const k of Object.keys(original)){
  const copy=exhibitionView(k,base,aspect);
  assert.deepEqual(copy,original[k]);
  copy.point.x=999;copy.slot.y=-999;
  assert.deepEqual(exhibitionView(k,base,aspect),original[k]);
 }
 // Exceed the bounded cache with distinct exact ratios, then recompute.
 for(let i=0;i<64;i++)exhibitionView('water',55,.40+i*.023);
 for(const k of Object.keys(original))assert.deepEqual(exhibitionView(k,base,aspect),original[k]);
 const fov=76.6;
 assert.notDeepEqual(exhibitionView('water',fov,.50),exhibitionView('water',fov,.45));
});

test('waterfall installation and maximum central artwork fit the intended desktop and 320–430 px phone views',()=>{
 const p=ATRIUM.pool,face=p.x+p.w/2-.223,z0=p.z-p.d/2,z1=p.z+p.d/2;
 const water=[face,p.x-p.w/2,p.x+p.w/2].flatMap(x=>[z0,z1].flatMap(z=>[0,x===face?4.70:.21].map(y=>({x,y,z}))));
 for(const [w,h] of [[320,568],[360,800],[390,844],[412,824],[430,932],[1100,760],[1920,1080]]){
  const a=w/h,f=cameraFov(w,h),view=exhibitionView('water',f,a);
  assert(walkable(view.point));assert(inside(projectComposition(view.point,view.slot,water,f,a),.99,.95));
  assert(water.every(q=>lineOfSight(view.point,q)));
  const s=exhibitSlot(0,3),r=exhibitionView('random',f,a);
  assert(inside(projectComposition(r.point,r.slot,artworkCorners(s,{w:s.maxW,h:s.maxH}),f,a),.99,.95));
 }
});

test('fixed lens fallback and opt-in widening use the correct pose without moving the seat',()=>{
 const bench=ATRIUM.benches[0];
 for(const [w,h] of displays){
  const base=cameraFov(w,h),a=w/h;
  const fixed=seatedComposition(bench,base,a,undefined,{maxFov:base});
  const expanded=seatedComposition(bench,base,a);
  assert.equal(fixed.fov,base);
  const loss=b=>Math.max(0,-.9-b.minX,b.maxX-.9)+Math.max(0,b.maxY-.7,-.57-b.minY);
  assert(loss(fixed.bounds)<=loss(expanded.baseBounds)+1e-8);
  const fallback=seatView(bench,base,a),planned=seatView(bench,base,a,undefined,{maxFov:SEATED_FOV_MAX});
  assert.deepEqual(fallback.point,planned.point);
  assert(near(Math.atan2(fallback.slot.y-EYE_HEIGHT,dist(fallback.point,fallback.slot)),fixed.pitch));
  assert(near(Math.atan2(planned.slot.y-EYE_HEIGHT,dist(planned.point,planned.slot)),expanded.pitch));
 }
 const frame={x:.9,top:.64,bottom:.57},v=seatedComposition(bench,55,1100/760,undefined,{frame});
 assert.deepEqual(v.frame,frame);assert(v.fits);assert(v.bounds.maxY<=.640001&&v.bounds.minY>=-.570001);
});
test('seat lens transition is bounded, monotone and exactly reversible with no pose dependency',()=>{
 for(const [w,h] of displays){
  const base=cameraFov(w,h),target=seatedComposition(ATRIUM.benches[0],base,w/h).fov;
  assert.equal(seatedLensFov(base,target,0),base);
  assert.equal(seatedLensFov(base,target,1),target);
  let last=base;
  for(let i=0;i<=100;i++){const f=seatedLensFov(base,target,i/100);assert(f>=last-1e-9&&f<=target+1e-9);last=f;}
  assert.equal(seatedLensFov(base,target,-1),base);assert.equal(seatedLensFov(base,target,2),target);
 }
 assert.equal(seatedLensFov(55,NaN,.5),55);assert.equal(seatedLensFov(55,80,NaN),55);
});

// Compare the analytic composition against the exact Three.js camera matrix
// used by walk.mjs, not a second implementation of the same projection.
test('analytic framing agrees with the actual Three.js YXZ camera at standing and seated poses',()=>{
 const verify=(point,slot,vertices,fov,aspect,eye=EYE_HEIGHT)=>{
  const cam=new PerspectiveCamera(fov,aspect,.07,42);
  cam.rotation.order='YXZ';
  cam.position.set(point.x,eye,point.z);
  cam.rotation.set(Math.atan2(slot.y-eye,dist(point,slot)),-cameraYaw(point,slot),0,'YXZ');
  cam.updateMatrixWorld(true);
  const points=vertices.map(q=>new Vector3(q.x,q.y,q.z).project(cam));
  const actual={minX:Math.min(...points.map(q=>q.x)),maxX:Math.max(...points.map(q=>q.x)),minY:Math.min(...points.map(q=>q.y)),maxY:Math.max(...points.map(q=>q.y))};
  const estimated=projectComposition(point,slot,vertices,fov,aspect,eye);
  assert(estimated);
  for(const k of Object.keys(actual))assert(Math.abs(actual[k]-estimated[k])<1e-8,k+' differs from Three.js');
 };
 for(const [w,h] of displays){
  const a=w/h,f=cameraFov(w,h),entry=entranceView(f,a),hero=exhibitSlot(0,3);
  verify(entry.point,entry.slot,artworkCorners(hero,{w:hero.maxW,h:hero.maxH}),f,a);
  for(const room of [1,2]){
   const view=roomView(room,f,a),s=exhibitSlot(room,1);
   verify(view.point,view.slot,artworkCorners(s,{w:s.maxW,h:s.maxH}),f,a);
  }
  for(const bench of ATRIUM.benches){
   for(const maxFov of [f,SEATED_FOV_MAX]){
    const v=seatedComposition(bench,f,a,undefined,{maxFov}),d=dist(v.eye,v.subject);
    const target={x:v.eye.x+Math.sin(v.yaw)*d,z:v.eye.z-Math.cos(v.yaw)*d,y:v.eye.y+Math.tan(v.pitch)*d};
    verify(v.eye,target,artworkCorners(v.subject,{w:v.subject.maxW,h:v.subject.maxH}),v.fov,a,v.eye.y);
   }
  }
 }
});


// CA-P06 independent rendered-plane oracle. Recreate makeArt's holder and
// plane transform rather than using artworkCorners() or projectComposition()
// to produce the expected result. The 0.040 m depth is an actual runtime
// contract, not the center of the wall mount. Changes in that contract need
// corresponding independent test updates.
const renderedPlaneCorners=(slot,size)=>{
 const holder=new Object3D(),plane=new Object3D();
 holder.position.set(slot.x,slot.y,slot.z);holder.rotation.y=slot.rot;
 plane.position.z=.040;plane.scale.set(size.w,size.h,1);
 holder.add(plane);holder.updateMatrixWorld(true);
 return [-.5,.5].flatMap(x=>[-.5,.5].map(y=>new Vector3(x,y,0).applyMatrix4(plane.matrixWorld)));
};
const projectionBox=points=>({
 minX:Math.min(...points.map(q=>q.x)),maxX:Math.max(...points.map(q=>q.x)),
 minY:Math.min(...points.map(q=>q.y)),maxY:Math.max(...points.map(q=>q.y))
});
const packageDisplays=[[320,568],[412,824],[1100,760],[844,390],[320,800],[360,800]];
const packageFormats=[.6,1,2.3];
const seatFrame={x:.90,top:.64,bottom:.57};
const packageSize=(s,ar)=>{const h=Math.min(s.maxH,s.maxW/ar);return {w:h*ar,h}};
const assertProjectionDepth=(points,context)=>assert(points.every(p=>Number.isFinite(p.x+p.y+p.z)&&p.z>=-1&&p.z<=1),context);
test('CA-P06: independent actual artwork planes fit 540 standing views, including short landscape',()=>{
 for(const [w,h] of packageDisplays)for(let room=0;room<3;room++)for(let j=0;j<10;j++)for(const ar of packageFormats){
  const a=w/h,f=cameraFov(w,h),s=exhibitSlot(room,j),size=packageSize(s,ar),start=center((room+1)%3);
  const v=artworkView(start,s,size,f,a),label=w+'x'+h+' room '+room+' slot '+j+' ratio '+ar;
  assert(v&&walkable(v.point),label);
  let p=start;for(const q of v.route){assert(segmentClear(p,q),label);p=q}assert(dist(p,v.point)<.01,label);
  const corners=renderedPlaneCorners(s,size);
  assert(corners.every(q=>lineOfSight(v.point,q)),label);
  const cam=new PerspectiveCamera(f,a,.07,42);
  cam.position.set(v.point.x,EYE_HEIGHT,v.point.z);cam.lookAt(s.x,s.y,s.z);cam.updateMatrixWorld(true);
  const points=corners.map(q=>q.clone().project(cam));
  assertProjectionDepth(points,label);assert(inside(projectionBox(points),1+1e-8,1+1e-8),label);
  // Verify the actual world-space corner transform as well as the projection.
  const predicted=artworkCorners(s,size);
  for(let k=0;k<4;k++)assert(corners[k].distanceTo(new Vector3(predicted[k].x,predicted[k].y,predicted[k].z))<1e-8,label);
 }
});
test('CA-P06: actual seated corners verify fit and impossibility for wide, square and tall works',()=>{
 for(const [w,h] of packageDisplays)for(const bench of ATRIUM.benches)for(const ar of packageFormats){
  const a=w/h,base=cameraFov(w,h),s=exhibitSlot(bench.room,bench.room===0?3:8),size=packageSize(s,ar);
  const options={maxFov:SEATED_FOV_MAX,frame:seatFrame};
  const v=seatedComposition(bench,base,a,size,options),arrival=seatView(bench,base,a,size,options);
  const label=w+'x'+h+' '+bench.id+' ratio '+ar;
  assert.deepEqual(v.eye,{x:bench.x,z:bench.z,y:EYE_HEIGHT-.50});
  assert.deepEqual(arrival.point,benchApproach(bench));assert(walkable(arrival.point));
  assert(v.fov>=base&&v.fov<=SEATED_FOV_MAX,label);
  const cam=new PerspectiveCamera(v.fov,a,.07,42);
  cam.position.set(v.eye.x,v.eye.y,v.eye.z);cam.rotation.set(v.pitch,-v.yaw,0,'YXZ');cam.updateMatrixWorld(true);
  const points=renderedPlaneCorners(s,size).map(q=>q.project(cam)),actual=projectionBox(points);
  assertProjectionDepth(points,label);
  for(const key of Object.keys(actual))assert(Math.abs(actual[key]-v.bounds[key])<1e-8,label+' '+key);
  const screenExtent=Math.max(-actual.minX,actual.maxX,-actual.minY,actual.maxY);
  const miss=Math.max(0,-seatFrame.x-actual.minX,actual.maxX-seatFrame.x)+Math.max(0,actual.maxY-seatFrame.top,-seatFrame.bottom-actual.minY);
  assert.equal(v.fullyVisible,screenExtent<=1,label);
  assert.equal(v.fits,miss<1e-7,label);
  if(w===1100||w===844||ar===.6)assert(v.fits,label);
  if(bench.id==='central'&&w===320&&h===800&&ar===1){
   assert.equal(v.fov,96);assert.equal(v.fullyVisible,false);
   assert(screenExtent>1.001,label+' square work must report actual edge crop, not nominal mount visibility');
  }
  if(bench.id==='central'&&w===360&&h===800&&ar===2.3){
   assert.equal(v.fov,96);assert.equal(v.fullyVisible,false);
   assert(screenExtent>1,label+' wide work crosses physical viewport at the cap');
  }
 }
});

test('SW-P02: independent Search Wall projection fits measured-style asymmetric HUD bands',()=>{
 const s=exhibitSlot(SEARCH_ROOM,SEARCH_SLOT),start=center(0);
 for(const [w,h,top,bottom] of [[320,568,184,490],[412,824,184,746],[1100,760,118,674],[844,390,118,306],[360,800,184,722]])for(const ar of [.4,.6375,1,1.6129,3]){
  const a=w/h,f=cameraFov(w,h),size=packageSize(s,ar),frame={minY:1-2*bottom/h,maxY:1-2*top/h,x:.95},v=searchArtworkView(start,s,size,f,a,frame);
  const label=w+'x'+h+' ratio '+ar;
  assert(v?.fits&&walkable(v.point),label);
  const corners=renderedPlaneCorners(s,size);
  assert(corners.every(q=>lineOfSight(v.point,q)),label);
  let p=start;for(const q of v.route){assert(segmentClear(p,q),label);p=q}assert(dist(p,v.point)<.01);
  const cam=new PerspectiveCamera(f,a,.07,42);cam.position.set(v.point.x,EYE_HEIGHT,v.point.z);cam.lookAt(v.slot.x,v.slot.y,v.slot.z);cam.updateMatrixWorld(true);
  const points=corners.map(q=>q.project(cam));assertProjectionDepth(points,label);
  const box=projectionBox(points);
  assert(box.minX>=-.950001&&box.maxX<=.950001&&box.minY>=frame.minY-1e-6&&box.maxY<=frame.maxY+1e-6,label);
  assert(Math.abs(cameraYaw(v.point,v.slot)-cameraYaw(v.point,s))<1e-8,label);
  assert(Math.abs(Math.atan2(v.slot.y-EYE_HEIGHT,dist(v.point,v.slot))-Math.atan2(s.y-EYE_HEIGHT,dist(v.point,s)))<=.30001,label);
 }
 const size=packageSize(s,.6375),a=1100/760,f=cameraFov(1100,760),base=artworkView(start,s,size,f,a);
 const clear=searchArtworkView(start,s,size,f,a,{minY:-1,maxY:1,x:1});
 assert.deepEqual(clear.point,base.point);assert.deepEqual(clear.route,base.route);assert.deepEqual(clear.slot,s);
 const impossible=searchArtworkView(start,s,size,f,a,{minY:.3,maxY:.31,x:.95});
 assert.equal(impossible.fits,false);assert.deepEqual(impossible.point,base.point);assert.deepEqual(impossible.route,base.route);
});
