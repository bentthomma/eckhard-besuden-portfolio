// Camera scale is independent of the physical viewport and packed layout.
export const GALLERY_ZOOM=Object.freeze({min:.65,max:2.6,step:1.25});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const clampGalleryZoom=z=>clamp(Number.isFinite(z)?z:1,GALLERY_ZOOM.min,GALLERY_ZOOM.max);
export const zoomViewport=(g,z)=>({...g,w:g.w/z,h:g.h/z});
export function cameraAtZoom(camera,oldZoom,newZoom,from,to=from){
 return {x:camera.x+from.x/oldZoom-to.x/newZoom,y:camera.y+from.y/oldZoom-to.y/newZoom};
}
export function zoomSearchBounds(layout,p,z){
 const {g,maxY}=layout,halfW=g.w/(2*z),halfH=g.h/(2*z);
 const x=Math.max(0,g.w/2-halfW),lo=halfH-g.h/2,hi=g.h/2+maxY-halfH;
 return {x:clamp(p.x,-x,x),y:lo>hi?maxY/2:clamp(p.y,lo,hi)};
}
export function zoomNodeBudget(base,z,low=false){return Math.min(low?96:152,Math.max(base,Math.ceil(base/Math.min(1,z)**2)));}
export function scaleRect(r,z){return {left:r.left/z,top:r.top/z,right:r.right/z,bottom:r.bottom/z,width:r.width/z,height:r.height/z};}
export function touchPair(points){const [a,b]=Array.from(points.values());return a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:null;}
export function shouldNavigate(current,next,pending,force=false){return force||pending!==null||current!==next;}
