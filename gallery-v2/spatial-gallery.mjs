import {clamp,spatialIndex,spatialRange,spatialBox,easeToward,wrapPosition,workKey} from './gallery-core.mjs';
import {watchArt,unwatchArt} from '/studio/motion.mjs';
/* Native DOM virtualisation, independently implemented. The public CodePen is
   a behavioral reference, not a dependency. No active frame loop at rest. */
export function createSpatial({stage,plane,empty,onOpen,getTitle,reduced}){
 let works=[],nodes=new Map(),x=0,y=0,tx=0,ty=0,cellW=320,cellH=320,cols=1,rows=1,repeat=false,active=false,paused=false,frame=0,lastFrame=0,rangeKey='',drag=null,vx=0,vy=0;
 const remove=n=>{unwatchArt(n.querySelector('img'));n.remove()};
 const cleanup=()=>{nodes.forEach(remove);nodes.clear();rangeKey='';};
 const geom=()=>{const w=stage.clientWidth;cellW=w<550?Math.max(158,w*.51):Math.max(235,Math.min(410,w*.29));cellH=cellW*.92;cols=Math.min(Math.max(1,Math.ceil(Math.sqrt(works.length||1))),12);rows=Math.max(1,Math.ceil(works.length/cols));repeat=works.length>=Math.ceil(w/cellW+1)*Math.ceil(stage.clientHeight/cellH+1)&&cols*cellW>w&&rows*cellH>stage.clientHeight;};
 function bound(value,content,viewport){return content<=viewport?(viewport-content)/2:clamp(value,viewport-content,0);}
 function constrain(){if(repeat)return;tx=bound(tx,cols*cellW,stage.clientWidth);ty=bound(ty,rows*cellH,stage.clientHeight);x=bound(x,cols*cellW,stage.clientWidth);y=bound(y,rows*cellH,stage.clientHeight);}
 function apply(){plane.style.transform='translate3d('+x+'px,'+y+'px,0)';}
 function make(work,index,col,row){
  const b=document.createElement('button');b.type='button';b.className='art';b.dataset.index=String(index);b.dataset.key=workKey(work);b.setAttribute('aria-label',getTitle(work));
  const g=spatialBox(work,col,row,cellW,cellH,Math.max(15,cellW*.075));
  const visible=g.x+x+g.width>0&&g.y+y+g.height>0&&g.x+x<stage.clientWidth&&g.y+y<stage.clientHeight;
  const nearby=g.x+x+g.width>-cellW*.6&&g.y+y+g.height>-cellH*.6&&g.x+x<stage.clientWidth+cellW*.6&&g.y+y<stage.clientHeight+cellH*.6;
  const im=document.createElement('img');im.alt=getTitle(work);im.width=work.width;im.height=work.height;im.decoding='async';im.draggable=false;im.loading=nearby?'eager':'lazy';im.fetchPriority=visible?'high':'low';im.src='/'+work.path.split('/').map(encodeURIComponent).join('/');
  const label=document.createElement('span');label.className='art-label';label.textContent=getTitle(work);b.append(im,label);
  im.addEventListener('error',()=>{b.classList.add('failed');b.disabled=true;},{once:true});
  b._galleryBox=g;Object.assign(b.style,{left:g.x+'px',top:g.y+'px',width:g.width+'px',height:g.height+'px'});
  watchArt(im,b.dataset.key+'|'+im.src);
  return b;
 }
 function syncTabStops(){const w=stage.clientWidth,h=stage.clientHeight;for(const n of nodes.values()){const g=n._galleryBox;if(!g)continue;const cx=g.x+x+g.width/2,cy=g.y+y+g.height/2;const tab=cx>=0&&cx<=w&&cy>=0&&cy<=h&&!n.disabled?0:-1;if(n.tabIndex!==tab)n.tabIndex=tab;}}
 function render(force=false){
  if(!active||!works.length||!stage.clientWidth)return;
  const r=spatialRange(x,y,stage.clientWidth,stage.clientHeight,cellW,cellH,1),key=[r.left,r.right,r.top,r.bottom].join(':');if(!force&&rangeKey===key){syncTabStops();return;}rangeKey=key;
  const keep=new Set();
  for(let row=r.top;row<=r.bottom;row++)for(let col=r.left;col<=r.right;col++){
   if(!repeat&&(col<0||row<0||col>=cols||row>=rows))continue;
   const index=spatialIndex(col,row,cols,rows,works.length);if(index<0)continue;const id=col+','+row;keep.add(id);
   if(!nodes.has(id)){const node=make(works[index],index,col,row);nodes.set(id,node);plane.append(node);}
  }
  for(const [id,node] of nodes)if(!keep.has(id)){if(node===document.activeElement)stage.focus({preventScroll:true});remove(node);nodes.delete(id);}syncTabStops();
 }
 function rebase(){
  if(!repeat)return;
  const a=wrapPosition(x,tx,cols*cellW),b=wrapPosition(y,ty,rows*cellH);
  // Periodic origin keeps transform coordinates bounded. Existing tiles are
  // recreated only at a wrap; all visible artwork indices remain identical.
  if(a.shift||b.shift){x=a.current;tx=a.target;y=b.current;ty=b.target;cleanup();}
 }
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0;tx=x;ty=y;plane.style.willChange='';}
 function tick(now){
  frame=0;if(!active||paused||!works.length){stop();return;}
  const dt=lastFrame?Math.min(50,now-lastFrame):16.7;lastFrame=now;
  if(reduced.matches){x=tx;y=ty;}else{x=easeToward(x,tx,dt,drag?32:105);y=easeToward(y,ty,dt,drag?32:105);}
  if(Math.abs(x-tx)<.35)x=tx;if(Math.abs(y-ty)<.35)y=ty;
  rebase();apply();render();
  if(x!==tx||y!==ty)schedule();else{lastFrame=0;plane.style.willChange='';}
 }
 function schedule(){if(!active||paused||frame||!works.length)return;plane.style.willChange='transform';frame=requestAnimationFrame(tick);}
 function move(dx,dy){if(!active||paused||!works.length)return;tx+=dx;ty+=dy;constrain();if(reduced.matches){x=tx;y=ty;rebase();apply();render();}else schedule();}
 function resize(){
  if(!active||!stage.clientWidth)return;stop();const oldW=cellW,oldH=cellH,oldCols=cols,oldRows=rows;geom();if(oldW===cellW&&oldH===cellH&&oldCols===cols&&oldRows===rows){constrain();apply();render(true);return}x=x/oldW*cellW;y=y/oldH*cellH;tx=x;ty=y;constrain();rebase();cleanup();apply();render(true);
 }
 function reset(){stop();x=tx=0;y=ty=0;constrain();apply();render(true);}
 function setWorks(list){if(list.length===works.length&&list.every((w,i)=>workKey(w)===workKey(works[i])&&w.path===works[i].path)){works=list;return}stop();works=list;cleanup();empty.hidden=!!list.length;if(active){geom();reset();}}
 function setActive(value){if(active===value)return;active=value;if(!active){cancelDrag();stop();return;}resize();}
 function freeze(){paused=true;cancelDrag();stop();}
 function resume(){paused=false;if(active)render(true);}
 function cancelDrag(){if(drag){const id=drag.id;drag=null;try{stage.releasePointerCapture(id);}catch{}}stage.classList.remove('is-dragging');}
 function setLanguage(){nodes.forEach(n=>{const w=works[Number(n.dataset.index)];if(w){const title=getTitle(w);n.setAttribute('aria-label',title);n.querySelector('img').alt=title;n.querySelector('.art-label').textContent=title;}});}
 function findTile(key){let best=null,score=Infinity;const sr=stage.getBoundingClientRect();for(const n of nodes.values()){if(n.dataset.key!==key||n.disabled)continue;const r=n.getBoundingClientRect();if(r.right<=sr.left||r.left>=sr.right||r.bottom<=sr.top||r.top>=sr.bottom)continue;const d=Math.hypot(r.left+r.width/2-sr.left-sr.width/2,r.top+r.height/2-sr.top-sr.height/2);if(d<score){score=d;best=n;}}return best;}
 stage.addEventListener('pointerdown',e=>{if(!active||paused||!works.length||drag||!e.isPrimary||e.button!==0)return;stop();drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,lx:e.clientX,ly:e.clientY,time:performance.now(),moved:false,tile:e.target.closest('.art')};vx=vy=0;});
 stage.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id||paused)return;const dx=e.clientX-drag.lx,dy=e.clientY-drag.ly,now=performance.now(),dt=Math.max(8,now-drag.time);drag.lx=e.clientX;drag.ly=e.clientY;drag.time=now;if(!drag.moved){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<6)return;drag.moved=true;stage.classList.add('is-dragging');try{stage.setPointerCapture(e.pointerId);}catch{}move(e.clientX-drag.sx,e.clientY-drag.sy);}else move(dx,dy);vx=vx*.25+dx/dt*.75;vy=vy*.25+dy/dt*.75;});
 function end(e,cancel=false){
  if(!drag||e.pointerId!==drag.id)return;const d=drag,stale=performance.now()-d.time>100;drag=null;stage.classList.remove('is-dragging');
  if(d.moved){if(!cancel&&!stale&&!reduced.matches)move(clamp(vx*155,-480,480),clamp(vy*155,-480,480));try{stage.releasePointerCapture(e.pointerId);}catch{}return;}
  if(!cancel&&d.tile?.isConnected&&!d.tile.disabled){const endTile=document.elementFromPoint(e.clientX,e.clientY)?.closest('.art');if(endTile===d.tile){freeze();onOpen(Number(d.tile.dataset.index),d.tile);}}
 }
 stage.addEventListener('pointerup',e=>end(e));stage.addEventListener('pointercancel',e=>end(e,true));stage.addEventListener('lostpointercapture',e=>{if(e.target===stage)end(e,true);});stage.addEventListener('pointerleave',e=>{if(drag&&!drag.moved&&e.pointerType==='mouse')end(e,true);});
 stage.addEventListener('click',e=>{const b=e.target.closest('.art');if(b&&e.detail===0&&!paused&&!b.disabled){freeze();onOpen(Number(b.dataset.index),b);}});
 stage.addEventListener('wheel',e=>{if(!active||paused||!works.length||e.ctrlKey||e.metaKey)return;e.preventDefault();const unit=e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1;const horizontal=e.shiftKey&&!e.deltaX;move(-(horizontal?e.deltaY:e.deltaX)*unit,-(horizontal?0:e.deltaY)*unit);},{passive:false});
 stage.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||paused)return;e.preventDefault();stage.focus({preventScroll:true});move(e.key==='ArrowLeft'?cellW*.55:e.key==='ArrowRight'?-cellW*.55:0,e.key==='ArrowUp'?cellH*.55:e.key==='ArrowDown'?-cellH*.55:0);});
 if('ResizeObserver' in window){let oldW=0,oldH=0;new ResizeObserver(()=>{if(!active||paused)return;const w=stage.clientWidth,h=stage.clientHeight;if(w===oldW&&h===oldH)return;oldW=w;oldH=h;resize();}).observe(stage);}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelDrag();stop();}});
 reduced.addEventListener?.('change',()=>{if(reduced.matches){x=tx;y=ty;stop();apply();render();}});
 return {setWorks,setActive,freeze,resume,reset,setLanguage,findTile,stage};
}
