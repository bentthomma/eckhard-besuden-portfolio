import {clamp,ease} from './model.mjs';
export const STATIONS=3;
export function cameraPose(position=1,depth=0){return {position:clamp(Number(position)||0,0,STATIONS-1),depth:clamp(Number(depth)||0,-.16,.16)}}
export function nearestStation(position){return clamp(Math.round(position),0,STATIONS-1)}
export function roomGeometry(w,h){w=Math.max(1,w);h=Math.max(1,h);const compact=w<700,aspect=compact?1.38:1.65,width=Math.min(w*(compact?.87:.61),h*aspect*.91),height=width/aspect;return {w,h,width,height,perspective:Math.max(900,w*1.45),radius:width*(compact?1.31:1.56),step:32,cx:w/2,cy:h*.5}}
export function projectStation(g,index,camera){const delta=index-camera.position,angle=delta*g.step*Math.PI/180,visible=Math.abs(delta)<=1.75;const x=g.radius*Math.sin(angle)||0,z=(-g.radius*(1-Math.cos(angle))+camera.depth*g.perspective)||0;const y=Math.abs(delta)*g.height*.045;return {index,delta,visible,x,y,z,yaw:(-delta*g.step)||0,opacity:Math.abs(delta)<.12?1:clamp(1-Math.max(0,Math.abs(delta)-.15)*.25,.55,1),zIndex:Math.round(100-Math.abs(delta)*25),scale:g.perspective/(g.perspective-z)}}
export function panelTransform(g,p){return 'perspective('+g.perspective.toFixed(2)+'px) translate3d('+p.x.toFixed(2)+'px,'+p.y.toFixed(2)+'px,'+p.z.toFixed(2)+'px) rotateY('+p.yaw.toFixed(2)+'deg)'}
export function dragCamera(origin,dx,dy,width){return cameraPose(origin.position-dx/Math.max(220,width*.56),origin.depth+dy/Math.max(650,width*2.8))}
export function interpolateCamera(a,b,t){const p=ease(t);return cameraPose(a.position+(b.position-a.position)*p,a.depth+(b.depth-a.depth)*p)}
export function roomFrameAllowed(s){return !!(s.active&&s.entered&&!s.entryFlying&&!s.moving&&!s.hidden&&!s.closing)}
export function roomViewerRect(w,h){const m=w<760||h<500?12:32;return {left:m,top:m,width:Math.max(1,w-2*m),height:Math.max(1,h-2*m)}}

// The real WebGL document is only started in the opened viewer; small room tiles use an identified artwork.
export function roomAutoPreview(id){return id==='v1'||id==='admin-demo'}
