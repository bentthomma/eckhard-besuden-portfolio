import {clamp,workKey} from '../gallery-core.mjs';
import {screenBox,intersects} from './world-layout.mjs';
// Finite, centred justified rows for filtered works: no duplicate paintings
// and no unreachable empty columns. The last short row is not stretched.
export function searchLayout(works,g,{sizes=null}={}){
 const gap=clamp(Math.min(g.w,g.h)*.018,7,16),outer=Math.max(gap,Math.min(32,g.w*.025)),width=Math.max(1,g.w-2*outer);
 const natural=clamp(Math.min(g.h*.34,g.w*.37),94,320);
 // Visible paintings retain their size when the query changes. Shelves
 // are repacked around their existing proportions, rather than stretching
 // every survivor to a new justified row on each keystroke.
 if(sizes?.size){
  const rows=[];let row=[],used=0;
  for(let i=0;i<works.length;i++){const work=works[i],r=Number(work.width)/Number(work.height),ratio=Number.isFinite(r)&&r>0?r:1;
   const saved=sizes.get(workKey(work)),height=Math.min(width/ratio,saved?.height>0?saved.height:natural),w=height*ratio;
   if(row.length&&used+gap+w>width+1e-6){rows.push(row);row=[];used=0;}
   row.push({cell:{kind:'work',work,index:i,ratio},width:w,height});used+=w+(row.length>1?gap:0);
  }
  if(row.length)rows.push(row);
  const bands=rows.map(row=>({row,height:Math.max(...row.map(x=>x.height)),width:row.reduce((sum,x)=>sum+x.width,0)+gap*(row.length-1)}));
  const total=bands.reduce((sum,b)=>sum+b.height,0)+Math.max(0,bands.length-1)*gap;
  let y=-g.h/2+Math.max(outer,(g.h-total)/2);const items=[];
  for(const b of bands){let x=-b.width/2;for(const entry of b.row){const {cell,width,height}=entry;items.push({id:'search:'+workKey(cell.work),cell,box:{x,y:y+(b.height-height)/2,width,height},col:0,row:0});x+=width+gap;}y+=b.height+gap;}
  return {items,maxY:Math.max(0,total+outer*2-g.h),g,gap};
 }
 const rows=[];let row=[],sum=0;
 for(let i=0;i<works.length;i++){const work=works[i],r=Number(work.width)/Number(work.height),ratio=Number.isFinite(r)&&r>0?r:1;
  const next=sum+ratio,filled=next*natural+row.length*gap;
  if(row.length&&filled>width&&Math.abs(sum*natural+(row.length-1)*gap-width)<Math.abs(filled-width)){rows.push(row);row=[];sum=0;}
  row.push({kind:'work',work,index:i,ratio});sum+=ratio;
  if(sum*natural+(row.length-1)*gap>=width){rows.push(row);row=[];sum=0;}
 }
 if(row.length)rows.push(row);
 const bands=rows.map((cells,i)=>{const ratios=cells.reduce((s,c)=>s+c.ratio,0),fit=Math.max(1,(width-(cells.length-1)*gap)/ratios);const height=Math.min(fit,i===rows.length-1?natural*1.38:natural*1.65);return {cells,height};});
 const total=bands.reduce((s,b)=>s+b.height,0)+Math.max(0,bands.length-1)*gap;
 let y=-g.h/2+Math.max(outer,(g.h-total)/2);const items=[];
 for(const band of bands){let x=-(band.cells.reduce((s,c)=>s+c.ratio*band.height,0)+(band.cells.length-1)*gap)/2;for(const cell of band.cells){const box={x,y,width:cell.ratio*band.height,height:band.height};items.push({id:'search:'+workKey(cell.work),cell,box,col:0,row:0});x+=box.width+gap;}y+=band.height+gap;}
 return {items,maxY:Math.max(0,total+outer*2-g.h),g,gap};
}
export const boundSearch=(layout,p)=>({x:0,y:clamp(p.y,0,layout.maxY)});
export function searchWindow(layout,camera,margin,maxNodes){const {g}=layout;return layout.items.flatMap(i=>{const b=screenBox(i.box,camera,g);if(!intersects(b,g.w,g.h,margin))return [];return [{...i,visible:intersects(b,g.w,g.h),score:Math.hypot(b.x+b.width/2-g.w/2,b.y+b.height/2-g.h/2)}];}).sort((a,b)=>Number(b.visible)-Number(a.visible)||a.score-b.score).slice(0,maxNodes);}
// Match by stable artwork identity, never by the changing catalogue index.
// For repeated wall tiles, prefer the closest actual visual position.
export function takeClosest(pool,key,to){const choices=pool.get(key);if(!choices?.length)return null;const distance=r=>Math.hypot(r.rect.left+r.rect.width/2-(to.left+to.width/2),r.rect.top+r.rect.height/2-(to.top+to.height/2));let index=0;for(let i=1;i<choices.length;i++)if(distance(choices[i])<distance(choices[index]))index=i;return choices.splice(index,1)[0];}
export function flipTransform(from,to){if(!(from.width>0&&from.height>0&&to.width>0&&to.height>0))return null;return 'translate3d('+(from.left-to.left)+'px,'+(from.top-to.top)+'px,0) scale('+from.width/to.width+','+from.height/to.height+')';}

// Positional reflow never interpolates width, height or scale.
export function positionTransform(from,to){if(!(from.width>0&&from.height>0&&to.width>0&&to.height>0))return null;const dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2;return 'translate3d('+dx+'px,'+dy+'px,0)';}
