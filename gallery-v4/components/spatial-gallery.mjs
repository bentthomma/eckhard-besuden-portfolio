import {MOTION,clamp,easeToward,workKey} from '../gallery-core.mjs';
import {geometry,catalogue,windowCells,nearestAnchor,boundedCamera,rebase,LIMITS,screenBox,intersects} from './world-layout.mjs';
import {moduleNode,updateIntroLanguage} from './world-modules.mjs';
import {searchLayout,searchWindow,boundSearch,takeClosest,positionTransform} from './search-layout.mjs';
import {packWorld,packedWindow,packedAnchor,rebasePacked,packedId} from './packed-world.mjs';
import {imageQueue,gallerySource,zoomGallerySource} from './image-loader.mjs';
import {STREAMING,predictedCamera,cameraVelocity,selectStreamingItems,requestPriority} from './streaming.mjs';
import {panKey,isEditableTarget,createKeyboardPan} from './keyboard-pan.mjs';
import {createPaperJourney} from './paper-journey.mjs';
import {visibleCoverage,waitForArtworkArrival,wallExitTiming} from './wall-arrival.mjs';
import {syncPreviewElement,preparePreviewIdentity,alignWordmark,alignArtworkFront,previewEnabled} from './intro-motion.mjs';
import {GALLERY_ZOOM,clampGalleryZoom,zoomViewport,cameraAtZoom,zoomSearchBounds,zoomNodeBudget,scaleRect,touchPair,recordDragSample,releaseDragPan} from './gallery-camera.mjs';
export function createSpatial({stage,plane,empty,onOpen,getTitle,getLanguage,reduced,onScale=()=>{},onExplore=()=>{},onTap=()=>false,onGesture=()=>{},canKeyboardPan=()=>true}){
 const low=Boolean((navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||new URLSearchParams(location.search).get('effects')==='lite');
 const queue=imageQueue(low?LIMITS.lowPreload:LIMITS.preload),nodes=new Map(),keyboard=createKeyboardPan();
 const artFront=document.createElement('div'),artOrigin=document.createElement('div');artFront.className='art-front';artOrigin.className='art-origin';artFront.append(artOrigin);plane.append(artFront);
 let velocity={x:0,y:0},lastRenderCamera={x:Infinity,y:Infinity},lastRenderScale=1,reconcileFrame=0;
 let cameraZoom=1,targetZoom=1,zoomAnchor=null,wheelMode='scroll',lastScaleLabel=100,upgrading=0;const touches=new Map();let pinchActive=false,directInput=false,pendingCoast=null,stageOrigin={x:0,y:0};
 const viewGeometry=(z=cameraZoom)=>zoomViewport(g,z);
 const journeyVeil=document.createElement('div');journeyVeil.className='gallery-journey-veil';journeyVeil.setAttribute('aria-hidden','true');stage.append(journeyVeil);
 const localJourney=createPaperJourney(journeyVeil,reduced,{onActive:value=>stage.classList.toggle('navigating',value)});
 const arrivalListeners=new Set();
 function notifyArrival(){for(const listener of arrivalListeners)listener();}
 function waitForVisible(signal){
  if(!active||paused||!works.length||document.hidden)return Promise.resolve('inactive');
  return waitForArtworkArrival({measure:()=>visibleCoverage(nodes.values(),camera,viewGeometry()),subscribe(fn){arrivalListeners.add(fn);return ()=>arrivalListeners.delete(fn);},signal});
 }
 let requestSerial=0,packed=null,finite=null,showModules=true;const leaving=new Map();
 const identity=new URLSearchParams(location.search).get('identity')!=='off';
 let works=[],cat=catalogue([],true),g=geometry(1,1),camera={x:0,y:0},target={x:0,y:0},active=false,paused=false,frame=0,last=0,drag=null,first=true,lastW=0,lastH=0,introDone=false;
 stage.classList.toggle('lite-effects',low||reduced.matches);
 function clear(){for(const n of [...nodes.values(),...leaving.values()]){queue.remove(n.request);n.el.getAnimations?.().forEach(a=>a.cancel());n.el.remove();}nodes.clear();leaving.clear();}
 function cancelJourney({settle=false}={}){localJourney.cancel({settle});}
 function stop({settleJourney=false,preserveJourney=false}={}){keyboard.clear();directInput=false;pendingCoast=null;velocity={x:0,y:0};if(!preserveJourney)cancelJourney({settle:settleJourney});if(frame)cancelAnimationFrame(frame);frame=0;last=0;target={...camera};targetZoom=cameraZoom;zoomAnchor=null;stage.classList.remove('moving');plane.style.willChange='';}
 function finishIntro(){if(introDone)return;introDone=true;stage.classList.add('intro-finished');document.documentElement.classList.add('intro-finished');requestAnimationFrame(()=>{if(active&&!paused)render();});}
 function apply(){plane.style.transform='translate3d('+(g.w/2-camera.x*cameraZoom)+'px,'+(g.h/2-camera.y*cameraZoom)+'px,0) scale('+cameraZoom+')';const label=Math.round(cameraZoom*100);if(label!==lastScaleLabel){lastScaleLabel=label;onScale(cameraZoom);}}
 function make(item,enterDelay=null){
  const {cell,box,id}=item;let el,im=null;
  if(cell.kind==='module'){const initial=cell.id==='intro'&&document.getElementById('initial-identity');if(initial){el=initial;el.removeAttribute('id');updateIntroLanguage(el,getLanguage());}else el=moduleNode(cell.id,getLanguage());}
  else{el=document.createElement('button');el.type='button';el.className='art world-art';el.dataset.index=String(cell.index);el.dataset.key=workKey(cell.work);el.setAttribute('aria-label',getTitle(cell.work));im=document.createElement('img');im.alt=getTitle(cell.work);im.width=cell.work.width;im.height=cell.work.height;im.decoding='async';im.draggable=false;im.loading='eager';im.addEventListener('load',()=>{syncPreviewElement(el,item.col,item.row);const reveal=()=>{if(!el.isConnected)return;el.classList.add('loaded');notifyArrival();if(cameraZoom>1.05)queueMicrotask(improveResolution);if(el.classList.contains('search-enter')){el.classList.remove('search-enter');if(!reduced.matches&&el.animate)el.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:MOTION.enter,delay:Number(el.dataset.enterDelay)||0,easing:MOTION.ease,fill:'backwards'});}};if(typeof im.decode==='function')im.decode().then(reveal,reveal);else reveal();},{once:true});im.addEventListener('error',()=>{el.classList.add('failed');el.disabled=true;notifyArrival();},{once:true});el.append(im);}
  if(im&&enterDelay!==null){el.classList.add('search-enter');el.dataset.enterDelay=String(enterDelay);}
  Object.assign(el.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px'});el.style.setProperty('--entry-delay',Math.min(180,Math.round(Math.hypot(item.col,item.row)*36))+'ms');if(cell.kind==='module'&&cell.id==='intro')preparePreviewIdentity(el);syncPreviewElement(el,item.col,item.row);(cell.kind==='work'?artOrigin:plane).append(el);if(cell.kind==='module'&&cell.id==='intro')alignWordmark(el);return {el,im,cell,box,id,src:im?(cameraZoom>1.05?zoomGallerySource(cell.work,box.width*cameraZoom):gallerySource(cell.work,box.width)):null,request:'tile-'+(++requestSerial),col:item.col,row:item.row,serial:item.serial,rx:item.rx,ry:item.ry};
 }
 function queryWindow(at,scale,margin,budget,direction={x:0,y:0}){const vg=viewGeometry(scale);return packed?packedWindow({...packed,g:vg},at,margin/scale,budget,direction):finite?searchWindow({...finite,g:vg},at,margin/scale,budget):windowCells(cat,at,vg,margin/scale,budget,direction);}
 function windowItems(margin,limit){const scale=Math.min(cameraZoom,targetZoom);return queryWindow(camera,scale,margin,zoomNodeBudget(limit,scale,low));}
 function constrain(p,z=cameraZoom){return packed?p:finite?zoomSearchBounds(finite,p,z):boundedCamera(cat,g,p);}
 function render(){
  if(!active||paused||!g.w||!g.h||document.hidden)return;
  const scale=Math.min(cameraZoom,targetZoom),vg=viewGeometry(),margin=Math.min(low?LIMITS.lowMargin:LIMITS.margin,Math.min(g.w,g.h)*STREAMING.enter),budget=zoomNodeBudget(low?LIMITS.lowMaxNodes:LIMITS.maxNodes,scale,low);
  const ahead=constrain(predictedCamera(camera,velocity,g,cameraZoom),scale);
  const current=queryWindow(camera,cameraZoom,margin,Number.MAX_SAFE_INTEGER);
  const predicted=(!introDone&&previewEnabled())||(ahead.x===camera.x&&ahead.y===camera.y&&scale===cameraZoom)?[]:queryWindow(ahead,scale,margin,budget,velocity);
  const retained=[...nodes.values()].filter(n=>n.im&&n.el.classList.contains('loaded'));
  lastRenderCamera={...camera};lastRenderScale=cameraZoom;
  let items=selectStreamingItems({current,predicted,retained,camera,ahead,geometry:vg,limit:budget,retainMargin:Math.min(g.w,g.h)*STREAMING.retain/cameraZoom});
  if(!introDone&&previewEnabled())items=items.filter(i=>i.visible);
  const keep=new Set(items.map(x=>x.id));for(const [id,n] of nodes)if(!keep.has(id)){if(n.moveAnimation?.playState==='running'){n.el.tabIndex=-1;n.el.querySelectorAll('a').forEach(a=>a.tabIndex=-1);continue;}if(n.el.contains(document.activeElement))stage.focus({preventScroll:true});queue.remove(n.request);n.el.remove();nodes.delete(id);}
  for(const item of items){const visible=item.visible;let n=nodes.get(item.id);if(!n){n=make(item);nodes.set(item.id,n);}if(n.im){const tab=visible&&!n.el.disabled?0:-1;if(n.el.tabIndex!==tab)n.el.tabIndex=tab;if(!n.im.hasAttribute('src'))n.src=cameraZoom>1.05?zoomGallerySource(n.cell.work,n.box.width*cameraZoom):gallerySource(n.cell.work,n.box.width*cameraZoom);queue.add(n.request,n.im,n.src,requestPriority(item));}else n.el.querySelectorAll('a').forEach(a=>{a.tabIndex=visible?0:-1;});}
  queue.pump();notifyArrival();
 }
 // Upgrade decoded visible tiles only when the camera has settled. Never
 // replace an existing painting with an undecoded image, and cap requests.
 function improveResolution(){
  if(!active||paused||frame||drag||pinchActive||cameraZoom<=1.05||cameraZoom!==targetZoom||document.hidden)return;
  const vg=viewGeometry();for(const n of nodes.values()){
   if(upgrading>=2)break;if(!n.im||!n.el.classList.contains('loaded')||n.upgrading||!intersects(screenBox(n.box,camera,vg),vg.w,vg.h))continue;
   const width=n.box.width*cameraZoom,src=zoomGallerySource(n.cell.work,width);
   if(n.im.getAttribute('src')===src||n.upgradeFailed===src||n.im.naturalWidth>=width*Math.min(2,window.devicePixelRatio||1)*.93)continue;
   const release=queue.reserve();if(!release)break;n.upgrading=true;upgrading++;const image=new Image();image.decoding='async';image.fetchPriority='low';
   let settled=false;const done=()=>{if(settled)return;settled=true;n.upgrading=false;upgrading--;release();queueMicrotask(improveResolution);};
   image.onload=()=>{const ready=()=>{if(n.el.isConnected&&!paused&&active&&image.naturalWidth>n.im.naturalWidth){n.im.src=src;n.src=src;}else if(n.el.isConnected&&!paused&&active)n.upgradeFailed=src;done();};if(image.decode)image.decode().then(ready,()=>{n.upgradeFailed=src;done();});else ready();};
   image.onerror=()=>{n.upgradeFailed=src;done();};image.src=src;
  }
 }
 function syncWorld(){const r=packed?rebasePacked(packed,camera,target):rebase(cat,g,camera,target);if(r.shift.x||r.shift.y){camera=r.camera;target=r.target;if(zoomAnchor){zoomAnchor.world.x-=r.shift.x;zoomAnchor.world.y-=r.shift.y;}const dc=Math.round(r.shift.x/(packed?packed.periodX:g.cw)),dr=Math.round(r.shift.y/(packed?packed.periodY:g.ch)),old=[...nodes.values()];nodes.clear();for(const n of old){if(packed){n.rx-=dc;n.ry-=dr;n.id=packedId(n.serial,n.rx,n.ry);}else{n.col-=dc;n.row-=dr;n.id=n.col+','+n.row;}n.box={...n.box,x:n.box.x-r.shift.x,y:n.box.y-r.shift.y};n.el.style.left=n.box.x+'px';n.el.style.top=n.box.y+'px';nodes.set(n.id,n);}}apply();if(r.shift.x||r.shift.y||!keyboard.active()&&!drag&&!pinchActive&&camera.x===target.x&&camera.y===target.y&&cameraZoom===targetZoom||Math.abs(cameraZoom-lastRenderScale)>=.018||Math.hypot(camera.x-lastRenderCamera.x,camera.y-lastRenderCamera.y)*cameraZoom>=24)render();}
 function tick(now){
  frame=0;if(!active||paused||document.hidden){stop();return;}
  const elapsed=last?now-last:16.7,dt=Math.min(50,elapsed),previous={...camera};last=now;
  if(keyboard.active()){
   if(!canKeyboardPan()||isEditableTarget(document.activeElement)||drag||pinchActive)keyboard.clear();
   else{const delta=keyboard.step(g,dt);target=constrain({x:camera.x+delta.x/cameraZoom,y:camera.y+delta.y/cameraZoom},cameraZoom);targetZoom=cameraZoom;zoomAnchor=null;directInput=true;onExplore({distance:Math.hypot(target.x-camera.x,target.y-camera.y)*cameraZoom});}
  }
  if(directInput||reduced.matches){directInput=false;cameraZoom=targetZoom;camera={...target};}
  else{
   cameraZoom=easeToward(cameraZoom,targetZoom,dt,104);if(Math.abs(cameraZoom-targetZoom)<.001)cameraZoom=targetZoom;
   if(zoomAnchor)camera=constrain({x:zoomAnchor.world.x-zoomAnchor.offset.x/cameraZoom,y:zoomAnchor.world.y-zoomAnchor.offset.y/cameraZoom});
   else{camera.x=easeToward(camera.x,target.x,dt,108);camera.y=easeToward(camera.y,target.y,dt,108);camera=constrain(camera);}
   if(cameraZoom===targetZoom){if(Math.abs(camera.x-target.x)<.4)camera.x=target.x;if(Math.abs(camera.y-target.y)<.4)camera.y=target.y;}
  }
  velocity=cameraVelocity(previous,camera,elapsed);if(!keyboard.active()&&!drag&&!pinchActive&&!pendingCoast&&camera.x===target.x&&camera.y===target.y&&cameraZoom===targetZoom)velocity={x:0,y:0};
  syncWorld();if(pendingCoast){const delta=pendingCoast;pendingCoast=null;target=constrain({x:camera.x+delta.x/cameraZoom,y:camera.y+delta.y/cameraZoom},cameraZoom);}if(keyboard.active()||camera.x!==target.x||camera.y!==target.y||cameraZoom!==targetZoom)schedule();else{if(!drag&&!pinchActive)last=0;zoomAnchor=null;stage.classList.remove('moving');plane.style.willChange='';improveResolution();}
 }
 function schedule(){if(frame||!active||paused||document.hidden)return;stage.classList.add('moving');plane.style.willChange='transform';frame=requestAnimationFrame(tick);}
 function move(dx,dy,{direct=false}={}){if(!active||paused||!works.length)return;if(localJourney.pending()!==null)cancelJourney({settle:true});stage.classList.add('exploring-art');finishIntro();zoomAnchor=null;const next={x:target.x+dx/targetZoom,y:target.y+dy/targetZoom};const previous=target;target=constrain(next,targetZoom);onExplore({distance:Math.hypot(target.x-previous.x,target.y-previous.y)*targetZoom});if(direct){directInput=true;schedule();return;}if(reduced.matches){cameraZoom=targetZoom;camera={...target};syncWorld();}else schedule();}
 function measureStageOrigin(){const r=stage.getBoundingClientRect();stageOrigin={x:r.left,y:r.top};}
 function localPoint(x,y){return {x:x-stageOrigin.x-g.w/2,y:y-stageOrigin.y-g.h/2};}
 function setZoom(value,offset={x:0,y:0},{direct=false,to=offset}={}){
  if(!active||paused||!works.length)return false;
  if(keyboard.active())stop({settleJourney:true});
  const next=clampGalleryZoom(value);if(Math.abs(next-targetZoom)<1e-6&&!direct)return false;
  onExplore({zoomRatio:next/targetZoom,distance:direct?Math.hypot(to.x-offset.x,to.y-offset.y):0});
  finishIntro();if(localJourney.pending()!==null)cancelJourney({settle:true});
  if(direct){zoomAnchor=null;target=constrain(cameraAtZoom(target,targetZoom,next,offset,to),next);targetZoom=next;directInput=true;schedule();return true;}
  if(reduced.matches){const dest=cameraAtZoom(camera,cameraZoom,next,offset,to);stop();cameraZoom=targetZoom=next;camera=constrain(dest,next);target={...camera};syncWorld();return true;}
  const world={x:camera.x+offset.x/cameraZoom,y:camera.y+offset.y/cameraZoom};zoomAnchor={world,offset};
  targetZoom=next;target=constrain(cameraAtZoom(camera,cameraZoom,next,offset),next);
  // Prefetch the larger destination viewport while scale is still moving.
  render();schedule();return true;
 }
 function zoomBy(factor,offset){return setZoom(targetZoom*factor,offset);}
 function setWheelMode(value){wheelMode=value==='zoom'?'zoom':'scroll';return wheelMode;}
 function resize(){if(!active||paused||!stage.clientWidth||!stage.clientHeight)return;const w=stage.clientWidth,h=stage.clientHeight;measureStageOrigin();if(w===lastW&&h===lastH&&!first)return;stop();const old=g,oldPacked=packed;g=geometry(w,h);Object.assign(artFront.style,{left:-w/2+'px',top:-h/2+'px',width:w+'px',height:h+'px'});alignArtworkFront(artFront,g);lastW=w;lastH=h;packed=showModules&&works.length?packWorld(works,g,{identity}):null;finite=!showModules?searchLayout(works,g):null;camera=oldPacked&&packed?{x:camera.x/oldPacked.periodX*packed.periodX,y:camera.y/oldPacked.periodY*packed.periodY}:{x:camera.x/old.cw*g.cw,y:camera.y/old.ch*g.ch};camera=constrain(camera);target={...camera};clear();apply();render();first=false;}
 // FLIP reconciliation: measure once, reuse matching artwork DOM nodes,
 // update their final layout, then translate without morphing artwork dimensions.
 function reflow(nextItems,stageRect){
  const vg=viewGeometry();stageRect=scaleRect(stageRect,cameraZoom);
  const old=[...nodes.values(),...leaving.values()],pool=new Map(),snapshots=new Map(),retained=new Set();
  for(const n of old){const r=scaleRect(n.el.getBoundingClientRect(),cameraZoom),opacity=Number(getComputedStyle(n.el).opacity);const rect={left:r.left,top:r.top,width:r.width,height:r.height};const snapshot={n,rect,opacity};snapshots.set(n,snapshot);if(n.im){const key=workKey(n.cell.work);if(!pool.has(key))pool.set(key,[]);pool.get(key).push(snapshot);}else if(n.cell.id==='intro'){if(!pool.has('module:intro'))pool.set('module:intro',[]);pool.get('module:intro').push(snapshot);}}
  nodes.clear();leaving.clear();apply();
  nextItems.forEach((item,i)=>{
   const key=item.cell.kind==='work'?workKey(item.cell.work):'module:'+item.cell.id,b=screenBox(item.box,camera,vg),destination={left:stageRect.left+b.x,top:stageRect.top+b.y,width:b.width,height:b.height};
   const match=takeClosest(pool,key,destination);
   if(!match){const n=make(item,item.visible?Math.min(140,i*16):0);nodes.set(item.id,n);return;}
   const {n,rect,opacity}=match;retained.add(n);n.el.getAnimations?.().forEach(a=>a.cancel());n.el.inert=false;n.el.style.pointerEvents='';n.el.style.opacity='';n.el.style.zIndex='';n.el.classList.remove('search-leaving');
   Object.assign(n,{cell:item.cell,box:item.box,id:item.id,col:item.col,row:item.row,serial:item.serial,rx:item.rx,ry:item.ry});
   Object.assign(n.el.style,{left:item.box.x+'px',top:item.box.y+'px',width:item.box.width+'px',height:item.box.height+'px'});
   if(n.im){n.el.dataset.index=String(item.cell.index);n.el.dataset.key=key;n.src=gallerySource(item.cell.work,item.box.width*cameraZoom);n.el.setAttribute('aria-label',getTitle(item.cell.work));}
   nodes.set(item.id,n);
   const transform=positionTransform(rect,destination);const resized=Math.abs(rect.width-destination.width)+Math.abs(rect.height-destination.height)>2;
   if(n.el.animate&&transform&&(!n.im||n.el.classList.contains('loaded'))&&(Math.abs(rect.left-destination.left)+Math.abs(rect.top-destination.top)+Math.abs(rect.width-destination.width)+Math.abs(rect.height-destination.height)>1||opacity<.99)){
    const a=n.el.animate([{transform,opacity},{transform:'none',opacity:1}],{duration:1480,delay:Math.min(150,i*18),easing:MOTION.ease,fill:'backwards'});n.moveAnimation=a;a.finished.then(()=>{if(n.moveAnimation!==a)return;n.moveAnimation=null;if(!reconcileFrame)reconcileFrame=requestAnimationFrame(()=>{reconcileFrame=0;if(active&&!paused)render();});}).catch(()=>{});
   }
  });
  let exitIndex=0;for(const n of old){if(retained.has(n))continue;const {rect,opacity}=snapshots.get(n);n.el.getAnimations?.().forEach(a=>a.cancel());queue.remove(n.request);
   const visible=rect.width>0&&rect.height>0&&rect.left+rect.width>stageRect.left&&rect.left<stageRect.right&&rect.top+rect.height>stageRect.top&&rect.top<stageRect.bottom;
   if(!visible||opacity<.02||n.im&&!n.el.classList.contains('loaded')||!n.el.animate){n.el.remove();continue;}
   n.el.inert=true;n.el.tabIndex=-1;n.el.style.pointerEvents='none';n.el.classList.add('search-leaving');
   Object.assign(n.el.style,{left:rect.left-stageRect.left-vg.w/2+camera.x+'px',top:rect.top-stageRect.top-vg.h/2+camera.y+'px',width:rect.width+'px',height:rect.height+'px'});
   leaving.set(n.el,n);const a=n.el.animate([{opacity,transform:'none'},{opacity:0,transform:'translateY(6px)'}],{...wallExitTiming(exitIndex++),easing:MOTION.ease,fill:'forwards'});
   n.exit=a;a.finished.then(()=>{if(leaving.get(n.el)===n&&n.exit===a){leaving.delete(n.el);n.el.remove();}}).catch(()=>{});
  }
  // Keep the same bounded live surface even during very fast typing.
  while(leaving.size>LIMITS.maxNodes){const [el,n]=leaving.entries().next().value;leaving.delete(el);n.exit?.cancel();el.remove();}
  render();
 }
 function setWorks(list,withModules=true){
  const same=showModules===withModules&&works.length===list.length&&works.every((w,i)=>workKey(w)===workKey(list[i]));if(same)return;
  stop();const animate=active&&!paused&&!reduced.matches&&introDone&&nodes.size>0;
  const stageRect=animate?stage.getBoundingClientRect():null;const sizes=new Map();if(animate&&!withModules){for(const n of nodes.values())if(n.im&&!sizes.has(workKey(n.cell.work)))sizes.set(workKey(n.cell.work),{width:n.box.width,height:n.box.height});}
  stage.classList.toggle('exploring-art',!withModules);works=list;showModules=withModules;cat=catalogue(works,withModules);
  packed=active&&showModules&&works.length?packWorld(works,g,{identity}):null;finite=active&&!showModules?searchLayout(works,g,{sizes}):null;
  camera=constrain({x:0,y:0});target={...camera};empty.hidden=!!works.length;
  if(animate){const margin=low?LIMITS.lowMargin:LIMITS.margin,limit=low?LIMITS.lowMaxNodes:LIMITS.maxNodes;reflow(windowItems(margin,limit),stageRect);}
  else{clear();if(active){apply();render();}}
 }
 function setActive(value){if(active===value)return;active=value;if(!active){queue.setPaused(true);cancelDrag();stop();clear();return;}queue.setPaused(document.hidden||paused);first=true;resize();}
 // Distant menu destinations are separated by a calm paper transition,
 // not a high-speed journey through hundreds of unrelated paintings.
 function jumpTo(dest){camera=constrain(dest);target={...camera};clear();syncWorld();}
 async function travelTo(dest){
  stop({preserveJourney:true});const distance=Math.hypot(dest.x-camera.x,dest.y-camera.y);
  if(distance<1){cancelJourney({settle:true});return;}
  if(reduced.matches||!journeyVeil.animate){cancelJourney();jumpTo(dest);return;}
  if(localJourney.pending()===null&&distance<Math.min(g.w,g.h)*.32){cancelJourney({settle:true});target=dest;schedule();return;}
  return localJourney.run('camera:'+dest.x+','+dest.y,()=>jumpTo(dest),{waitForArrival:waitForVisible});
 }
 function goTo(id,{instant=false}={}){if(!active)return false;finishIntro();const dest=packed?packedAnchor(packed,id,camera):nearestAnchor(cat,id,camera,g);if(!dest)return false;stage.classList.toggle('exploring-art',id!=='intro');if(instant){stop();const rescaled=cameraZoom!==1;cameraZoom=targetZoom=1;if(rescaled||Math.hypot(dest.x-camera.x,dest.y-camera.y)>1)jumpTo(dest);else render();}else travelTo(dest);return true;}
 function reset(){if(!active)return;stage.classList.remove('exploring-art');stop();cameraZoom=targetZoom=1;apply();const dest=(packed?packedAnchor(packed,'intro',camera):nearestAnchor(cat,'intro',camera,g))||{x:0,y:0};finishIntro();travelTo(dest);}
 function cancelDrag(){onGesture();const ids=new Set(touches.keys());if(drag)ids.add(drag.id);drag=null;touches.clear();pinchActive=false;for(const id of ids)try{stage.releasePointerCapture(id);}catch{}stage.classList.remove('is-dragging');}
 function freeze(){paused=true;queue.setPaused(true);finishIntro();cancelDrag();stop();}
 function resume(){paused=false;if(active){queue.setPaused(document.hidden);resize();render();}}
 function setLanguage(){for(const n of nodes.values()){if(n.cell.kind==='module'){if(n.cell.id==='intro'){updateIntroLanguage(n.el,getLanguage());continue;}const fresh=moduleNode(n.cell.id,getLanguage());n.el.replaceChildren(...fresh.childNodes);n.el.setAttribute('aria-label',fresh.getAttribute('aria-label'));}else{const t=getTitle(n.cell.work);n.el.setAttribute('aria-label',t);n.im.alt=t;}}}
 function findTile(key){let best=null,d=Infinity;for(const n of nodes.values()){if(n.cell.kind!=='work'||n.el.dataset.key!==key||n.el.disabled)continue;const vg=viewGeometry(),b=screenBox(n.box,camera,vg);if(!intersects(b,vg.w,vg.h))continue;const score=Math.hypot(b.x+b.width/2-vg.w/2,b.y+b.height/2-vg.h/2);if(score<d){d=score;best=n.el;}}return best;}
 const startDrag=(id,x,y,tile=null,moved=false)=>({id,x,y,sx:x,sy:y,moved,tile,samples:[{x,y,time:performance.now()}]});
 stage.addEventListener('pointerdown',e=>{
  if(!active||paused||e.button!==0||e.target.closest('a'))return;
  if(e.pointerType==='touch'){
   if(!touches.size){finishIntro();stop({settleJourney:true});measureStageOrigin();pinchActive=false;}
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(touches.size>=2){onGesture();pinchActive=true;drag=null;stage.classList.add('is-dragging');for(const id of touches.keys())try{stage.setPointerCapture(id);}catch{}return;}
   drag=startDrag(e.pointerId,e.clientX,e.clientY,e.target.closest('.art'));return;
  }
  if(drag||!e.isPrimary||touches.size)return;finishIntro();stop({settleJourney:true});measureStageOrigin();drag=startDrag(e.pointerId,e.clientX,e.clientY,e.target.closest('.art'));
 });
 stage.addEventListener('pointermove',e=>{
  if(paused)return;
  if(touches.has(e.pointerId)){
   const before=touchPair(touches);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});const after=touchPair(touches);
   if(before&&after){setZoom(targetZoom*after.distance/before.distance,localPoint(before.x,before.y),{direct:true,to:localPoint(after.x,after.y)});return;}
  }
  updateDrag(e);
 });
 function updateDrag(e){
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  const samples=e.getCoalescedEvents?.()||[];for(const sample of samples)recordDragSample(drag.samples,sample.clientX,sample.clientY,sample.timeStamp);recordDragSample(drag.samples,e.clientX,e.clientY,performance.now());
  if(!drag.moved){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<6)return;drag.moved=true;onGesture();stage.classList.add('is-dragging');try{stage.setPointerCapture(e.pointerId);}catch{}move(drag.sx-e.clientX,drag.sy-e.clientY,{direct:true});}else if(dx||dy)move(-dx,-dy,{direct:true});
 }
 function end(e,cancel=false){
  if(touches.has(e.pointerId)){touches.delete(e.pointerId);if(pinchActive){if(touches.size>=2)return;pinchActive=false;const next=touches.entries().next().value;drag=next?startDrag(next[0],next[1].x,next[1].y,null,true):null;if(!drag){stage.classList.remove('is-dragging');schedule();}return;}}
  if(!drag||drag.id!==e.pointerId)return;if(!cancel&&(e.clientX!==drag.x||e.clientY!==drag.y))updateDrag(e);const d=drag;drag=null;stage.classList.remove('is-dragging');
  if(d.moved){if(!cancel&&!reduced.matches){const delta=releaseDragPan(d.samples,performance.now(),g.w,g.h);if(delta.x||delta.y)pendingCoast=delta;}schedule();try{stage.releasePointerCapture(e.pointerId);}catch{}return;}
  if(!cancel){const tile=d.tile?.isConnected&&!d.tile.disabled&&document.elementFromPoint(e.clientX,e.clientY)?.closest('.art')===d.tile?d.tile:null;if(onTap({x:e.clientX,y:e.clientY,pointerType:e.pointerType,key:tile?.dataset.key||null,tile}))return;if(tile){freeze();onOpen(Number(tile.dataset.index),tile);}}
 }
 stage.addEventListener('pointerup',e=>end(e));stage.addEventListener('pointercancel',e=>end(e,true));stage.addEventListener('lostpointercapture',e=>{if(e.target===stage)end(e,true);});stage.addEventListener('pointerleave',e=>{if(drag&&!drag.moved&&e.pointerType==='mouse')end(e,true);});
 stage.addEventListener('click',e=>{const b=e.target.closest('.art');if(b&&e.detail===0&&!paused&&!b.disabled){freeze();onOpen(Number(b.dataset.index),b);}});
 stage.addEventListener('wheel',e=>{
  if(!active||paused||e.ctrlKey||e.metaKey||e.target.closest('a'))return;onGesture();e.preventDefault();if(drag||pinchActive)return;if(keyboard.active())stop({settleJourney:true});const unit=e.deltaMode===1?16:e.deltaMode===2?g.h:1;
  if(wheelMode==='zoom'&&e.deltaY!==0){zoomBy(Math.exp(-clamp(e.deltaY*unit,-180,180)*.0022),localPoint(e.clientX,e.clientY));return;}
  const dx=(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*unit,dy=(e.shiftKey&&!e.deltaX?0:e.deltaY)*unit;move(clamp(dx,-g.w*.35,g.w*.35),clamp(dy,-g.h*.35,g.h*.35));
 },{passive:false});
 stage.addEventListener('keydown',e=>{
  if(paused||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||isEditableTarget(e.target))return;
  if(['+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0')setZoom(1);else zoomBy(e.key==='-'?1/GALLERY_ZOOM.step:GALLERY_ZOOM.step);}
 });
 // The wall can be explored without first clicking it. Never steal text
 // entry or native arrow navigation from controls outside the wall.
 document.addEventListener('keydown',e=>{
  const key=panKey(e.key);if(!key||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||!active||paused||!works.length||document.hidden||drag||pinchActive||!canKeyboardPan()||isEditableTarget(e.target)||isEditableTarget(document.activeElement))return;
  if(key.startsWith('arrow')&&!stage.contains(e.target)&&e.target!==document.body&&e.target!==document.documentElement)return;
  const id=e.code||key;e.preventDefault();if(e.repeat||keyboard.has(id))return;
  if(!keyboard.active()){stop({settleJourney:true});onGesture();stage.classList.add('exploring-art');finishIntro();stage.focus({preventScroll:true});}
  keyboard.press(key,id);schedule();
 });
 window.addEventListener('keyup',e=>{const key=panKey(e.key);if(key||keyboard.has(e.code))keyboard.release(key,e.code||key);});
 document.addEventListener('focusin',e=>{if(keyboard.active()&&(!canKeyboardPan()||isEditableTarget(e.target)))stop();});
 if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);else window.addEventListener('resize',resize,{passive:true});
 window.addEventListener('blur',()=>{if(keyboard.active()||drag||touches.size){cancelDrag();stop();}});
 document.addEventListener('visibilitychange',()=>{queue.setPaused(document.hidden||paused||!active);if(document.hidden){cancelDrag();stop();}else if(active)render();});
 reduced.addEventListener?.('change',()=>{stage.classList.toggle('lite-effects',low||reduced.matches);if(reduced.matches){cameraZoom=targetZoom;camera={...target};stop();syncWorld();finishIntro();}});
 return {setWorks,setActive,freeze,resume,reset,setLanguage,findTile,goTo,finishIntro,setWheelMode,setZoom,zoomBy,waitForVisible,stage,stats:()=>({nodes:nodes.size,...queue.stats(),idle:!frame,low,zoom:cameraZoom,wheelMode})};
}
