/* Pure geometry and routing: testable without a browser. */
export const MOTION=Object.freeze({enter:340,exit:240,cross:200,ease:'cubic-bezier(.22,.78,.25,1)'});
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
 return {s,x:clamp(view.x,-bx,bx),y:clamp(view.y,-by,by)};
}
export function zoomAt(view,next,anchor,frame,image,delta={x:0,y:0}){
 const s=clamp(next,1,4),k=s/view.s;
 return clampView({s,x:anchor.x-(anchor.x-view.x)*k+delta.x,y:anchor.y-(anchor.y-view.y)*k+delta.y},frame,image);
}
export function routeHash(hash){
 if(hash.startsWith('#werk=')){try{return {page:'works',key:decodeURIComponent(hash.slice(6))}}catch{return {page:'works',key:null}}}
 const h=hash.slice(1);return {page:['works','exhibitions','about','contact'].includes(h)?h:'works',key:null};
}
export const workKey=w=>w.category+'/'+w.file;
export function workHash(w){return '#werk='+encodeURIComponent(workKey(w));}
export function visibleRect(r,w,h){return Boolean(r&&r.width>0&&r.height>0&&r.left<w&&r.top<h&&r.left+r.width>0&&r.top+r.height>0);}
