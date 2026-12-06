// One stationary, precomputed pigment-density field. Only its position changes.
export const PAINT_MASK_RATIO=2.45;
export const PAINT_MASK_CORE=.48;
export const PAINT_MASK_URL='/components/painterly-mask.v2.png';
// Calibrated against the integrated pigment density, rather than visual
// duration alone: the middle does not rush, and the final wet edge settles late.
export const PAINT_FLOW_EASE='cubic-bezier(.35,.55,.97,.49)';
export const PAINT_LOBES=Object.freeze([
 [.025,.056,.265],[.152,.049,.17],[.263,.072,.315],[.431,.045,.18],
 [.551,.067,.285],[.702,.052,.205],[.817,.061,.31],[.975,.060,.23]
]);
const clamp01=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
function hash(x,y){let n=Math.imul(x,374761393)+Math.imul(y,668265263)+1442695041;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function noise(x,y){const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy);return mix(mix(hash(ix,iy),hash(ix+1,iy),u),mix(hash(ix,iy+1),hash(ix+1,iy+1),u),v)*2-1;}
export function paintContour(x){let reach=0;for(const [cx,spread,length] of PAINT_LOBES)reach=Math.max(reach,length*Math.exp(-.5*((x-cx)/spread)**2));return .505+reach+.022*noise(x*13,7)+.012*noise(x*36,19);}
export function pigmentAlpha(x,y,contour=paintContour(x)){
 if(y<=PAINT_MASK_CORE)return 255;if(y>=.95)return 0;
 const warp=.047*noise(x*16,y*16)+.028*noise(x*37+13,y*35+8)+.012*noise(x*87,y*79)+.005*noise(x*190,y*170);
 const depth=contour-y+warp;
 const feather=.077+.027*(noise(x*9+27,y*12)+1);
 const wash=smooth((depth+feather)/(feather+.045));
 const grain=1-.20*(.5+.5*noise(x*170+8,y*190+17))*(4*wash*(1-wash));
 const core=1-smooth((y-PAINT_MASK_CORE)/.09);
 return Math.round(255*Math.max(core,wash*grain));
}
// Cumulative pigment: travelling down never makes a previously exposed pixel
// disappear again. Noise is confined to the irregular wet edge.
export function paintAlphaField(width,height){
 const pixels=new Uint8Array(width*height);
 for(let x=0;x<width;x++){const u=x/(width-1),contour=paintContour(u);let ink=0;
  for(let y=height-1;y>=0;y--){ink=Math.max(ink,pigmentAlpha(u,y/(height-1),contour));pixels[y*width+x]=ink;}
 }
 return pixels;
}
export function paintFrontGeometry(g){const height=Math.ceil(PAINT_MASK_RATIO*Math.max(1,g.h));return {height,start:-Math.ceil(height*.95),end:Math.ceil(Math.max(1,g.h)-height*PAINT_MASK_CORE)+2};}
export function paintFrontFrames(g){const {start,end}=paintFrontGeometry(g);return [{maskPosition:`50% ${start}px`},{maskPosition:`50% ${end}px`}];}
