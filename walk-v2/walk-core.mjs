export const WIDTH=10,LENGTH=10,FRONT=10,ROOMS=3,HEIGHT=3.8,HALF_DOOR=1.3,CLEAR=.34,THICK=.14;
export const DOORS=[{z:-4,x:-1.05,depth:.40,height:2.76},{z:-14,x:1.05,depth:.50,height:3.16}];
// Depth is the half-thickness of each architectural partition. All consumers
// (geometry, hanging, collision, light bake and occlusion) share this model.
export const roomWallDepth=(room,face)=>face==='front'?(DOORS[room-1]?.depth??THICK):face==='back'?(DOORS[room]?.depth??THICK):THICK;
export const names=['Haupthalle','Living Collection','Living Collection · Suche'];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const roomOf=z=>z>=-4?0:z>=-14?1:2;
export const bounds=i=>i===0?{front:10,back:-4}:{front:6-i*LENGTH,back:6-(i+1)*LENGTH};
export const center=i=>i===0?{x:-2.8,z:5.8}:{x:i===1?-2.4:0,z:(bounds(i).front+bounds(i).back)/2};
export const ENTRANCE=Object.freeze({x:.0,z:8.55});
export const ATRIUM=Object.freeze({wall:{x:0,z:1.15,w:3.8,d:.42,h:3.65},pool:{x:3.88,z:5.3,w:1.88,d:4.25,h:.19},benches:[{id:'central',room:0,x:0,z:4.70,w:2.25,d:.56},{id:'collection',room:1,x:0,z:-8.9,w:2.0,d:.52}],plants:[{x:-4.11,z:-.93,r:.34},{x:4.08,z:-2.7,r:.34}]});
const rect=(id,x,z,w,d,opaque=false)=>({id,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,opaque});
export const OBSTACLES=Object.freeze([rect('central-wall',ATRIUM.wall.x,ATRIUM.wall.z,ATRIUM.wall.w,ATRIUM.wall.d,true),rect('water',ATRIUM.pool.x,ATRIUM.pool.z,ATRIUM.pool.w,ATRIUM.pool.d),...ATRIUM.benches.map(b=>rect(b.id,b.x,b.z,b.w,b.d)),...ATRIUM.plants.map((p,i)=>rect('plant'+i,p.x,p.z,2*p.r,2*p.r))]);
const inside=(p,o,r=0)=>p.x>=o.minX-r&&p.x<=o.maxX+r&&p.z>=o.minZ-r&&p.z<=o.maxZ+r;
export function intersectsRect(a,b,o,r=0){let lo=0,hi=1;for(const [k,min,max] of [['x',o.minX-r,o.maxX+r],['z',o.minZ-r,o.maxZ+r]]){const d=b[k]-a[k];if(Math.abs(d)<1e-9){if(a[k]<min||a[k]>max)return false;continue}const t=(min-a[k])/d,u=(max-a[k])/d;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));if(lo>hi)return false}return true}
export const benchApproach=b=>({x:b.x,z:b.z+b.d/2+CLEAR+.12});
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function walkable(p,r=CLEAR){if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;if(Math.abs(p.x)>WIDTH/2-r-THICK||p.z>FRONT-r-THICK||p.z<bounds(ROOMS-1).back+r+THICK)return false;return DOORS.every(d=>Math.abs(p.z-d.z)>r+d.depth||Math.abs(p.x-d.x)<=HALF_DOOR-r)&&!OBSTACLES.some(o=>inside(p,o,r));}
export function clampFloor(p){const q={x:clamp(p.x,-WIDTH/2+CLEAR+THICK+.03,WIDTH/2-CLEAR-THICK-.03),z:clamp(p.z,bounds(ROOMS-1).back+CLEAR+THICK+.03,FRONT-CLEAR-THICK-.03)};for(const d of DOORS){if(Math.abs(q.z-d.z)<=CLEAR+d.depth&&Math.abs(q.x-d.x)>HALF_DOOR-CLEAR){q.z=d.z+(q.z>=d.z?1:-1)*(CLEAR+d.depth+.035)}}for(let n=0;n<4;n++){const hit=OBSTACLES.find(o=>inside(q,o,CLEAR));if(!hit)break;const pad=CLEAR+.06,candidates=[{x:hit.minX-pad,z:q.z},{x:hit.maxX+pad,z:q.z},{x:q.x,z:hit.minZ-pad},{x:q.x,z:hit.maxZ+pad}].filter(walkablePoint=>walkable(walkablePoint));if(!candidates.length)return q;candidates.sort((a,b)=>dist(a,q)-dist(b,q));Object.assign(q,candidates[0])}return q;}
export function segmentClear(a,b,r=CLEAR){if(!walkable(a,r)||!walkable(b,r)||OBSTACLES.some(o=>intersectsRect(a,b,o,r)))return false;const dz=b.z-a.z;for(const d of DOORS){const lo=d.z-r-d.depth,hi=d.z+r+d.depth;if(Math.abs(dz)<1e-12){if(a.z<lo||a.z>hi)continue;if(Math.max(Math.abs(a.x-d.x),Math.abs(b.x-d.x))>HALF_DOOR-r)return false;continue}const t1=(lo-a.z)/dz,t2=(hi-a.z)/dz,t0=Math.max(0,Math.min(t1,t2)),t3=Math.min(1,Math.max(t1,t2));if(t0>t3)continue;const dx=b.x-a.x,x0=a.x+dx*t0,x1=a.x+dx*t3;if(Math.max(Math.abs(x0-d.x),Math.abs(x1-d.x))>HALF_DOOR-r)return false;}return true;}
export function lineOfSight(a,b){if(!Number.isFinite(a.x+b.x+a.z+b.z)||OBSTACLES.some(o=>o.opaque&&intersectsRect(a,b,o,0)))return false;const dz=b.z-a.z;for(const d of DOORS){const lo=d.z-d.depth,hi=d.z+d.depth;if(Math.abs(dz)<1e-8){if(a.z<lo||a.z>hi)continue;if(Math.max(Math.abs(a.x-d.x),Math.abs(b.x-d.x))>HALF_DOOR-.025)return false;continue}const t0=Math.max(0,Math.min((lo-a.z)/dz,(hi-a.z)/dz)),t1=Math.min(1,Math.max((lo-a.z)/dz,(hi-a.z)/dz));if(t0>t1)continue;const dx=b.x-a.x;if(Math.max(Math.abs(a.x+dx*t0-d.x),Math.abs(a.x+dx*t1-d.x))>HALF_DOOR-.025)return false}return true;}
export function planPath(start,end){if(!walkable(start))return[];const goal=clampFloor(end);if(!walkable(goal))return[];if(segmentClear(start,goal))return[goal];const from=roomOf(start.z),to=roomOf(goal.z),step=to>from?1:-1;const nodes=[start,goal];for(const d of DOORS){nodes.push({x:d.x,z:d.z+d.depth+CLEAR+.24},{x:d.x,z:d.z-d.depth-CLEAR-.24});}for(let i=0;i<ROOMS;i++)nodes.push(center(i));for(const o of OBSTACLES){const pad=CLEAR+.085;for(const x of [o.minX-pad,o.maxX+pad])for(const z of [o.minZ-pad,o.maxZ+pad]){const p={x,z};if(walkable(p))nodes.push(p)}}const best=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),used=new Set();best[0]=0;for(let k=0;k<nodes.length;k++){let u=-1;for(let i=0;i<nodes.length;i++)if(!used.has(i)&&(u<0||best[i]<best[u]))u=i;if(u<0||!Number.isFinite(best[u]))break;if(u===1)break;used.add(u);for(let v=1;v<nodes.length;v++){if(used.has(v)||!segmentClear(nodes[u],nodes[v]))continue;const d=best[u]+dist(nodes[u],nodes[v]);if(d<best[v]){best[v]=d;prev[v]=u}}}if(!Number.isFinite(best[1]))return[];const path=[];for(let u=1;u>0;u=prev[u]){if(u<0)return[];path.unshift(nodes[u])}return path;}
export const ROOM_HEIGHTS=[5.85,4.28,5.18];
export const ROOM_INTERIORS=Object.freeze(Array.from({length:ROOMS},(_,i)=>{const b=bounds(i),front=b.front-roomWallDepth(i,'front'),back=b.back+roomWallDepth(i,'back');return Object.freeze({front,back,length:front-back,mid:(front+back)/2,width:WIDTH-2*THICK,height:ROOM_HEIGHTS[i]})}));
export function slots(i){if(i===0){const side=(x,z,nx,maxW=2.3,maxH=2.4)=>({side:nx>0?'left':'right',x,z,y:1.66,rot:nx>0?Math.PI/2:-Math.PI/2,nx,nz:0,maxW,maxH,hero:false});const front=(x,z,nz,maxW=2.5,maxH=2.3)=>({side:nz>0?'back':'front',x,z,y:1.66,rot:nz>0?0:Math.PI,nx:0,nz,maxW,maxH,hero:false});const wall=ATRIUM.wall;return[side(-4.81,8.00,1,2.18,2.08),side(-4.81,5.30,1,2.18,2.08),side(-4.81,2.60,1,2.18,2.08),{...front(wall.x,wall.z+wall.d/2+.04,1,3.24,2.82),side:'central',y:1.91,hero:true},side(4.81,-.45,-1),front(-2.55,9.82,-1),front(2.45,9.82,-1),front(2.50,-3.56,1,2.45),front(-3.68,-3.56,1,1.75,2.1),side(-4.81,-2.45,1,1.92,2.05)]}const {front,back}=bounds(i),result=[];for(const [side,x,rot,nx] of [['left',-4.81,Math.PI/2,1],['right',4.81,-Math.PI/2,-1]])for(const [n,z] of [front-2.1,front-5,front-7.9].entries())result.push({side,x,z,y:1.51,rot,nx,nz:0,maxW:2.18,maxH:n===1?2.08:1.87,hero:false});for(const [side,z,rot,nz,door] of [['front',front-roomWallDepth(i,'front')-.04,Math.PI,-1,i===0?null:DOORS[i-1]],['back',back+roomWallDepth(i,'back')+.04,0,1,i===ROOMS-1?null:DOORS[i]]]){const spans=door?[[-4.77,door.x-HALF_DOOR-.12],[door.x+HALF_DOOR+.12,4.77]]:[[-4.77,-.20],[.20,4.77]];for(const [a,b] of spans){const wide=b-a>3.7;result.push({side,x:(a+b)/2,z,y:wide?1.67:1.51,rot,nx:0,nz,maxW:Math.min(wide?3.35:2.28,b-a-.52),maxH:wide?2.53:1.91,hero:wide&&side==='back'});}}return result;}
export function exhibitSize(work,slot,room,index){const base=fit(work.width,work.height,slot.maxW,slot.maxH);const factors=room===0?[1,.91,.82,.94,.72,.91,.78,.92,.8,.87]:room===1?[.85,1,.76,.92,.78,.97,.84,.92,.88,1]:[.80,.92,.72,.90,.82,.76,.85,.91,.88,1];const factor=slot.hero?1:factors[index%factors.length];return{w:base.w*factor,h:base.h*factor};}
export function viewingPoint(slot,d=2.55){return clampFloor({x:slot.x+slot.nx*d,z:slot.z+slot.nz*d})}
export function fit(w,h,mw,mh){const a=w>0&&h>0?w/h:1;const height=Math.min(mh,mw/a);return {w:height*a,h:height}}
export function wrapAngle(a){return Math.atan2(Math.sin(a),Math.cos(a))}

export function pointerMode(type,button){if(type==='mouse')return button===2?'look':button===0?'select':null;return button===0?'touch':null}
export function pointerAction(mode,moved,cancel=false){return !cancel&&!moved&&(mode==='select'||mode==='touch')?'select':'none'}

export const EYE_HEIGHT=1.62, WALK_SPEED=1.45;
export function lookDelta(mode,dx,dy,sensitivity){const sign=mode==='look'||mode==='trackpad'?1:-1;return {yaw:sign*dx*sensitivity,pitch:-sign*dy*sensitivity};}
export function viewingDistance(size,fov,aspect){const halfVertical=Math.tan(fov*Math.PI/360),halfHorizontal=halfVertical*Math.max(.25,aspect);return clamp(Math.max(size.w/(2*halfHorizontal*.76),size.h/(2*halfVertical*.74)),1.25,5.35);}
export function chooseTexture(variants,pixels,existing=null){if(!Array.isArray(variants)||!variants.length)return null;const sorted=variants.slice().sort((a,b)=>a.edge-b.edge),required=Math.max(1,pixels)*1.12;const selected=sorted.find(v=>v.edge>=required)||sorted.at(-1);if(existing&&existing.edge>=selected.edge)return existing;if(existing&&required<=existing.edge*1.15)return existing;return selected;}
export function walkVelocity(previous,remaining,dt){const desired=Math.min(WALK_SPEED,Math.sqrt(Math.max(0,remaining)*2*1.25));return previous+(desired-previous)*(1-Math.exp(-Math.max(0,dt)*5));}

export function routeLength(start,route){let n=0,p=start;for(const q of route){n+=dist(p,q);p=q}return n}
const lerpPoint=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const unit=(a,b)=>{const d=dist(a,b);return d>1e-8?{x:(b.x-a.x)/d,z:(b.z-a.z)/d}:{x:0,z:0}};
const dot=(a,b)=>a.x*b.x+a.z*b.z;
export function roundedRoute(start,route){if(!route.length)return[];const src=[start,...route],out=[];let last=start;for(let i=1;i<src.length-1;i++){const a=src[i-1],b=src[i],c=src[i+1],d1=dist(a,b),d2=dist(b,c);if(d1<.035||d2<.035){out.push(b);last=b;continue}let accepted=false;for(const radius of [.62,.38,.20,.09]){const cut=Math.min(radius,d1*.38,d2*.38),entry=lerpPoint(b,a,cut/d1),exit=lerpPoint(b,c,cut/d2);const steps=Math.max(5,Math.ceil(cut*20)),curve=[entry];for(let j=1;j<=steps;j++){const t=j/steps;curve.push(lerpPoint(lerpPoint(entry,b,t),lerpPoint(b,exit,t),t))}let prev=last;if(curve.every(q=>{const ok=segmentClear(prev,q);prev=q;return ok})&&segmentClear(exit,c)){out.push(...curve.filter((q,j)=>j>0||dist(last,q)>1e-6));last=exit;accepted=true;break}}if(!accepted){out.push(b);last=b}}
 const goal=src.at(-1);if(dist(last,goal)>1e-8||!out.length)out.push(goal);let prev=start;if(!out.every(q=>{const ok=segmentClear(prev,q);prev=q;return ok}))return route.slice();return out;}
export function safeRoute(start,end){return roundedRoute(start,planPath(start,end))}
export function bestViewingPoint(start,slot,size,fov,aspect){const optimal=viewingDistance(size,fov,aspect),tangent={x:Math.cos(slot.rot),z:-Math.sin(slot.rot)},origin={x:slot.x,z:slot.z};let best=null;for(const k of [1,1.16,.86,1.35,.72])for(const side of [0,-.42,.42,-.8,.8]){const d=clamp(optimal*k,1.12,5.5),q=clampFloor({x:slot.x+slot.nx*d+tangent.x*side,z:slot.z+slot.nz*d+tangent.z*side});const actual=(q.x-slot.x)*slot.nx+(q.z-slot.z)*slot.nz;if(actual<Math.max(.9,optimal*.90)||!walkable(q))continue;const half=size.w*.49;if(![-half,0,half].every(x=>lineOfSight(q,{x:origin.x+tangent.x*x,z:origin.z+tangent.z*x})))continue;const route=safeRoute(start,q);if(!route.length)continue;const cameraAngle=Math.abs(Math.atan2((q.x-slot.x)*tangent.x+(q.z-slot.z)*tangent.z,actual));const score=routeLength(start,route)+Math.abs(actual-optimal)*2.2+cameraAngle*3.5+(actual<optimal?1.4:0);if(!best||score<best.score)best={point:q,route,score}}if(best)return best;const q=viewingPoint(slot,optimal);const route=safeRoute(start,q);return route.length&&lineOfSight(q,slot)?{point:q,route,score:Infinity}:null;}
export function cameraYaw(from,to){return Math.atan2(to.x-from.x,-(to.z-from.z))}
export const PITCH_LIMIT=55*Math.PI/180;
export class WalkMotion{
 constructor(position){if(!walkable(position))throw Error('Invalid start');this.position={...position};this.route=[];this.speed=0;this.heading={x:0,z:-1};this.braking=false;this.pending=null;this.goal=null;this.arrival=false;this.pace=WALK_SPEED}
 get moving(){return this.route.length>0||this.braking||!!this.pending}
 get remaining(){return routeLength(this.position,this.route)}
 get state(){return this.braking?'braking':this.moving?'walking':'idle'}
 clear(){this.route=[];this.speed=0;this.braking=false;this.pending=null;this.goal=null;this.arrival=false}
 go(end,prepared,pace=WALK_SPEED){if(!end||!Number.isFinite(end.x)||!Number.isFinite(end.z))return false;const goal=clampFloor(end);let route=Array.isArray(prepared)?prepared.slice():safeRoute(this.position,goal);let prev=this.position;if(!route.length||dist(route.at(-1),goal)>.001||!route.every(q=>{const valid=segmentClear(prev,q);prev=q;return valid}))route=safeRoute(this.position,goal);if(!route.length)return false;this.arrival=false;this.pace=clamp(pace,WALK_SPEED,2.5);
 const first=route.find(q=>dist(this.position,q)>.03);if(!first){this.clear();this.position={...goal};this.arrival=true;return true}
 const heading=unit(this.position,first);this.goal={...goal};
 if(this.speed>.20&&this.route.length&&dot(this.heading,heading)<.60){this.pending={...goal};this.braking=true;return true}
 this.pending=null;this.braking=false;this.route=route;this.heading=heading;return true}
 halt(immediate=false){this.pending=null;this.arrival=false;this.goal=null;if(immediate||this.speed<.025||!this.route.length){this.clear();return}this.braking=true}
 consume(length){while(this.route.length&&length>1e-8){const next=this.route[0],d=dist(this.position,next);if(d<1e-7){this.position={...next};this.route.shift();continue}const direction=unit(this.position,next),candidate=length>=d?next:lerpPoint(this.position,next,length/d);if(!segmentClear(this.position,candidate)){this.clear();return false}this.heading=direction;this.position={...candidate};if(length>=d){this.route.shift();length-=d}else length=0}return true}
 tick(dt){this.arrival=false;if(!this.moving)return false;let t=Math.min(.10,Math.max(0,dt));if(t===0)return false;const wasMoving=this.moving;
 while(t>1e-8&&this.moving){const step=Math.min(t,.025);t-=step;const remaining=this.remaining;if(this.braking){const nextSpeed=Math.max(0,this.speed-3.4*step);if(!this.consume(Math.min(remaining,(this.speed+nextSpeed)*step*.5)))break;this.speed=nextSpeed;if(this.speed<.001||!this.route.length){const pending=this.pending;this.clear();if(pending)this.go(pending,undefined,this.pace);else break}continue}
 if(!this.route.length){this.clear();break}if(remaining<.009){this.consume(remaining);this.clear();this.arrival=true;break}
 let targetSpeed=Math.min(this.pace,Math.sqrt(2*1.65*remaining));if(this.route.length>1){const h1=unit(this.position,this.route[0]),h2=unit(this.route[0],this.route[1]),angle=Math.acos(clamp(dot(h1,h2),-1,1));if(angle>.45){const cornerSpeed=clamp(.90-angle*.27,.28,.85);targetSpeed=Math.min(targetSpeed,Math.sqrt(cornerSpeed*cornerSpeed+2*1.65*dist(this.position,this.route[0])))}}
 const old=this.speed,next=clamp(targetSpeed,Math.max(0,old-2.4*step),old+1.55*step),travel=Math.min(remaining,Math.max(0,(old+next)*step*.5));if(!this.consume(travel))break;this.speed=next;if(!this.route.length){this.clear();this.arrival=true;break}}
 return wasMoving}
 teleport(goal){const q=clampFloor(goal);if(!walkable(q))return false;this.clear();this.position=q;this.arrival=true;return true}
}
export class PointerSession{
 constructor(){this.contacts=new Set();this.active=null;this.blocked=false}
 down(e,trackpad=false){const type=e.pointerType,mouse=type==='mouse';if(this.contacts.has(e.pointerId))return{accepted:false};if(mouse&&e.button!==0&&e.button!==2)return{accepted:false};this.contacts.add(e.pointerId);
 if(this.contacts.size>1){this.blocked=true;this.active=null;return{accepted:true,blocked:true}}
 const mode=mouse?(e.button===2||(e.buttons&2)!==0?'look':e.button===0?(trackpad?'trackpad':'select'):null):e.button===0?'touch':null;
 if(!mode||this.blocked){this.blocked=true;return{accepted:false}}const a={id:e.pointerId,mode,button:e.button,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false,look:mode==='look',type};this.active=a;return{accepted:true,beginLook:a.look}}
 chord(e){const a=this.active;if(!a||a.type!=='mouse'||this.blocked)return{beginLook:false};if((e.buttons&3)===3&&a.mode!=='look'){a.mode='look';a.button=2;a.moved=true;a.look=true;return{beginLook:true}}return{beginLook:false}}
 move(e){const a=this.active;if(!a||a.id!==e.pointerId||this.blocked)return{active:false};
 if(a.type==='mouse'){if((e.buttons&3)===3&&a.mode!=='look'){a.mode='look';a.moved=true;a.look=true;a.button=2;const dx=e.clientX-a.x,dy=e.clientY-a.y;a.x=e.clientX;a.y=e.clientY;return{active:true,beginLook:true,mode:'look',dx,dy}}if(!(e.buttons&(a.mode==='look'?2:1))){this.active=null;this.blocked=true;return{active:true,cancelled:true}}}
 const threshold=a.mode==='look'?0:a.type==='touch'?9:5,nowMoved=Math.hypot(e.clientX-a.startX,e.clientY-a.startY)>threshold;let beginLook=false,dx=e.clientX-a.x,dy=e.clientY-a.y;if(!a.moved&&nowMoved){a.moved=true;if(a.mode!=='select'&&!a.look){a.look=true;beginLook=true;dx=e.clientX-a.startX;dy=e.clientY-a.startY}}
 a.x=e.clientX;a.y=e.clientY;return{active:true,beginLook,mode:a.mode,dx:a.look&&a.moved?dx:0,dy:a.look&&a.moved?dy:0}}
 up(e,cancel=false){const a=this.active;this.contacts.delete(e.pointerId);const valid=!!a&&a.id===e.pointerId&&!this.blocked&&!cancel;
 const moved=valid&&(a.moved||Math.hypot(e.clientX-a.startX,e.clientY-a.startY)>(a.type==='touch'?9:5));const select=valid&&!moved&&a.mode!=='look'&&(a.type!=='mouse'||e.button===0);
 if(a?.id===e.pointerId)this.active=null;if(!this.contacts.size){this.blocked=false;this.active=null}return select?'select':'none'}
 reset(){this.contacts.clear();this.active=null;this.blocked=false}
}

// Angular springs are frame-rate independent, shortest-arc, critically damped and bounded.
// They intentionally have no overshoot; manual input uses a faster response than guidance.
export function angularStep(value,target,velocity,dt,{response=.19,maxRate=2.2,wrap=true}={}){const delta=wrap?wrapAngle(target-value):target-value;if(Math.abs(delta)<.00018&&Math.abs(velocity)<.001)return{value:value+delta,velocity:0,active:false};const t=clamp(dt,0,.08),omega=2/Math.max(.04,response),displacement=-delta,decay=Math.exp(-omega*t),b=velocity+omega*displacement;const nextD=(displacement+b*t)*decay;let v=(velocity-omega*b*t)*decay,step=delta+nextD;step=clamp(step,-maxRate*t,maxRate*t);if(Math.sign(step)!==Math.sign(delta)||Math.abs(step)>=Math.abs(delta)){step=delta;v=0}else v=clamp(v,-maxRate,maxRate);return{value:value+step,velocity:v,active:Math.abs(delta-step)>.00018||Math.abs(v)>.001};}
export function alongRoute(p,route,distance){let prev=p;for(const next of route){const length=dist(prev,next);if(length>=distance&&length>1e-8)return lerpPoint(prev,next,distance/length);distance-=length;prev=next}return prev}
export function walkingGaze(p,route,current,art=null){const remaining=routeLength(p,route);if(remaining<.05)return{yaw:current,pitch:null};const ahead=alongRoute(p,route,Math.min(remaining,1.65));let heading=cameraYaw(p,ahead),delta=wrapAngle(heading-current);const deadzone=.36;heading=current+Math.sign(delta)*Math.max(0,Math.abs(delta)-deadzone);let pitch=null;if(art){const t=clamp(1-remaining/3.1,0,1),weight=t*t*(3-2*t),toArt=cameraYaw(p,art);heading+=wrapAngle(toArt-heading)*weight;pitch=Math.atan2(art.y-EYE_HEIGHT,Math.max(.3,dist(p,art)))*weight}return{yaw:heading,pitch};}
export function detailFit(w,h,bounds){if(!w||!h||!bounds.width||!bounds.height)return null;const scale=Math.min(bounds.width/w,bounds.height/h),width=w*scale,height=h*scale;return{left:bounds.left+(bounds.width-width)/2,top:bounds.top+(bounds.height-height)/2,width,height}}

// One shared destination for the complete waterfall installation, not a
// close-up of its animated surface. On very narrow screens the room width
// bounds the achievable framing; the visitor remains free to look around.
export function waterView(fov=55,aspect=1.6){
 const pool=ATRIUM.pool,faceX=pool.x+pool.w/2-.045-.17-.008,halfV=Math.tan(clamp(fov,35,100)*Math.PI/360);
 const distance=Math.max(5.8,4.25/(2*halfV*.82),pool.d/(2*halfV*Math.max(.25,aspect)*.80));
 const slot={x:faceX,z:pool.z,y:2.10};
 const point=clampFloor({x:faceX-distance,z:pool.z+.45});
 return {slot,point,distance:dist(point,slot)};
}
