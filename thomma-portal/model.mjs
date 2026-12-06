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

export function aperturePose(g,clock){const p=portalPose(g,ease(clock)),x=p.x,y=p.y,s=p.scale,rx=42*s,ry=46*s;return{x,y,s,left:x-rx,right:x+rx,top:y-ry,bottom:y+ry,opacity:1-p.opacity}}
const tx=(x,y)=>'translate3d('+x.toFixed(3)+'px,'+y.toFixed(3)+'px,0)';
export function layerTransforms(g,clock){const p=aperturePose(g,clock),o=.35;return {logo:tx(p.x-326*p.s,p.y-70*p.s)+' scale('+p.s.toFixed(7)+')',corner:tx(p.left,p.top)+' scale('+p.s.toFixed(7)+')',left:tx(Math.min(g.w,p.left+o)-g.w,0),right:tx(Math.max(0,p.right-o),0),top:tx(0,Math.min(g.h,p.top+o)-g.h),bottom:tx(0,Math.max(0,p.bottom-o)),veil:p.opacity}}
export function motionFrames(g,steps=64){const keys=['logo','corner','left','right','top','bottom','veil'],out=Object.fromEntries(keys.map(k=>[k,[]]));for(let j=0;j<=steps;j++){const offset=j/steps,p=layerTransforms(g,offset);for(const k of keys)out[k].push(k==='veil'?{offset,opacity:p[k]}:{offset,transform:p[k]})}return out}
export function canMountPreview({entered,entryFlying,viewerSettled,visible,active}){return !!(entered&&!entryFlying&&viewerSettled&&visible&&active)}

export function previewPoolLimit(width,saveData=false){return width<=760||saveData?1:2}
export function selectPreviewTargets(entries,limit){return entries.filter(e=>e.ratio>=.12&&e.pixels>=40).sort((a,b)=>b.ratio-a.ratio||a.priority-b.priority).slice(0,limit).map(e=>e.id)}
export function canMountThumbnail({entered,entryFlying,visible,viewerOpen,transitioning}){return !!(entered&&!entryFlying&&visible&&!viewerOpen&&!transitioning)}
export function entryButtonSpec(w,h){const compact=h<=440,short=h<=340;return {width:Math.min(w-40,compact?350:Math.max(290,Math.min(480,w*.30))),height:short?54:compact?64:w<=480?80:96,bottom:short?10:compact?18:Math.max(24,h*.14)}}
