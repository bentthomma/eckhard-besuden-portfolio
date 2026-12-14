const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const STROKES=[
 {start:.06,end:.29,y:.23,amp:.075,curve:-.025,width:.26,phase:.2,reverse:.28},
 {start:.27,end:.53,y:.39,amp:-.065,curve:.025,width:.30,phase:1.35,reverse:.35},
 {start:.49,end:.77,y:.56,amp:.072,curve:-.022,width:.25,phase:2.45,reverse:.31},
 {start:.73,end:.98,y:.72,amp:-.055,curve:.028,width:.28,phase:3.4,reverse:.34}
];
function cubic(a,b,c,d,t){const u=1-t;return {x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y:u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y};}
function strokePoints(rect,stroke,reverse=false,fraction=1){
 const y=rect.y+rect.h*stroke.y,x0=rect.x-rect.w*.14,x1=rect.x+rect.w*1.12;
 const from=reverse?x1-rect.w*.10:x0,to=reverse?x1-rect.w*.42:x1;
 const sy=y+(reverse?rect.h*stroke.amp*.13:0),ey=reverse?y+rect.h*stroke.amp*.10:y+rect.h*stroke.amp*.08;
 const a={x:from,y:sy},d={x:to,y:ey};
 const b={x:from+rect.w*.31,y:sy+rect.h*stroke.amp+rect.h*stroke.curve};
 const c={x:to-rect.w*.30,y:ey-rect.h*stroke.amp*.42+rect.h*stroke.curve};
 const count=Math.max(2,Math.ceil(48*fraction)),points=[];
 for(let i=0;i<=count;i++){const t=fraction*i/count;points.push(cubic(a,b,c,d,t));}
 return points;
}
function ribbon(ctx,points,width,phase,{returning=false}={}){
 if(points.length<2)return;
 const n=points.length,left=[],right=[];
 points.forEach((p,i)=>{
  const before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)];
  const dx=after.x-before.x,dy=after.y-before.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,t=i/(points.length-1);
  const edge=Math.pow(Math.sin(Math.PI*clamp(t)),.47);
  const variation=1+.065*Math.sin(t*18+phase)+.035*Math.sin(t*41+phase*1.7);
  const pressure=(.18+.82*smooth(0,.23,t))*(returning?.72:1)*edge*variation;
  const half=width*.5*pressure;
  left.push({x:p.x+nx*half,y:p.y+ny*half});right.push({x:p.x-nx*half,y:p.y-ny*half});
 });
 ctx.beginPath();ctx.moveTo(left[0].x,left[0].y);
 for(let i=1;i<left.length;i++)ctx.lineTo(left[i].x,left[i].y);
 for(let i=right.length-1;i>=0;i--)ctx.lineTo(right[i].x,right[i].y);
 ctx.closePath();
 ctx.save();ctx.shadowColor='rgba(37,31,25,.17)';ctx.shadowBlur=Math.max(2,width*.09);ctx.shadowOffsetY=Math.max(1,width*.035);
 const p0=points[0],p1=points.at(-1),gradient=ctx.createLinearGradient(p0.x,p0.y,p1.x,p1.y);
 gradient.addColorStop(0,'rgba(249,248,242,.95)');gradient.addColorStop(.48,'rgba(255,255,251,.99)');gradient.addColorStop(1,'rgba(235,232,223,.96)');
 ctx.fillStyle=gradient;ctx.fill();ctx.restore();
 // Fine parallel grooves are deterministic synthetic bristle texture, not a photograph.
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 for(let k=-8;k<=8;k++){
  const offset=k*width*.038,alpha=.08+.035*Math.sin(k*1.7+phase);
  ctx.beginPath();let started=false;
  for(let i=0;i<points.length;i++){
   const p=points[i],before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)],dx=after.x-before.x,dy=after.y-before.y,len=Math.hypot(dx,dy)||1;
   const t=i/(points.length-1),edge=Math.pow(Math.sin(Math.PI*clamp(t)),.45);
   const x=p.x-dy/len*offset*edge,y=p.y+dx/len*offset*edge;
   if(!started){ctx.moveTo(x,y);started=true}else ctx.lineTo(x,y);
  }
  ctx.strokeStyle='rgba(142,137,124,'+alpha+')';ctx.lineWidth:.55;ctx.stroke();
 }
 // Short dry-bristle edges vary in opacity and length.
 for(let i=2;i<points.length-2;i+=3){
  const p=points[i],before=points[i-1],after=points[i+1],dx=after.x-before.x,dy=after.y-before.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  for(const sign of [-1,1]){
   const jitter=Math.sin(i*2.13+phase)*width*.025;
   const start=width*(.39+jitter)*sign,end=width*(.56+jitter)*sign;
   ctx.beginPath();ctx.moveTo(p.x+nx*start,p.y+ny*start);ctx.lineTo(p.x+nx*end,p.y+ny*end);
   ctx.strokeStyle='rgba(247,245,237,'+(.16+.12*Math.sin(i+phase))+')';ctx.lineWidth:.65;ctx.stroke();
  }
 }
 ctx.restore();
}
export function mountBrush({host,wordmarkRect=null,viewport=null,reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')}={}){
 if(!(host instanceof HTMLElement))throw new TypeError('Brush host must be an HTMLElement');
 const canvas=document.createElement('canvas');canvas.className='brush-v1-canvas';canvas.setAttribute('aria-hidden','true');canvas.style.pointerEvents='none';host.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw new Error('2D canvas is not available');
 let width=0,height=0,dpr=1,rect=null,progress=0,prepared=false,disposed=false;
 function resolveRect(){
  const hostRect=host.getBoundingClientRect(),input=typeof wordmarkRect==='function'?wordmarkRect():wordmarkRect;
  if(input){
   const left=Number(input.left??input.x),top=Number(input.top??input.y),w=Number(input.width??input.w),h=Number(input.height??input.h);
   if([left,top,w,h].every(Number.isFinite)&&w>0&&h>0)return {x:left-hostRect.left,y:top-hostRect.top,w,h};
  }
  const w=Math.min(hostRect.width*.74,680),h=Math.min(hostRect.height*.42,180);
  return {x:(hostRect.width-w)/2,y:(hostRect.height-h)/2,w,h};
 }
 function resize(nextViewport=viewport,nextRect=wordmarkRect){
  if(disposed)return;
  viewport=nextViewport;wordmarkRect=nextRect;width=Math.max(1,Math.round(host.clientWidth));height=Math.max(1,Math.round(host.clientHeight));dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+'px';canvas.style.height=height+'px';
  rect=resolveRect();render(progress);
 }
 function drawStroke(stroke,fraction,index){
  const mainFraction=clamp(fraction/.70),returnFraction=clamp((fraction-.70)/.30);
  if(mainFraction>0){
   const points=strokePoints(rect,stroke,false,mainFraction),w=rect.w*stroke.width*(.72+.28*smooth(0,.3,mainFraction));
   ribbon(ctx,points,w,stroke.phase+index);
  }
  if(returnFraction>0){
   const points=strokePoints(rect,stroke,true,returnFraction),w=rect.w*stroke.width*.38;
   ribbon(ctx,points,w,stroke.phase+index+.8,{returning:true});
  }
 }
 function render(value=progress){
  if(disposed||!ctx||!rect)return;
  progress=clamp(value);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  if(progress<=0)return;
  STROKES.forEach((stroke,index)=>{
   const local=clamp((progress-stroke.start)/(stroke.end-stroke.start));if(local>0)drawStroke(stroke,local,index);
  });
 }
 function prepare(){if(disposed)return;prepared=true;canvas.hidden=false;resize(viewport,wordmarkRect);render(reducedMotion?.matches?1:progress)}
 function seek(value){if(disposed)return;prepared=true;if(canvas.hidden)canvas.hidden=false;render(reducedMotion?.matches?clamp(value):value)}
 function finish(){seek(1)}
 function handleReducedChange(event){if(event.matches)finish()}
 reducedMotion?.addEventListener?.('change',handleReducedChange);
 function dispose(){if(disposed)return;reducedMotion?.removeEventListener?.('change',handleReducedChange);disposed=true;canvas.width=canvas.height=0;canvas.remove();rect=null;prepared=false}
 resize(viewport,wordmarkRect);canvas.hidden=true;
 return {prepare,seek,finish,resize,dispose,getState:()=>({progress,prepared,disposed,width,height,dpr}),canvas};
}
