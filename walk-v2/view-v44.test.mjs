import test from 'node:test';import assert from 'node:assert/strict';
import {cameraFov,entranceView,exhibitionView,roomView,seatView} from './view-v44.mjs';
import {ATRIUM,ENTRANCE,walkable,safeRoute,segmentClear,dist} from './walk-core.mjs';
test('camera presets retain safe reachable destinations at representative display aspects',()=>{for(const [w,h] of [[320,568],[412,824],[1100,760],[1920,1080],[2560,1080]]){const fov=cameraFov(w,h),aspect=w/h;assert(Number.isFinite(fov)&&fov>=35&&fov<=100);const e=entranceView(fov,aspect);assert(Number.isFinite(e.yaw)&&Number.isFinite(e.pitch));const views=[e,...['new','random','water'].map(k=>exhibitionView(k,fov,aspect)),...[0,1,2].map(i=>roomView(i,fov,aspect)),...ATRIUM.benches.map(b=>seatView(b,fov,aspect))];for(const v of views){assert(walkable(v.point));if(v.slot)assert(Number.isFinite(v.slot.x+v.slot.y+v.slot.z));const route=safeRoute(ENTRANCE,v.point);assert(route.length);let p=ENTRANCE;for(const q of route){assert(segmentClear(p,q));p=q}assert(dist(p,v.point)<.01)}}});


import {projectComposition,artworkCorners,artworkView} from './view-v44.mjs';
import {EYE_HEIGHT,center,slots,fit,benchApproach,lineOfSight,cameraYaw} from './walk-core.mjs';
import {exhibitSlot} from './wall-model.mjs';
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
   assert(near(Math.atan2(v.slot.y-EYE_HEIGHT,dist(v.point,v.slot)),Math.atan2(s.y-(EYE_HEIGHT-.50),dist(eye,s))));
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
