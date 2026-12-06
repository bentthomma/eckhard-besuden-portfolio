import {clamp,wrapAngle,alongRoute,cameraYaw,dist,roomOf,WALK_SPEED} from './walk-core.mjs';
export const BASE_EDGE=256,FADE_MS=240,REQUEST_GRACE=6500;
export const budgetFor=mobile=>(mobile?24:40)*1024*1024;
export function gpuBytes(w,h){return Math.ceil(Math.max(0,w)*Math.max(0,h)*4*4/3)}
export function variantBytes(work,variant){if(!variant)return 0;const ratio=work.width/work.height;const w=ratio>=1?variant.edge:Math.max(1,Math.round(variant.edge*ratio)),h=ratio>=1?Math.max(1,Math.round(variant.edge/ratio)):variant.edge;return gpuBytes(variant.width||w,variant.height||h)}
// Predict intent from the input target and angular velocity, not only the rendered frame.
// Walking samples use the actual collision-safe route, never a straight ray through walls.
export function prediction({position,yaw,pitch,yawTarget=yaw,pitchTarget=pitch,yawVelocity=0,pitchVelocity=0,route=[],speed=0,autoTurn=false,arrival=null}){
 const poses=[],add=(p,y,pi,lead)=>{if(!Number.isFinite(p.x+p.z+y+pi))return;if(poses.some(a=>dist(p,a)<.09&&Math.abs(wrapAngle(y-a.yaw))<.09&&Math.abs(pi-a.pitch)<.07))return;poses.push({x:p.x,z:p.z,yaw:y,pitch:clamp(pi,-.96,.96),lead})};
 const delta=wrapAngle(yawTarget-yaw);
 add(position,yaw,pitch,0);
 add(position,yaw+delta*.55,pitch+(pitchTarget-pitch)*.55,.20);
 add(position,yawTarget,pitchTarget,.45);
 add(position,yawTarget+clamp(yawVelocity*.23,-.60,.60),pitchTarget+clamp(pitchVelocity*.20,-.25,.25),.68);
 if(route.length){const rate=Math.max(.72,Math.min(WALK_SPEED,Math.max(speed,1.25)));
   for(const horizon of [.55,1.30]){const p=alongRoute(position,route,rate*horizon),ahead=alongRoute(position,route,rate*horizon+1.65);const y=autoTurn&&dist(p,ahead)>.09?cameraYaw(p,ahead):yawTarget;add(p,y,pitchTarget,horizon);
    if(arrival&&dist(p,arrival)<4)add(p,cameraYaw(p,arrival),Math.atan2((arrival.y||1.6)-1.62,Math.max(.2,dist(p,arrival))),horizon)}
 }return poses.slice(0,8);
}
export function detailVariant(work,pixels,current=null){const base=work.base?.edge||BASE_EDGE,required=Math.max(1,pixels)*1.10;if(required<=base*.94)return null;const choices=(work.variants||[]).filter(v=>v.edge>base).sort((a,b)=>a.edge-b.edge);const next=choices.find(v=>v.edge>=required)||choices.at(-1)||null;if(current&&next&&current.edge>=next.edge)return null;return next}
export function texturePriority({visible=false,predicted=false,lead=1,pixels=0,target=false,reserve=false}){if(target)return 1900+Math.min(pixels,500)/4;if(visible)return 1100+Math.min(pixels,1000)/4;if(predicted)return 660-Math.min(lead,2)*130+Math.min(pixels,1000)/5;if(reserve)return 90+Math.min(pixels,500)/10;return 0}
export function evictionOrder(artworks){return artworks.filter(a=>a.detail&&!a.transition&&!a.job&&a.priority<300).sort((a,b)=>a.priority-b.priority||a.lastUsed-b.lastUsed)}
export function fadeProgress(now,start){const t=clamp((now-start)/FADE_MS,0,1);return t*t*(3-2*t)}
