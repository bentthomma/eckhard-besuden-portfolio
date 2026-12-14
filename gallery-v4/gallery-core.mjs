/* Pure geometry and routing: testable without a browser. */
// One calm, reversible motion language; durations scale with the task, never frame rate.
import {MOTION_EASE} from './components/motion-curve.mjs';
export const MOTION=Object.freeze({enter:1000,exit:800,cross:680,workSwitch:1100,panel:680,panelExit:520,zoom:700,selector:560,press:220,load:880,settle:560,journeyCover:1100,journeyReveal:2800,journeyHold:180,ease:MOTION_EASE});
export function motionProperties(){const values=Object.entries(MOTION).map(([k,v])=>['--motion-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),typeof v==='number'?v+'ms':v]);return Object.fromEntries(values);}
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function columnCount(width){return width<=650?2:width<=900?3:width<=1250?4:5;}
export function masonry(width,columns,gap,ratios,previous=null){
 if(!(width>0)||columns<1||width<=gap*(columns-1))return {items:[],heights:[],height:0};
 const col=(width-gap*(columns-1))/columns;
 const heights=previous?previous.slice():Array(columns).fill(0);
 const items=ratios.map(r=>{
  let c=0;for(let i=1;i<columns;i++)if(heights[i]<heights[c])c=i;
  const h=col/(Number.isFinite(r)&&r>0?r:1);
  const item={x:c*(col+gap),y:heights[c],width:col,height:h,column:c};
  heights[c]+=h+gap;return item;
 });
 return {items,heights,height:Math.max(0,...heights)-gap>0?Math.max(...heights)-gap:0};
}
export function contain(width,height,ratio){
 if(!(width>0&&height>0&&ratio>0))return {width:0,height:0};
 const w=Math.min(width,height*ratio);return {width:w,height:w/ratio};
}
export function clampView(view,frame,image){
 const s=clamp(view.s,1,4);
 const bx=Math.max(0,(image.width*s-frame.width)/2),by=Math.max(0,(image.height*s-frame.height)/2);
 return {s,x:clamp(view.x,-bx,bx)||0,y:clamp(view.y,-by,by)||0};
}
export function zoomAt(view,next,anchor,frame,image,delta={x:0,y:0}){
 const s=clamp(next,1,4),k=s/view.s;
 return clampView({s,x:anchor.x-(anchor.x-view.x)*k+delta.x,y:anchor.y-(anchor.y-view.y)*k+delta.y},frame,image);
}
export function routeHash(hash){
 if(hash.startsWith('#werk=')){try{return {page:'works',key:decodeURIComponent(hash.slice(6))}}catch{return {page:'works',key:null}}}
 const h=hash.slice(1);return {page:['works','exhibitions','about','partner','contact','simulation'].includes(h)?h:'works',key:null};
}
export const workKey=w=>typeof w._studioId==='string'&&w._studioId.startsWith('local-')?w._studioId:w.category+'/'+w.file;
export function workHash(w){return '#werk='+encodeURIComponent(workKey(w));}
export function visibleRect(r,w,h){return Boolean(r&&r.width>0&&r.height>0&&r.left<w&&r.top<h&&r.left+r.width>0&&r.top+r.height>0);}

/* Repeating catalogue coordinates and time-based easing for a virtual surface. */
export const mod=(n,d)=>((n%d)+d)%d;
export function spatialIndex(col,row,cols,rows,count){
 const i=mod(row,rows)*cols+mod(col,cols);
 return i<count?i:-1;
}
export function spatialRange(x,y,width,height,cw,ch,buffer=1){
 return {left:Math.floor(-x/cw)-buffer,right:Math.ceil((width-x)/cw)+buffer-1,top:Math.floor(-y/ch)-buffer,bottom:Math.ceil((height-y)/ch)+buffer-1};
}
export function spatialBox(work,col,row,cellW,cellH,gap){
 const r=Number(work.width)/Number(work.height)||1;
 const box=contain(cellW-gap,cellH-gap,r);
 return {x:col*cellW+(cellW-box.width)/2,y:row*cellH+(cellH-box.height)/2,width:box.width,height:box.height};
}
export function easeToward(current,target,dt,tau=90){return target+(current-target)*Math.exp(-Math.max(0,dt)/tau);}
export function wrapPosition(current,target,period){
 if(!(period>0))return {current,target,shift:0};
 const shift=Math.round(current/period)*period;
 return {current:current-shift,target:target-shift,shift};
}
