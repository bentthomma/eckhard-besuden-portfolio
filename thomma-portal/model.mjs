export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const ease=t=>{t=clamp(t,0,1);return t*t*t*(t*(t*6-15)+10)};
export function portalGeometry(w,h){if(!(w>0&&h>0))throw Error("invalid viewport");const scale=Math.min(w*.79,1020,h*2.5)/859;return {w,h,scale,x:(w-859*scale)/2+326*scale,y:h*(h<440?.39:.44),end:Math.hypot(w/(2*42),h/(2*46))*1.12};}
export function portalPose(g,t){t=clamp(t,0,1);return {x:g.x+(g.w/2-g.x)*t,y:g.y+(g.h/2-g.y)*t,scale:g.scale*Math.pow(g.end/g.scale,t),opacity:ease(clamp((t-.18)/.64,0,1)),stageScale:.965+.035*t};}
export function customerPreviews(data){return data.items.filter(i=>i.kind==="version"||i.kind==="admin")}
export function normalize(s){return String(s??"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase("de")}
export function detailMatch(item,kind,query,developer){if(item.kind==="version"||item.kind==="admin")return false;if(!developer&&["history","study"].includes(item.kind))return false;if(kind!=="all"&&item.kind!==kind)return false;return !query||normalize([item.title,item.description,item.label,developer?item.branch:""].join(" ")).includes(normalize(query.trim()))}

// Expanded preview preserves the original iframe and its aspect ratio.
export function previewRect(w,h,ratio){const compact=w<=760||h<=500,margin=compact?12:36,bar=w<=760?54:56,availW=Math.max(1,w-2*margin),availH=Math.max(1,h-2*margin-bar);if(compact)return {left:margin,top:margin,width:availW,height:Math.max(1,h-2*margin)};const width=Math.min(availW,availH*ratio),height=width/ratio+bar;return {left:(w-width)/2,top:(h-height)/2,width,height}}
export function flipTransform(from,to){return 'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+(from.width/to.width)+','+(from.height/to.height)+')'}

export const MOTION=Object.freeze({entry:2200,open:920,close:760,phase:380,curve:"cubic-bezier(.42,0,.22,1)"});

// Original website is the comparison baseline; never count it as a new design.
export function displayPreviews(data){return [data.legacy,...customerPreviews(data)]}
