import {screenBox,intersects} from './world-layout.mjs';
// Screen-space prediction from actual frame displacement, before periodic rebase.
export const STREAMING=Object.freeze({horizon:260,maxLead:.45,enter:.35,retain:.65});
export function predictedCamera(camera,velocity,g,zoom=1){
 const cap=(v,n)=>Math.max(-n*STREAMING.maxLead/zoom,Math.min(n*STREAMING.maxLead/zoom,v*STREAMING.horizon));
 return {x:camera.x+cap(velocity.x,g.w),y:camera.y+cap(velocity.y,g.h)};
}
export function cameraVelocity(previous,current,dt){
 const elapsed=Math.max(8,Number.isFinite(dt)?dt:16.7);
 return {x:(current.x-previous.x)/elapsed,y:(current.y-previous.y)/elapsed};
}
// The wider exit band retains only already-decoded images; it never creates
// extra network work. Current visible, upcoming visible, then nearby.
export function selectStreamingItems({current,predicted,retained=[],camera,ahead,geometry,limit,retainMargin}){
 const candidates=new Map();
 function add(item,retainedOnly=false){
  const box=screenBox(item.box,camera,geometry),future=screenBox(item.box,ahead,geometry);
  const visible=intersects(box,geometry.w,geometry.h),upcoming=intersects(future,geometry.w,geometry.h);
  if(retainedOnly&&!intersects(box,geometry.w,geometry.h,retainMargin))return;
  const distance=b=>Math.hypot(b.x+b.width/2-geometry.w/2,b.y+b.height/2-geometry.h/2);
  const tier=visible?0:upcoming?1:retainedOnly?2:3;
  const score=Math.min(distance(box),distance(future));
  const old=candidates.get(item.id);
  if(!old||tier<old.tier)candidates.set(item.id,{...item,visible,tier,score});
 }
 current.forEach(i=>add(i));predicted.forEach(i=>add(i));retained.forEach(i=>add(i,true));
 const ordered=[...candidates.values()].sort((a,b)=>a.tier-b.tier||a.score-b.score);
 // Never discard a visible work to fit a speculative prefetch or cache tile.
 return ordered.slice(0,Math.max(limit,ordered.filter(x=>x.visible).length));
}
export const requestPriority=item=>item.visible?-1000+Math.min(999,item.score*.01):item.tier===1?Math.min(499,item.score*.01):500+item.score;
