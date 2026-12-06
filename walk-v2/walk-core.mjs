export const WIDTH=10,LENGTH=10,FRONT=6,ROOMS=3,HEIGHT=3.8,HALF_DOOR=1.3,CLEAR=.34,THICK=.14;
export const DOORS=[{z:-4,x:-1.05},{z:-14,x:1.05}];
export const names=['Schlüsselwerke','Abstrakte Malerei','Gegenständliche Malerei'];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const roomOf=z=>clamp(Math.floor((FRONT-z)/LENGTH),0,ROOMS-1);
export const center=i=>({x:0,z:FRONT-(i+.5)*LENGTH});
export const bounds=i=>({front:FRONT-i*LENGTH,back:FRONT-(i+1)*LENGTH});
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function walkable(p,r=CLEAR){if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;if(Math.abs(p.x)>WIDTH/2-r-THICK||p.z>FRONT-r-THICK||p.z<FRONT-ROOMS*LENGTH+r+THICK)return false;return DOORS.every(d=>Math.abs(p.z-d.z)>r+THICK||Math.abs(p.x-d.x)<=HALF_DOOR-r);}
export function clampFloor(p){const q={x:clamp(p.x,-WIDTH/2+CLEAR+THICK+.03,WIDTH/2-CLEAR-THICK-.03),z:clamp(p.z,FRONT-ROOMS*LENGTH+CLEAR+THICK+.03,FRONT-CLEAR-THICK-.03)};for(const d of DOORS){if(Math.abs(q.z-d.z)<=CLEAR+THICK&&Math.abs(q.x-d.x)>HALF_DOOR-CLEAR){q.z=d.z+(q.z>=d.z?1:-1)*(CLEAR+THICK+.035)}}return q;}
export function segmentClear(a,b,r=CLEAR){const n=Math.max(1,Math.ceil(dist(a,b)/.10));for(let i=0;i<=n;i++){const t=i/n;if(!walkable({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},r))return false;}return true;}
export function lineOfSight(a,b){if(!Number.isFinite(a.x+b.x+a.z+b.z))return false;for(const d of DOORS){const delta=b.z-a.z;if(Math.abs(delta)<1e-7)continue;const t=(d.z-a.z)/delta;if(t<=.0001||t>=.9999)continue;const x=a.x+(b.x-a.x)*t;if(Math.abs(x-d.x)>HALF_DOOR-.025)return false;}return true;}
export function planPath(start,end){if(!walkable(start))return[];const goal=clampFloor(end);if(!walkable(goal))return[];if(segmentClear(start,goal))return[goal];const from=roomOf(start.z),to=roomOf(goal.z),step=to>from?1:-1;const nodes=[start,goal];for(const d of DOORS){nodes.push({x:d.x,z:d.z+.72},{x:d.x,z:d.z-.72});}for(let i=0;i<ROOMS;i++)nodes.push(center(i));const best=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),used=new Set();best[0]=0;for(let k=0;k<nodes.length;k++){let u=-1;for(let i=0;i<nodes.length;i++)if(!used.has(i)&&(u<0||best[i]<best[u]))u=i;if(u<0||!Number.isFinite(best[u]))break;if(u===1)break;used.add(u);for(let v=1;v<nodes.length;v++){if(used.has(v)||!segmentClear(nodes[u],nodes[v]))continue;const d=best[u]+dist(nodes[u],nodes[v]);if(d<best[v]){best[v]=d;prev[v]=u}}}if(!Number.isFinite(best[1]))return[];const path=[];for(let u=1;u>0;u=prev[u]){if(u<0)return[];path.unshift(nodes[u])}return path;}
export function slots(i){const {front,back}=bounds(i),result=[];for(const [side,x,rot,nx] of [['left',-4.81,Math.PI/2,1],['right',4.81,-Math.PI/2,-1]])for(const z of [front-2.1,front-5,front-7.9])result.push({side,x,z,y:1.7,rot,nx,nz:0,maxW:2.2,maxH:2.04});for(const [side,z,rot,nz,door] of [['front',front-.18,Math.PI,-1,i===0?null:DOORS[i-1]],['back',back+.18,0,1,i===ROOMS-1?null:DOORS[i]]]){let spans=door?[[-4.77,door.x-HALF_DOOR-.10],[door.x+HALF_DOOR+.10,4.77]]:[[-4.77,-.20],[.20,4.77]];for(const [a,b] of spans){result.push({side,x:(a+b)/2,z,y:1.7,rot,nx:0,nz,maxW:Math.min(2.55,b-a-.25),maxH:2.04});}}return result;}
export function viewingPoint(slot,d=2.55){return clampFloor({x:slot.x+slot.nx*d,z:slot.z+slot.nz*d})}
export function fit(w,h,mw,mh){const a=w>0&&h>0?w/h:1;const height=Math.min(mh,mw/a);return {w:height*a,h:height}}
export function wrapAngle(a){return Math.atan2(Math.sin(a),Math.cos(a))}

export function pointerMode(type,button){if(type==='mouse')return button===2?'look':button===0?'select':null;return button===0?'touch':null}
export function pointerAction(mode,moved,cancel=false){return !cancel&&!moved&&(mode==='select'||mode==='touch')?'select':'none'}

export const EYE_HEIGHT=1.62, WALK_SPEED=1.45;
export function lookDelta(mode,dx,dy,sensitivity){const sign=mode==='look'?1:-1;return {yaw:sign*dx*sensitivity,pitch:-sign*dy*sensitivity};}
export function viewingDistance(size,fov,aspect){const halfVertical=Math.tan(fov*Math.PI/360),halfHorizontal=halfVertical*Math.max(.25,aspect);return clamp(Math.max(size.w/(2*halfHorizontal*.76),size.h/(2*halfVertical*.74)),1.25,5.35);}
export function chooseTexture(variants,pixels,existing=null){if(!Array.isArray(variants)||!variants.length)return null;const sorted=variants.slice().sort((a,b)=>a.edge-b.edge),required=Math.max(1,pixels)*1.12;const selected=sorted.find(v=>v.edge>=required)||sorted.at(-1);if(existing&&existing.edge>=selected.edge)return existing;if(existing&&required<=existing.edge*1.15)return existing;return selected;}
export function walkVelocity(previous,remaining,dt){const desired=Math.min(WALK_SPEED,Math.sqrt(Math.max(0,remaining)*2*1.25));return previous+(desired-previous)*(1-Math.exp(-Math.max(0,dt)*5));}
