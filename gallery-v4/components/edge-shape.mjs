const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function perimeterGeometry(w,h){
 const short=Math.min(w,h),inset=clamp(short*.031,10,30),bow=clamp(short*.016,5,17),radius=clamp(short*.054,15,50),feather=clamp(short*.0045,1.7,4.5);
 return {w,h,inset,bow,radius,feather};
}
// The visible boundary is a four-sided, tangent-continuous paper curve in
// actual viewport pixels. Wide screens never stretch the side margins.
export function perimeterPath(w,h){
 const {inset:i,bow:b,radius:r}=perimeterGeometry(w,h),l=i,t=i,R=w-i,B=h-i,cx=w/2,cy=h/2;
 const x=(R-l-2*r)/6,y=(B-t-2*r)/6;
 return `M${l+r} ${t} C${l+r+x} ${t} ${cx-x} ${t+b} ${cx} ${t+b} C${cx+x} ${t+b} ${R-r-x} ${t} ${R-r} ${t} Q${R} ${t} ${R} ${t+r} C${R} ${t+r+y} ${R-b} ${cy-y} ${R-b} ${cy} C${R-b} ${cy+y} ${R} ${B-r-y} ${R} ${B-r} Q${R} ${B} ${R-r} ${B} C${R-r-x} ${B} ${cx+x} ${B-b} ${cx} ${B-b} C${cx-x} ${B-b} ${l+r+x} ${B} ${l+r} ${B} Q${l} ${B} ${l} ${B-r} C${l} ${B-r-y} ${l+b} ${cy+y} ${l+b} ${cy} C${l+b} ${cy-y} ${l} ${t+r+y} ${l} ${t+r} Q${l} ${t} ${l+r} ${t}Z`;
}
export function perimeterSvg(w,h){const {feather:f}=perimeterGeometry(w,h),o=Math.ceil(f*4);return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><filter id="f" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${f}"/></filter></defs><path fill="white" fill-rule="evenodd" filter="url(#f)" d="M${-o} ${-o}H${w+o}V${h+o}H${-o}Z ${perimeterPath(w,h)}"/></svg>`;}
export function applyPerimeter(stage,g){stage.style.setProperty('--perimeter-image',`url("data:image/svg+xml,${encodeURIComponent(perimeterSvg(g.w,g.h))}")`);}
