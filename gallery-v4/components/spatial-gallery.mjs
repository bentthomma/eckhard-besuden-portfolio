import {clamp,easeToward,workKey} from '../gallery-core.mjs';
import {geometry,catalogue,windowCells,nearestAnchor,boundedCamera,rebase,LIMITS,screenBox,intersects} from './world-layout.mjs';
import {moduleNode} from './world-modules.mjs';
import {packWorld,packedWindow,packedAnchor,rebasePacked,packedId} from './packed-world.mjs';
import {imageQueue,gallerySource} from './image-loader.mjs';
import {syncPreviewElement,preparePreviewIdentity,alignWordmark,alignArtworkFront,previewEnabled} from './intro-motion.mjs';
export function createSpatial({stage,plane,empty,onOpen,getTitle,getLanguage,reduced}){
 const low=Boolean((navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||new URLSearchParams(location.search).get('effects')==='lite');
 const queue=imageQueue(low?LIMITS.lowPreload:LIMITS.preload),nodes=new Map();
 const artFront=document.createElement('div'),artOrigin=document.createElement('div');artFront.className='art-front';artOrigin.className='art-origin';artFront.append(artOrigin);plane.append(artFront);
 let lastRenderCamera={x:Infinity,y:Infinity};
 let requestSerial=0,packed=null,showModules=true;
 const identity=new URLSearchParams(location.search).get('identity')!=='off';
 let works=[],cat=catalogue([],true),g=geometry(1,1),camera={x:0,y:0},target={x:0,y:0},active=false,paused=false,frame=0,last=0,drag=null,first=true,lastW=0,lastH=0,introDone=false;
 stage.classList.toggle('lite-effects',low||reduced.matches);
 function clear(){for(const n of nodes.values()){queue.remove(n.request);n.el.remove();}nodes.clear();}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;target={...camera};stage.classList.remove('moving');plane.style.willChange='';}
 function finishIntro(){if(introDone)return;introDone=true;stage.classList.add('intro-finished');document.documentElement.classList.add('intro-finished');requestAnimationFrame(()=>{if(active&&!paused)render();});}
 function apply(){plane.style.transform='translate3d('+(g.w/2-camera.x)+'px,'+(g.h/2-camera.y)+'px,0)';}
 function make(item){
  const {cell,box,id}=item;let el,im=null;
  if(cell.kind==='module'){const initial=cell.id==='intro'&&document.getElementById('initial-identity');if(initial){el=initial;el.removeAttribute('id');}else el=moduleNode(cell.id,getLanguage());}
  else{el=document.createElement('button');el.type='button';el.className='art world-art';el.dataset.index=String(cell.index);el.dataset.key=workKey(cell.work);el.setAttribute('aria-label',getTitle(cell.work));im=document.createElement('img');im.alt=getTitle(cell.work);im.width=cell.work.width;im.height=cell.work.height;im.decoding='async';im.draggable=false;im.loading='eager';im.addEventListener('load',()=>{syncPreviewElement(el,item.col,item.row);el.classList.add('loaded');},{once:true});im.addEventListener('error',()=>{el.classList.add('failed');el.disabled=true;},{once:true});el.append(im);}
  Object.assign(el.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px'});el.style.setProperty('--entry-delay',Math.min(180,Math.round(Math.hypot(item.col,item.row)*36))+'ms');if(cell.kind==='module'&&cell.id==='intro')preparePreviewIdentity(el);syncPreviewElement(el,item.col,item.row);(cell.kind==='work'?artOrigin:plane).append(el);if(cell.kind==='module'&&cell.id==='intro')alignWordmark(el);return {el,im,cell,box,id,src:im?gallerySource(cell.work,box.width):null,request:'tile-'+(++requestSerial),col:item.col,row:item.row,serial:item.serial,rx:item.rx,ry:item.ry};
 }
 function render(){
  if(!active||!g.w||!g.h||document.hidden)return;
  const margin=low?LIMITS.lowMargin:LIMITS.margin,limit=low?LIMITS.lowMaxNodes:LIMITS.maxNodes,velocity={x:target.x-camera.x,y:target.y-camera.y};
  lastRenderCamera={...camera};
  let items=packed?packedWindow(packed,camera,margin,limit,velocity):windowCells(cat,camera,g,margin,limit,velocity);
  if(!introDone&&previewEnabled())items=items.filter(i=>i.visible);
  const keep=new Set(items.map(x=>x.id));for(const [id,n] of nodes)if(!keep.has(id)){if(n.el.contains(document.activeElement))stage.focus({preventScroll:true});queue.remove(n.request);n.el.remove();nodes.delete(id);}
  for(const item of items){let n=nodes.get(item.id);if(!n){n=make(item);nodes.set(item.id,n);}if(n.im){const tab=item.visible&&!n.el.disabled?0:-1;if(n.el.tabIndex!==tab)n.el.tabIndex=tab;queue.add(n.request,n.im,n.src,item.visible?-1000+item.score*.01:item.score);}else n.el.querySelectorAll('a').forEach(a=>{a.tabIndex=item.visible?0:-1;});}
  queue.pump();
 }
 function syncWorld(){const r=packed?rebasePacked(packed,camera,target):rebase(cat,g,camera,target);if(r.shift.x||r.shift.y){camera=r.camera;target=r.target;const dc=Math.round(r.shift.x/(packed?packed.periodX:g.cw)),dr=Math.round(r.shift.y/(packed?packed.periodY:g.ch)),old=[...nodes.values()];nodes.clear();for(const n of old){if(packed){n.rx-=dc;n.ry-=dr;n.id=packedId(n.serial,n.rx,n.ry);}else{n.col-=dc;n.row-=dr;n.id=n.col+','+n.row;}n.box={...n.box,x:n.box.x-r.shift.x,y:n.box.y-r.shift.y};n.el.style.left=n.box.x+'px';n.el.style.top=n.box.y+'px';nodes.set(n.id,n);}}apply();if(r.shift.x||r.shift.y||camera.x===target.x&&camera.y===target.y||Math.hypot(camera.x-lastRenderCamera.x,camera.y-lastRenderCamera.y)>=24)render();}
 function tick(now){frame=0;if(!active||paused||document.hidden){stop();return;}const dt=last?Math.min(50,now-last):16.7;last=now;if(reduced.matches)camera={...target};else{camera.x=easeToward(camera.x,target.x,dt,drag?22:76);camera.y=easeToward(camera.y,target.y,dt,drag?22:76);}if(Math.abs(camera.x-target.x)<.4)camera.x=target.x;if(Math.abs(camera.y-target.y)<.4)camera.y=target.y;syncWorld();if(camera.x!==target.x||camera.y!==target.y)schedule();else{last=0;stage.classList.remove('moving');plane.style.willChange='';}}
 function schedule(){if(frame||!active||paused||document.hidden)return;stage.classList.add('moving');plane.style.willChange='transform';frame=requestAnimationFrame(tick);}
 function move(dx,dy){if(!active||paused||!works.length)return;stage.classList.add('exploring-art');finishIntro();const next={x:target.x+dx,y:target.y+dy};target=packed?next:boundedCamera(cat,g,next);if(reduced.matches){camera={...target};syncWorld();}else schedule();}
 function resize(){if(!active||paused||!stage.clientWidth||!stage.clientHeight)return;const w=stage.clientWidth,h=stage.clientHeight;if(w===lastW&&h===lastH&&!first)return;stop();const old=g,oldPacked=packed;g=geometry(w,h);Object.assign(artFront.style,{left:-w/2+'px',top:-h/2+'px',width:w+'px',height:h+'px'});alignArtworkFront(artFront,g);lastW=w;lastH=h;packed=showModules&&works.length?packWorld(works,g,{identity}):null;camera=oldPacked&&packed?{x:camera.x/oldPacked.periodX*packed.periodX,y:camera.y/oldPacked.periodY*packed.periodY}:{x:camera.x/old.cw*g.cw,y:camera.y/old.ch*g.ch};if(!packed)camera=boundedCamera(cat,g,camera);target={...camera};clear();apply();render();first=false;}
 function setWorks(list,withModules=true){stop();stage.classList.toggle('exploring-art',!withModules);works=list;showModules=withModules;cat=catalogue(works,withModules);packed=active&&showModules&&works.length?packWorld(works,g,{identity}):null;camera={x:0,y:0};target={...camera};clear();empty.hidden=!!works.length;if(active){apply();render();}}
 function setActive(value){if(active===value)return;active=value;if(!active){queue.setPaused(true);cancelDrag();stop();clear();return;}queue.setPaused(document.hidden);first=true;resize();}
 function goTo(id){if(!active)return false;finishIntro();const dest=packed?packedAnchor(packed,id,camera):nearestAnchor(cat,id,camera,g);if(!dest)return false;stage.classList.toggle('exploring-art',id!=='intro');target=dest;if(reduced.matches){camera={...target};syncWorld();}else schedule();return true;}
 function reset(){if(!active)return;stage.classList.remove('exploring-art');const dest=(packed?packedAnchor(packed,'intro',camera):nearestAnchor(cat,'intro',camera,g))||{x:0,y:0};finishIntro();target=dest;if(reduced.matches){camera={...target};syncWorld();}else schedule();}
 function cancelDrag(){if(drag){const id=drag.id;drag=null;try{stage.releasePointerCapture(id);}catch{}}stage.classList.remove('is-dragging');}
 function freeze(){paused=true;finishIntro();cancelDrag();stop();}
 function resume(){paused=false;if(active){resize();render();}}
 function setLanguage(){for(const n of nodes.values()){if(n.cell.kind==='module'){const fresh=moduleNode(n.cell.id,getLanguage());n.el.replaceChildren(...fresh.childNodes);n.el.setAttribute('aria-label',fresh.getAttribute('aria-label'));if(n.cell.id==='intro'){syncPreviewElement(n.el);alignWordmark(n.el);}}else{const t=getTitle(n.cell.work);n.el.setAttribute('aria-label',t);n.im.alt=t;}}}
 function findTile(key){let best=null,d=Infinity;for(const n of nodes.values()){if(n.cell.kind!=='work'||n.el.dataset.key!==key||n.el.disabled)continue;const b=screenBox(n.box,camera,g);if(!intersects(b,g.w,g.h))continue;const score=Math.hypot(b.x+b.width/2-g.w/2,b.y+b.height/2-g.h/2);if(score<d){d=score;best=n.el;}}return best;}
 stage.addEventListener('pointerdown',e=>{if(!active||paused||drag||!e.isPrimary||e.button!==0||e.target.closest('a'))return;finishIntro();stop();drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,time:performance.now(),moved:false,tile:e.target.closest('.art'),vx:0,vy:0};});
 stage.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||paused)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,now=performance.now(),dt=Math.max(8,now-drag.time);drag.x=e.clientX;drag.y=e.clientY;drag.time=now;if(!drag.moved){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<6)return;drag.moved=true;stage.classList.add('is-dragging');try{stage.setPointerCapture(e.pointerId);}catch{}move(drag.sx-e.clientX,drag.sy-e.clientY);}else move(-dx,-dy);drag.vx=drag.vx*.3-dx/dt*.7;drag.vy=drag.vy*.3-dy/dt*.7;});
 function end(e,cancel=false){if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;stage.classList.remove('is-dragging');if(d.moved){if(!cancel&&!reduced.matches&&performance.now()-d.time<100)move(clamp(d.vx*95,-g.w*.24,g.w*.24),clamp(d.vy*95,-g.h*.24,g.h*.24));try{stage.releasePointerCapture(e.pointerId);}catch{}return;}if(!cancel&&d.tile?.isConnected&&!d.tile.disabled&&document.elementFromPoint(e.clientX,e.clientY)?.closest('.art')===d.tile){freeze();onOpen(Number(d.tile.dataset.index),d.tile);}}
 stage.addEventListener('pointerup',e=>end(e));stage.addEventListener('pointercancel',e=>end(e,true));stage.addEventListener('lostpointercapture',e=>{if(e.target===stage)end(e,true);});stage.addEventListener('pointerleave',e=>{if(drag&&!drag.moved&&e.pointerType==='mouse')end(e,true);});
 stage.addEventListener('click',e=>{const b=e.target.closest('.art');if(b&&e.detail===0&&!paused&&!b.disabled){freeze();onOpen(Number(b.dataset.index),b);}});
 stage.addEventListener('wheel',e=>{if(!active||paused||e.ctrlKey||e.metaKey||e.target.closest('a'))return;e.preventDefault();const unit=e.deltaMode===1?16:e.deltaMode===2?g.h:1;const dx=(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*unit,dy=(e.shiftKey&&!e.deltaX?0:e.deltaY)*unit;move(clamp(dx,-g.w*.35,g.w*.35),clamp(dy,-g.h*.35,g.h*.35));},{passive:false});
 stage.addEventListener('keydown',e=>{if(paused||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();stage.focus({preventScroll:true});move(e.key==='ArrowLeft'?-g.cw*.55:e.key==='ArrowRight'?g.cw*.55:0,e.key==='ArrowUp'?-g.ch*.55:e.key==='ArrowDown'?g.ch*.55:0);});
 if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);else window.addEventListener('resize',resize,{passive:true});
 document.addEventListener('visibilitychange',()=>{queue.setPaused(document.hidden);if(document.hidden){cancelDrag();stop();}else if(active)render();});
 reduced.addEventListener?.('change',()=>{stage.classList.toggle('lite-effects',low||reduced.matches);if(reduced.matches){camera={...target};stop();syncWorld();finishIntro();}});
 return {setWorks,setActive,freeze,resume,reset,setLanguage,findTile,goTo,finishIntro,stage,stats:()=>({nodes:nodes.size,...queue.stats(),idle:!frame,low})};
}
