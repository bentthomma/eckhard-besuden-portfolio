// Geometry helpers kept independent from WebGL for deterministic tests.
export const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
export function cameraFov(width,height){if(!width||!height)return 42;const aspect=width/height;return clamp(2*Math.atan(Math.tan(21*Math.PI/180)/Math.min(1,aspect))*180/Math.PI,42,86)}
export const dragThreshold=(x,y)=>Math.hypot(x,y)>7;
export function pinchRadius(radius,start,current){if(!Number.isFinite(start)||!Number.isFinite(current)||start<=0||current<=0)return clamp(radius,3.5,14);return clamp(radius*start/current,3.5,14)}
export function projectedBounds(points,rect){if(!points.length||!rect.width||!rect.height||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;const xs=points.map(p=>rect.left+(p.x+1)*rect.width/2),ys=points.map(p=>rect.top+(1-p.y)*rect.height/2);const left=clamp(Math.min(...xs),rect.left,rect.left+rect.width),right=clamp(Math.max(...xs),rect.left,rect.left+rect.width),top=clamp(Math.min(...ys),rect.top,rect.top+rect.height),bottom=clamp(Math.max(...ys),rect.top,rect.top+rect.height);return {left,top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)}}
