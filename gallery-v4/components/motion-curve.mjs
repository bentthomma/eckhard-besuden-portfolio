// One curve for CSS, WAAPI and the canvas: zero tangent at both ends.
export const MOTION_EASE='cubic-bezier(.58,0,.22,1)';
const axis=(t,a,b)=>3*(1-t)**2*t*a+3*(1-t)*t*t*b+t*t*t;
export function motionProgress(value){
 const x=Math.min(1,Math.max(0,value));if(x===0||x===1)return x;
 let lo=0,hi=1;for(let i=0;i<20;i++){const t=(lo+hi)/2;if(axis(t,.58,.22)<x)lo=t;else hi=t;}
 return axis((lo+hi)/2,0,1);
}
