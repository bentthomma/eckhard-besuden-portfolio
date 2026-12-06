import {clamp,contain,mod} from '../gallery-core.mjs';
export const MODULES=['about','exhibitions','partner','contact'];
export const LIMITS=Object.freeze({preload:5,lowPreload:3,maxNodes:48,lowMaxNodes:30,margin:280,lowMargin:140});
export function geometry(w,h){const width=Math.max(1,w),height=Math.max(1,h);return {w:width,h:height,cw:width*(width<600?.66:width>1900?.50:.57),ch:height*(height<500?.60:.54),gap:clamp(Math.min(width,height)*.017,4,13),identityGap:clamp(Math.min(width,height)*.028,7,22)};}
const at=(col,row,cols,rows)=>mod(row,rows)*cols+mod(col,cols);
export function catalogue(works,withModules=true){
 if(!withModules){const cols=Math.min(5,Math.max(1,Math.ceil(Math.sqrt(works.length||1))));return {cols,rows:Math.max(1,Math.ceil(works.length/cols)),cells:works.map((w,i)=>({kind:'work',work:w,index:i})),repeat:false,anchors:{}};}
 const cols=12,rows=Math.max(8,Math.ceil((works.length+Math.ceil(works.length/9)+10)/cols)),cells=Array(cols*rows).fill(null);
 const anchors={intro:[0,0],about:[2,0],exhibitions:[0,2],partner:[-2,0],contact:[0,-2]};
 for(const [id,[c,r]] of Object.entries(anchors))cells[at(c,r,cols,rows)]={kind:'module',id};
 const ring=[];for(let r=-1;r<=1;r++)for(let c=-1;c<=1;c++)if(c||r)ring.push(at(c,r,cols,rows));
 // Assign first eight works to the initial ring, including negative coordinates.
 let index=0;for(const slot of ring)if(index<works.length){cells[slot]={kind:'work',work:works[index],index};index++;}
 let n=0;const target=Math.max(0,Math.min(Math.floor(works.length/10),cells.length-5-works.length));
 for(let i=0;i<cells.length&&n<target;i++){if(i%11!==7||cells[i]||ring.includes(i))continue;cells[i]={kind:'module',id:MODULES[n++%4]};}
 for(let i=0;i<cells.length;i++)if(!cells[i]&&index<works.length){cells[i]={kind:'work',work:works[index],index};index++;}
 if(index!==works.length)throw Error('World capacity insufficient');
 return {cols,rows,cells,repeat:true,anchors};
}
export function cellAt(cat,col,row){if(!cat.repeat&&(col<0||row<0||col>=cat.cols||row>=cat.rows))return null;return cat.cells[at(col,row,cat.cols,cat.rows)]||null;}
export function tileBox(cell,col,row,g,cat){
 const cx=col*g.cw,cy=row*g.ch,maxW=Math.max(1,g.cw-g.gap*2),maxH=Math.max(1,g.ch-g.gap*2);
 if(cell.kind==='module'){const inset=g.identityGap??g.gap,w=Math.max(1,g.cw-inset*2),h=Math.max(1,g.ch-inset*2);return {x:cx-w/2,y:cy-h/2,width:w,height:h};}
 const fit=contain(maxW,maxH,cell.work.width/cell.work.height||1);let x=cx-fit.width/2,y=cy-fit.height/2;
 if(cat.repeat){const c=mod(col,cat.cols),r=mod(row,cat.rows),dx=c===1?1:c===cat.cols-1?-1:0,dy=r===1?1:r===cat.rows-1?-1:0;if(dx&&(!r||dy))x=cx-dx*(maxW-fit.width)/2-fit.width/2;if(dy&&(!c||dx))y=cy-dy*(maxH-fit.height)/2-fit.height/2;}
 return {x,y,width:fit.width,height:fit.height};
}
export function screenBox(b,camera,g){return {x:b.x-camera.x+g.w/2,y:b.y-camera.y+g.h/2,width:b.width,height:b.height};}
export function intersects(b,w,h,m=0){return b.x+b.width>-m&&b.y+b.height>-m&&b.x<w+m&&b.y<h+m;}
export function windowCells(cat,camera,g,margin,maxNodes=48,velocity={x:0,y:0}){
 const left=Math.floor((camera.x-g.w/2-margin)/g.cw-.5),right=Math.ceil((camera.x+g.w/2+margin)/g.cw+.5),top=Math.floor((camera.y-g.h/2-margin)/g.ch-.5),bottom=Math.ceil((camera.y+g.h/2+margin)/g.ch+.5),items=[];
 for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){const cell=cellAt(cat,col,row);if(!cell)continue;const box=tileBox(cell,col,row,g,cat),s=screenBox(box,camera,g);if(!intersects(s,g.w,g.h,margin))continue;const visible=intersects(s,g.w,g.h),dx=s.x+s.width/2-g.w/2,dy=s.y+s.height/2-g.h/2,score=Math.hypot(dx,dy)-clamp((dx*velocity.x+dy*velocity.y)*.001,-200,200);items.push({id:col+','+row,col,row,cell,box,visible,score});}
 return items.sort((a,b)=>Number(b.visible)-Number(a.visible)||a.score-b.score).slice(0,maxNodes);
}
export function nearestAnchor(cat,id,camera,g){const a=cat.anchors[id];if(!a)return null;const px=cat.cols*g.cw,py=cat.rows*g.ch,ax=a[0]*g.cw,ay=a[1]*g.ch;return {x:ax+Math.round((camera.x-ax)/px)*px,y:ay+Math.round((camera.y-ay)/py)*py};}
export function boundedCamera(cat,g,p){if(cat.repeat)return p;return {x:clamp(p.x,0,(cat.cols-1)*g.cw),y:clamp(p.y,0,(cat.rows-1)*g.ch)};}
export function rebase(cat,g,camera,target){if(!cat.repeat)return {camera,target,shift:{x:0,y:0}};const px=cat.cols*g.cw,py=cat.rows*g.ch,shift={x:Math.round(camera.x/px)*px,y:Math.round(camera.y/py)*py};return {camera:{x:camera.x-shift.x,y:camera.y-shift.y},target:{x:target.x-shift.x,y:target.y-shift.y},shift};}
