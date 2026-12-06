import {clamp} from '../gallery-core.mjs';
import {MODULES,screenBox,intersects} from './world-layout.mjs';
// Opening protection is measured in full viewport heights from the title, including the repeating seam.
export const editorialClearance=id=>id==='contact'?5:id==='partner'?4:2.5;
// The actual title cell reserves its own wall space. Size it from the
// same type scale as the live wordmark, not a fixed picture-shaped mask.
export function identitySize(g){
 const type=Math.min(g.w*.116,g.h*.126,112);
 return {width:Math.max(1,Math.min(g.w*.81,type*7.1+18,814)),height:Math.max(1,Math.min(g.h*.70,type*2.5+82))};
}
// Justified artwork rows, laid out once per catalogue or viewport change.
// Exact aspect ratios, no crops; one shared gutter in both axes.
export function packWorld(works,g,{identity=true}={}){
 const gap=clamp(Math.min(g.w,g.h)*.018,7,16),naturalH=clamp(Math.min(g.h*.37,g.w*.72),112,420);
 let periodX=Math.max(g.w*3.25,naturalH*10.5);
 const {width:introWidth,height:introHeight}=identitySize(g);
 const cells=[];
 // Keep the opening art-first. The contact island is deliberately rare.
 const editorial=MODULES.filter(id=>id!=='contact');
 const contactAfter=Math.floor(works.length/2);

 for(let i=0;i<works.length;i++){
  const work=works[i],ratio=Number(work.width)/Number(work.height);
  cells.push({kind:'work',work,index:i,ratio:Number.isFinite(ratio)&&ratio>0?ratio:1});
  if(i>=47&&(i-47)%12===0&&i<works.length-48)cells.push({kind:'module',id:editorial[Math.floor((i-47)/12)%editorial.length],ratio:g.w<600?1.18:1.6});
  if(i===contactAfter&&works.length>=48)cells.push({kind:'module',id:'contact',ratio:g.w<600?1.18:1.6});
 }
 if(!cells.length)return {rows:[],periodX,periodY:1,items:[],anchors:new Map(),gap,g};
 // Pick row breaks by accumulated natural widths, not a fixed number of slots.
 const rows=[];let pending=[],sum=0,remaining=cells;
 // Reserve a full centred opening cell and justify its neighbours at the
 // same height. Derive the common horizontal repeat from that first band.
 // Every original remains a work cell and is rendered once per period.
 if(identity){
  const opening=[{kind:'module',id:'intro',ratio:introWidth/introHeight}];
  let width=introWidth+gap,n=0;
  while(n<cells.length){
   const cell=cells[n];if(cell.kind!=='work')break;
   const add=cell.ratio*introHeight+gap;
   if(n>0&&width+add>periodX&&Math.abs(periodX-width)<=Math.abs(periodX-width-add))break;
   opening.push(cell);width+=add;n++;
   if(width>=periodX)break;
  }
  periodX=width;rows.push(opening);remaining=cells.slice(n);
 }
 for(const cell of remaining){
  const width=cell.id==='intro'?introWidth:cell.ratio*naturalH;
  if(pending.length>1&&sum+width+gap>periodX&&Math.abs(periodX-sum)<Math.abs(periodX-sum-width-gap)){
   rows.push(pending);pending=[];sum=0;
  }
  pending.push(cell);sum+=width+gap;
  if(sum>=periodX){rows.push(pending);pending=[];sum=0;}
 }
 if(pending.length){if(rows.length>(identity?1:0)&&sum<periodX*.56)rows.at(-1).push(...pending);else rows.push(pending);}
 const makeBands=source=>source.map((cells,row)=>{
  // Keep a work, not an information island, at the horizontal centre of
  // ordinary rows. Rotating a periodic row does not change its seams.
  if(row!==0||!identity){const first=cells.findIndex(c=>c.kind==='work');if(first>0)cells=cells.slice(first).concat(cells.slice(0,first));}
  const reserved=cells.some(c=>c.id==='intro')?introWidth:0;
  const ratioSum=cells.reduce((s,c)=>s+(c.id==='intro'?0:c.ratio),0);
  const height=ratioSum>0?Math.max(1,(periodX-reserved-cells.length*gap)/ratioSum):naturalH;
  return {cells,row,height};
 });
 // Test both sides of the vertical seam; the final band repeats above the
 // title. Suppress the *slot* rather than hiding text over an empty hole.
 // Repacking remaining artwork within each affected band preserves ratios.
 let bands=makeBands(rows);
 function protectOpening(){
  const period=bands.reduce((s,b)=>s+b.height+gap,0),start=-bands[0].height/2;
  let top=start,changed=false;
  const kept=[];
  for(const band of bands){
   const bottom=top+band.height;
   const distance=Math.min(...[-period,0,period].map(shift=>Math.max(0,top+shift,-bottom-shift)));
   const cells=band.cells.filter(cell=>cell.kind==='work'||cell.id==='intro'||distance>=g.h*editorialClearance(cell.id));
   if(cells.length!==band.cells.length)changed=true;
   if(cells.length)kept.push(cells);
   top=bottom+gap;
  }
  if(changed)bands=makeBands(kept);
  return changed;
 }
 while(protectOpening()){} // Each pass removes at least one optional island.
 let y=-bands[0].height/2,serial=0;const items=[],anchors=new Map();
 for(const band of bands){
  const widths=band.cells.map(c=>c.id==='intro'?introWidth:c.ratio*band.height);
  // Align the first cell of each row around the world centre; seams are periodic.
  let x=-widths[0]/2;
  band.x=x;band.y=y;band.items=[];
  for(let i=0;i<band.cells.length;i++){
   const cell=band.cells[i],box={x,y,width:widths[i],height:band.height};
   const item={serial:serial++,cell,box,row:band.row,col:i};
   band.items.push(item);items.push(item);
   if(cell.kind==='module'){
    const list=anchors.get(cell.id)||[];list.push({x:x+box.width/2,y:y+box.height/2});anchors.set(cell.id,list);
   }
   x+=widths[i]+gap;
  }
  band.end=y+band.height;y+=band.height+gap;
 }
 const periodY=y-bands[0].y;
 const intro=identity?items.find(item=>item.cell.id==='intro')||null:null;
 return {rows:bands,periodX,periodY,items,anchors,gap,g,intro};
}
function firstBand(rows,y){let lo=0,hi=rows.length;while(lo<hi){const m=(lo+hi)>>1;if(rows[m].end<=y)lo=m+1;else hi=m;}return lo;}
export const packedId=(serial,rx,ry)=>serial+':'+rx+':'+ry;
export function packedWindow(world,camera,margin,maxNodes,velocity={x:0,y:0}){
 if(!world.rows.length)return [];
 const {g,periodX:px,periodY:py,rows}=world,left=camera.x-g.w/2-margin,right=camera.x+g.w/2+margin,top=camera.y-g.h/2-margin,bottom=camera.y+g.h/2+margin;
 const out=[],baseY=rows[0].y;
 const firstY=Math.floor((top-baseY)/py),lastY=Math.floor((bottom-baseY)/py);
 for(let ry=firstY;ry<=lastY;ry++){
  const offsetY=ry*py;
  for(let j=firstBand(rows,top-offsetY);j<rows.length&&rows[j].y+offsetY<bottom;j++){
   const row=rows[j],firstX=Math.floor((left-row.x)/px),lastX=Math.floor((right-row.x)/px);
   for(let rx=firstX;rx<=lastX;rx++)for(const entry of row.items){
    const box={...entry.box,x:entry.box.x+rx*px,y:entry.box.y+offsetY};
    const screen=screenBox(box,camera,g);if(!intersects(screen,g.w,g.h,margin))continue;
    const visible=intersects(screen,g.w,g.h),dx=screen.x+screen.width/2-g.w/2,dy=screen.y+screen.height/2-g.h/2;
    const score=Math.hypot(dx,dy)-clamp((dx*velocity.x+dy*velocity.y)*.001,-200,200);
    out.push({...entry,box,rx,ry,id:packedId(entry.serial,rx,ry),col:Math.round((box.x+box.width/2)/g.cw),row:Math.round((box.y+box.height/2)/g.ch),visible,score});
   }
  }
 }

 return out.sort((a,b)=>Number(b.visible)-Number(a.visible)||a.score-b.score).slice(0,maxNodes);
}
export function packedAnchor(world,id,camera){
 const candidates=id==='intro'&&!world.anchors.has('intro')?[{x:0,y:0}]:world.anchors.get(id)||[];
 let best=null,d=Infinity;
 for(const a of candidates){const x=a.x+Math.round((camera.x-a.x)/world.periodX)*world.periodX,y=a.y+Math.round((camera.y-a.y)/world.periodY)*world.periodY,dist=Math.hypot(camera.x-x,camera.y-y);if(dist<d){d=dist;best={x,y};}}
 return best;
}
export function rebasePacked(world,camera,target){
 const x=Math.round(camera.x/world.periodX)*world.periodX,y=Math.round(camera.y/world.periodY)*world.periodY;
 return {camera:{x:camera.x-x,y:camera.y-y},target:{x:target.x-x,y:target.y-y},shift:{x,y}};
}
export function visibleArtArea(items,g,camera={x:0,y:0}){
 let area=0;for(const i of items){if(i.cell.kind!=='work')continue;const b=screenBox(i.box,camera,g),w=Math.max(0,Math.min(g.w,b.x+b.width)-Math.max(0,b.x)),h=Math.max(0,Math.min(g.h,b.y+b.height)-Math.max(0,b.y));area+=w*h;}
 return area/(g.w*g.h);
}

export function openingEdgeDistances(items,g,camera={x:0,y:0}){
 const boxes=items.filter(i=>i.cell.kind==='work'&&i.visible).map(i=>screenBox(i.box,camera,g));
 if(!boxes.length)return {left:Infinity,right:Infinity,top:Infinity,bottom:Infinity};
 return {left:Math.max(0,Math.min(...boxes.map(b=>b.x))),right:Math.max(0,g.w-Math.max(...boxes.map(b=>b.x+b.width))),top:Math.max(0,Math.min(...boxes.map(b=>b.y))),bottom:Math.max(0,g.h-Math.max(...boxes.map(b=>b.y+b.height)))};
}
