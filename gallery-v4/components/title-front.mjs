// All artwork tiles share one expanding contour centred on the title (world 0,0).
// The clip path is expressed in each tile's local border-box coordinates.
const contour=[[-.03,-1], [.53,-1.035,1.035,-.56,1.035,.015], [1.05,.58,.55,1.055,-.015,1.035], [-.59,1.055,-1.025,.57,-1.025,.025], [-1.045,-.55,-.58,-1.025,-.03,-1]];
export function titleFrontRadius(g){return Math.hypot(g.w/2,g.h/2)*1.2+16;}
export function titleFrontClip(box,radius,organic=true){
 const x=-box.x,y=-box.y,r=Math.max(.001,radius);
 if(!organic)return `circle(${r}px at ${x}px ${y}px)`;
 const points=a=>a.map((v,i)=>((i%2?y:x)+v*r).toFixed(4)).join(' ');
 return `path("M ${points(contour[0])} ${contour.slice(1).map(a=>'C '+points(a)).join(' ')} Z")`;
}
export function titleFrontFrames(box,g,organic=true){return [{clipPath:titleFrontClip(box,.001,organic)},{clipPath:titleFrontClip(box,titleFrontRadius(g),organic)}];}

// One soft alpha mask, not a hard clipping edge. Its opaque core must cover
// the furthest viewport corner before the browser removes the mask.
export const SOFT_FRONT_SOLID=.70;
export function softFrontDiameter(g){return Math.ceil(2*(Math.hypot(g.w/2,g.h/2)+16)/SOFT_FRONT_SOLID);}
export function sharedFrontFrames(g){const d=softFrontDiameter(g);return [{maskSize:'0px 0px'},{maskSize:`${d}px ${d}px`}];}
