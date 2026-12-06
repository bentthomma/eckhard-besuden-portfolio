// Camera composition only: no DOM, Three.js, frame loop or movement changes.
import {ATRIUM,ENTRANCE,EYE_HEIGHT,center,bounds,benchApproach,walkable,safeRoute,lineOfSight,routeLength,dist,clamp,cameraYaw,bestViewingPoint} from './walk-core.mjs';
import {exhibitSlot,RANDOM_ROOM,RANDOM_SLOT,SEARCH_ROOM,SEARCH_SLOT} from './wall-model.mjs';

const rad=Math.PI/180,lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const ratio=a=>Number.isFinite(a)&&a>0?clamp(a,.25,4):1.45;
const halfV=f=>Math.tan((Number.isFinite(f)?clamp(f,35,85):55)*rad/2);
const hero=()=>exhibitSlot(RANDOM_ROOM,RANDOM_SLOT);
const pose=(point,slot,eye=EYE_HEIGHT)=>({yaw:cameraYaw(point,slot),pitch:Math.atan2(slot.y-eye,Math.max(.001,dist(point,slot)))});
const reach=(p,room)=>walkable(p)&&p.z<bounds(room).front&&p.z>bounds(room).back;
const aim=(point,yaw,pitch,d=7)=>({x:point.x+Math.sin(yaw)*d,z:point.z-Math.cos(yaw)*d,y:EYE_HEIGHT+Math.tan(pitch)*d});
const rect=(x,z0,z1,y0,y1)=>[z0,z1].flatMap(z=>[y0,y1].map(y=>({x,y,z})));
const visible=(point,vertices)=>vertices.every(q=>lineOfSight(point,q));

// Continuous vertical FOV by aspect, not a device-width breakpoint.
// Portrait widens just enough to fit art horizontally; ultrawide is capped.
export function cameraFov(width,height){
 const a=ratio(width/height);
 return clamp(55+Math.max(0,1.4-a)*24-Math.max(0,a-1.75)*12,47,77);
}

// Same YXZ projection convention as the Three camera, in normalized screen
// coordinates. Returns null for a subject behind the near plane.
export function projectComposition(point,slot,vertices,fov,aspect,eye=EYE_HEIGHT){
 const {yaw,pitch}=pose(point,slot,eye),cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),v=halfV(fov),h=v*ratio(aspect);
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const q of vertices){
  const dx=q.x-point.x,dz=q.z-point.z,dy=q.y-eye,forward=dx*sy-dz*cy,depth=forward*cp+dy*sp;
  if(depth<=.07)return null;
  const x=(dx*cy+dz*sy)/(depth*h),y=(dy*cp-forward*sp)/(depth*v);
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
 }
 return {minX,maxX,minY,maxY,width:maxX-minX,height:maxY-minY};
}
export function artworkCorners(slot,size){
 const tx=Math.cos(slot.rot),tz=-Math.sin(slot.rot);
 return [-1,1].flatMap(a=>[-1,1].map(b=>({x:slot.x+a*tx*size.w/2,y:slot.y+b*size.h/2,z:slot.z+a*tz*size.w/2})));
}
const fitError=(b,h=.91,v=.72)=>b?Math.max(0,-h-b.minX,b.maxX-h)+Math.max(0,-v-b.minY,b.maxY-v):100;

// Landscape: a diagonal architectural portrait with two focal subjects.
// Portrait: the complete central artwork is the primary subject. Do not
// distort the projection in an attempt to include the distant waterfall.
export function entranceView(fov,aspect){
 const a=ratio(aspect),t=smooth((a-.80)/.64);
 const subject=hero();
 const portraitZ=clamp(Math.max(7.18,subject.z+subject.maxW/(2*halfV(fov)*a*.82)),7.18,9.31);
 const point={x:lerp(-.12,-3.75,t),z:lerp(portraitZ,9.15,t)};
 const yaw=cameraYaw(point,subject)+t*.28;
 const pitch=lerp(Math.atan2(1.89-EYE_HEIGHT,dist(point,subject)),.055+Math.max(0,a-1.65)*.035,t);
 return {point,slot:aim(point,yaw,pitch,dist(point,subject)),yaw,pitch};
}
function newView(fov,aspect){
 const a=ratio(aspect),s=exhibitSlot(0,1),corners=rect(s.x,1.51,9.09,.62,2.70);
 const heading=rect(s.x,4.05,6.55,3.20,3.55),candidates=[];
 for(const x of [-.35,.15,.65,.95,1.45,1.85,2.20,2.50])for(const z of [5.45,5.65,5.9])candidates.push({x,z});
 for(const x of [3.2,3.8,4.30,4.40])for(const z of [7.90,8.20,8.50,8.80])candidates.push({x,z});
 let best=null;
 for(const point of candidates){
  if(!reach(point,0)||!visible(point,corners))continue;
  const yaw=(cameraYaw(point,{x:s.x,z:1.51})+cameraYaw(point,{x:s.x,z:9.09}))/2,d=dist(point,s);
  const slot=aim(point,yaw,Math.atan2(1.88-EYE_HEIGHT,d),d);
  const b=projectComposition(point,slot,corners,fov,a),label=projectComposition(point,slot,heading,fov,a);
  if(!b||!label)continue;
  const score=fitError(b,a<.8?.96:.90,.70)*28+Math.abs(b.width/2-(a<.8?.93:.86))*2.2+Math.abs(point.z-s.z)*.12+Math.max(0,label.maxY-.76)*7;
  if(!best||score<best.score)best={point,slot,distance:d,score};
 }
 return best?{point:best.point,slot:best.slot,distance:best.distance}:{point:{x:2.5,z:5.45},slot:s,distance:7.31};
}
function randomView(fov,aspect){
 const s=hero(),a=ratio(aspect),wall=ATRIUM.wall;
 const corners=[-wall.w/2,wall.w/2].flatMap(x=>[0,wall.h].map(y=>({x:wall.x+x,y,z:s.z})));
 let best=null;
 for(let z=5.55;z<=9.31;z+=.16){
  const point={x:0,z},slot={...s,y:1.83};
  if(!reach(point,0))continue;
  const b=projectComposition(point,slot,corners,fov,a);
  if(!b)continue;
  const score=fitError(b,.92,.78)*24+Math.abs(Math.max(b.width,b.height)/2-.78)*3;
  if(!best||score<best.score)best={point,slot,distance:dist(point,s),score};
 }
 return best?{point:best.point,slot:best.slot,distance:best.distance}:{point:{...ENTRANCE},slot:s,distance:dist(ENTRANCE,s)};
}
function waterfallView(fov,aspect){
 const a=ratio(aspect),p=ATRIUM.pool,face=p.x+p.w/2-.045-.17-.008,z0=p.z-p.d/2,z1=p.z+p.d/2;
 const vertices=[...rect(face,z0,z1,.21,4.70),...rect(p.x-p.w/2,z0,z1,0,.21),...rect(p.x+p.w/2,z0,z1,0,.21)];
 let best=null;
 for(let x=-4.38;x<=-1.5;x+=.18)for(const off of [0,.34,.62,-.34]){
  const point={x,z:p.z+off},slot={x:face,z:p.z,y:2.00};
  if(!reach(point,0)||!visible(point,vertices))continue;
  const b=projectComposition(point,slot,vertices,fov,a);
  if(!b)continue;
  const score=fitError(b,.89,.79)*30+Math.abs(Math.max(b.height,b.width)/2-.77)*3+Math.abs(off-.34)*.17;
  if(!best||score<best.score)best={point,slot,distance:dist(point,slot),score};
 }
 return best?{point:best.point,slot:best.slot,distance:best.distance}:{point:{x:-2.5,z:p.z+.34},slot:{x:face,z:p.z,y:2},distance:face+2.5};
}
export function exhibitionView(kind,fov,aspect){
 if(kind==='water')return waterfallView(fov,aspect);
 if(kind==='random')return randomView(fov,aspect);
 if(kind==='search'){
  const s=exhibitSlot(SEARCH_ROOM,SEARCH_SLOT),v=artworkView(center(SEARCH_ROOM),s,{w:s.maxW,h:s.maxH},fov,aspect);
  const point=v?.point||{x:s.x,z:s.z+3};return {slot:s,point,distance:dist(point,s)};
 }
 return newView(fov,aspect);
}

// Deliberate left-wall sequence in each rear gallery. No inherited yaw.
// The central bench separates the two safe aisles in the collection room.
export function roomView(room,fov,aspect){
 if(room===0){const {point,slot}=entranceView(fov,aspect);return {point,slot}}
 if(room!==1&&room!==2)return {point:center(room),slot:null};
 const a=ratio(aspect),s=exhibitSlot(room,1),t=smooth((a-.70)/.65),v=halfV(fov),h=v*a;
 const sequence=[0,1,2].map(i=>exhibitSlot(room,i));
 const lo=Math.min(...sequence.map(q=>q.z-q.maxW/2)),hi=Math.max(...sequence.map(q=>q.z+q.maxW/2));
 // Match the actual width of the three-work sequence rather than a fixed
 // world-space camera distance. On a phone the middle work is the subject.
 const single=clamp(Math.max(s.maxW/(2*h*.82),s.maxH/(2*v*.67)),2.45,7.5);
 const group=clamp(Math.max((hi-lo)/(2*h*.83),s.maxH/(2*v*.67)),2.9,9.05);
 const d=lerp(single,group,t),point={x:s.x+d,z:s.z+.04};
 // The viewing path around the collection bench is continuous and leaves
 // a margin on both sides of its real collision rectangle.
 if(room===1){const b=ATRIUM.benches.find(b=>b.room===room);
  const influence=1-smooth((Math.abs(point.x-b.x)-(b.w/2+.36))/.22);
  point.z=lerp(point.z,Math.max(point.z,b.z+b.d/2+.43),influence);
 }
 // An oblique position sees unequal angular halves of a symmetric wall.
 // Bisect the actual bearings, then intersect the viewing ray with the wall.
 const middle=(cameraYaw(point,{x:s.x,z:lo})+cameraYaw(point,{x:s.x,z:hi}))/2;
 const yaw=lerp(cameraYaw(point,s),middle,t);
 const z=point.z+d*Math.cos(yaw)/Math.sin(yaw);
 return {point,slot:{...s,y:s.y+.06*t,z}};
}

// The consumer currently computes look-at before the seat-height transition.
// Return a virtual target with the exact desired seated direction from the
// approach position. The physical seat and walkable anchor remain unchanged.
export function seatView(bench,fov,aspect){
 const point=benchApproach(bench),eye={x:bench.x,z:bench.z};
 const subject=bench.room===RANDOM_ROOM?{...hero(),y:1.86}:{...exhibitSlot(bench.room,8),y:1.60};
 const yaw=cameraYaw(eye,subject),pitch=Math.atan2(subject.y-(EYE_HEIGHT-.50),dist(eye,subject));
 return {point,slot:aim(point,yaw,pitch,dist(eye,subject))};
}

// Individual work: prioritize whole-art projection and frontal alignment
// before shortest walk. Exact dimensions, not the maximum slot rectangle.
// Only the best few geometric candidates require the expensive safeRoute.
export function artworkView(start,slot,size,fov,aspect){
 if(!walkable(start)||!slot||!size||![slot.x,slot.z,slot.y,slot.nx,slot.nz,slot.rot,size.w,size.h].every(Number.isFinite)||size.w<=0||size.h<=0)return null;
 const a=ratio(aspect),v=halfV(fov),h=v*a,corners=artworkCorners(slot,size);
 const ideal=clamp(Math.max(size.w/(2*h*.80),size.h/(2*v*.69)),1.35,8.5);
 const tx=Math.cos(slot.rot),tz=-Math.sin(slot.rot),candidates=[];
 for(const d of [ideal,ideal*1.10,ideal*.91,ideal*1.24,ideal*.82,ideal*1.43,ideal*.70,1.25,2,3,4,5,6,7,8,9])for(const off of [0,-.28,.28,-.60,.60,-1.05,1.05]){
  const point={x:slot.x+slot.nx*d+tx*off,z:slot.z+slot.nz*d+tz*off};
  if(!walkable(point)||!visible(point,corners))continue;
  const b=projectComposition(point,slot,corners,fov,a);
  if(!b)continue;
  const crop=fitError(b,.88,.75),angle=Math.abs(Math.atan2(off,d)),fill=Math.max(b.width/2/.80,b.height/2/.69);
  const score=crop*90+Math.abs(fill-1)*4+angle*4.5+Math.abs(d-ideal)*.14;
  candidates.push({point,score});
 }
 candidates.sort((a,b)=>a.score-b.score);
 let best=null;
 for(const c of candidates.slice(0,16)){
  const route=safeRoute(start,c.point);if(!route.length)continue;
  const score=c.score+Math.min(40,routeLength(start,route))*.025;
  if(!best||score<best.score)best={point:c.point,route,score};
 }
 return best||bestViewingPoint(start,slot,size,fov,aspect);
}
