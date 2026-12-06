// V9 host transitions and Action Sheet V1-inspired snapshot transitions.
// Animations are visual only; navigation and native dialog state update synchronously.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export const timing=Object.freeze({tab:200,dialogOpen:250,dialogClose:170,sheetOpen:250,sheetClose:170,sheetContent:240,sheetHeight:280,art:340,reveal:320,disclosure:250,ease:'cubic-bezier(.22,.78,.25,1)'});
let scene=null,flight=null;
const panels=new Map(),effects=new Map(),observedArt=new Map(),seenArt=new Set();
const sheetEffects=new WeakMap();
function cleanupFlight(){if(!flight)return;const f=flight;flight=null;f.anim?.cancel();f.ghost.remove();f.source.style.opacity=f.sourceOpacity;f.target.style.opacity=f.targetOpacity}
export function settleScene(){
 if(!scene)return;
 const s=scene;scene=null;s.enter?.cancel();s.exit?.cancel();
 for(const [key,value] of s.previousStyles)s.old.style[key]=value;
 s.old.hidden=true;s.old.inert=true;s.old.setAttribute('aria-hidden','true');
}
export function captureSection(old){
 const opacity=old&&!old.hidden?Number(getComputedStyle(old).opacity):1;
 settleScene();cleanupFlight();settlePanels();
 if(!old||old.hidden||reduced.matches||!old.animate)return null;
 const r=old.getBoundingClientRect();
 return r.width&&r.height?{old,rect:r,opacity:Number.isFinite(opacity)?opacity:1}:null;
}
export function crossfadeSection(snapshot,next){
 if(!snapshot||!next||snapshot.old===next||reduced.matches)return;
 const {old,rect,opacity}=snapshot;
 const styles={position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',maxWidth:'none',margin:'0',zIndex:'1',pointerEvents:'none',overflow:'hidden'};
 const previousStyles=Object.keys(styles).map(k=>[k,old.style[k]]);
 Object.assign(old.style,styles);old.hidden=false;old.inert=true;old.setAttribute('aria-hidden','true');
 const token={old,previousStyles,enter:null,exit:null};scene=token;
 token.exit=old.animate([{opacity},{opacity:0}],{duration:timing.tab,easing:'cubic-bezier(.25,.55,.3,1)',fill:'both'});
 token.enter=next.animate([{opacity:0},{opacity:1}],{duration:timing.tab,easing:'cubic-bezier(.25,.55,.3,1)',fill:'both'});
 token.enter.onfinish=()=>{if(scene===token)settleScene()};
}
// A moving image is a short visual layer, never a second interactive artwork or a navigation gate.
function imageRect(img){
 const r=img.getBoundingClientRect(),w=img.naturalWidth||Number(img.width),h=img.naturalHeight||Number(img.height);
 if(!w||!h||!r.width||!r.height)return r;
 const scale=Math.min(r.width/w,r.height/h),width=w*scale,height=h*scale;
 return {left:r.left+(r.width-width)/2,top:r.top+(r.height-height)/2,width,height,right:r.left+(r.width+width)/2,bottom:r.top+(r.height+height)/2};
}
export function captureArt(img){
 if(reduced.matches||!img?.complete||!img.naturalWidth||img.style.opacity==='0')return null;
 const rect=imageRect(img);
 if(rect.width<12||rect.height<12||rect.bottom<0||rect.top>innerHeight||rect.right<0||rect.left>innerWidth)return null;
 return {source:img,rect,src:img.currentSrc||img.src};
}
export function flyArt(snapshot,target){
 if(!snapshot||!target||reduced.matches||!target.animate)return;
 cleanupFlight();
 const {source,rect,src}=snapshot,end=imageRect(target);
 if(end.width<12||end.height<12||end.bottom<0||end.top>innerHeight||end.right<0||end.left>innerWidth||(target.currentSrc||target.src)!==src)return;
 if(Math.abs(Math.log((rect.width/rect.height)/(end.width/end.height)))>.025)return;
 const ghost=document.createElement('img');ghost.src=src;ghost.alt='';ghost.setAttribute('aria-hidden','true');
 Object.assign(ghost.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',objectFit:'contain',transformOrigin:'top left',zIndex:'8',pointerEvents:'none',margin:'0'});
 const f={ghost,source,target,sourceOpacity:source.style.opacity,targetOpacity:target.style.opacity,anim:null};flight=f;
 cancelEffect(source);cancelEffect(target);
 source.style.opacity='0';target.style.opacity='0';document.body.append(ghost);
 f.anim=ghost.animate([{transform:'translate(0,0) scale(1)'},{transform:`translate(${end.left-rect.left}px,${end.top-rect.top}px) scale(${end.width/rect.width})`}],{duration:timing.art,easing:timing.ease,fill:'both'});
 f.anim.onfinish=()=>{if(flight===f)cleanupFlight()};
}
export function cancelEffect(node){const a=effects.get(node);if(a){effects.delete(node);a.cancel()}}
export function revealElement(node,{duration=timing.reveal,from=.65,y=4,delay=0}={}){
 cancelEffect(node);
 if(!node||node.hidden||document.hidden||reduced.matches||!node.animate)return;
 const anim=node.animate([{opacity:from,transform:`translateY(${y}px)`},{opacity:1,transform:'none'}],{duration,delay:Math.max(0,Math.min(80,delay)),easing:timing.ease,fill:'backwards'});
 effects.set(node,anim);
 anim.onfinish=()=>{if(effects.get(node)===anim)effects.delete(node)};
 return anim;
}
// One reveal per work+asset, only when it has actually loaded and is visible.
// Nothing depends on the reveal finishing; images stay usable when JS/motion is disabled.
const artObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const e of entries){const item=observedArt.get(e.target);if(!item)continue;item.visible=e.isIntersecting;maybeRevealArt(e.target,item)}
},{threshold:.08}):null;
function maybeRevealArt(img,item){
 if(!item||!img.isConnected||!item.visible||!img.complete||!img.naturalWidth||document.hidden)return;
 if(!seenArt.has(item.key)){
  seenArt.add(item.key);
  if(seenArt.size>3000)seenArt.delete(seenArt.values().next().value);
  revealElement(img,{duration:timing.reveal,from:.58,y:4,delay:item.delay});
 }
 unwatchArt(img,{cancel:false});
}
export function watchArt(img,key,delay=0){
 if(!img||seenArt.has(key))return;
 unwatchArt(img);
 const item={key,delay,visible:false,loaded:null,failed:null};
 item.loaded=()=>{if(!artObserver){const r=img.getBoundingClientRect();item.visible=r.bottom>0&&r.top<innerHeight}maybeRevealArt(img,item)};
 item.failed=()=>unwatchArt(img);
 observedArt.set(img,item);img.addEventListener('load',item.loaded);img.addEventListener('error',item.failed);
 if(artObserver)artObserver.observe(img);else item.loaded();
}
export function unwatchArt(img,{cancel=true}={}){
 if(!img)return;
 const item=observedArt.get(img);
 if(item){artObserver?.unobserve(img);img.removeEventListener('load',item.loaded);img.removeEventListener('error',item.failed);observedArt.delete(img)}
 if(cancel)cancelEffect(img);
}
// Reflow keeps surviving tiles spatially connected. Translation is separate
// from the hover transform, and the measurement is batched at the boundaries.
export function captureGrid(grid){
 const positions=new Map();
 if(!grid||reduced.matches||document.hidden)return positions;
 for(const tile of grid.children){
  const r=tile.getBoundingClientRect();
  if(r.width&&r.height&&r.bottom>0&&r.top<innerHeight)positions.set(tile,r);
 }
 return positions;
}
export function moveGrid(grid,positions){
 if(!positions?.size||reduced.matches||document.hidden)return;
 const moves=[];
 for(const [node,before] of positions){
  if(node.parentNode!==grid||!node.animate)continue;
  cancelEffect(node);
  const after=node.getBoundingClientRect(),x=before.left-after.left,y=before.top-after.top;
  if(after.bottom<=0||after.top>=innerHeight||Math.hypot(x,y)<1||Math.abs(y)>innerHeight*.8)continue;
  moves.push({node,x,y});
 }
 for(const {node,x,y} of moves.slice(0,20)){
  const a=node.animate([{translate:x+'px '+y+'px'},{translate:'0px 0px'}],{duration:280,easing:timing.ease});
  effects.set(node,a);a.onfinish=()=>{if(effects.get(node)===a)effects.delete(node)};
 }
}
function finishPanel(node,record){
 if(panels.get(node)!==record)return;
 panels.delete(node);record.anim?.cancel();
 node.style.height=record.height;node.style.overflow=record.overflow;node.style.opacity=record.opacity;
 node.hidden=!record.open;node.inert=!record.open;record.done?.();
}
export function settlePanels(){for(const [node,r] of [...panels])finishPanel(node,r)}
// Height is measured at transition boundaries, not on animation frames. Reversals
// start from the currently rendered height; the logical open state is immediate.
export function panelOpen(node,open,{motion=true,done}={}){
 if(!node)return;
 const prior=panels.get(node),wasOpen=node.dataset.panelOpen==='true'||node.dataset.panelOpen===undefined&&!node.hidden;
 if(wasOpen===open&&!prior){node.dataset.panelOpen=String(open);node.inert=!open;node.hidden=!open;done?.();return}
 const startH=node.hidden?0:node.getBoundingClientRect().height,startOpacity=node.hidden?0:Number(getComputedStyle(node).opacity);
 const original=prior?{height:prior.height,overflow:prior.overflow,opacity:prior.opacity}:{height:node.style.height,overflow:node.style.overflow,opacity:node.style.opacity};
 if(prior){panels.delete(node);prior.anim?.cancel()}
 node.style.height=original.height;node.style.overflow=original.overflow;node.style.opacity=original.opacity;
 node.dataset.panelOpen=String(open);node.hidden=false;node.inert=!open;
 const endH=open?node.getBoundingClientRect().height:0;
 const record={...original,open,done,anim:null};panels.set(node,record);
 if(!motion||reduced.matches||document.hidden||!node.animate||Math.abs(startH-endH)<1){finishPanel(node,record);return}
 node.style.overflow='clip';
 record.anim=node.animate([{height:startH+'px',opacity:Number.isFinite(startOpacity)?startOpacity:1},{height:endH+'px',opacity:open?1:0}],{duration:open?timing.disclosure:190,easing:timing.ease,fill:'both'});
 record.anim.onfinish=()=>finishPanel(node,record);
}
export function bindDisclosure(details){
 const summary=details?.querySelector(':scope > summary'),body=details?.querySelector(':scope > .disclosure-body');
 if(!summary||!body)return;
 function synchronize(){const open=details.open;body.hidden=!open;body.inert=!open;body.dataset.panelOpen=String(open);summary.setAttribute('aria-expanded',String(open))}
 synchronize();
 details.addEventListener('toggle',()=>{
  const running=panels.get(body);
  if(running){
   if(!details.open&&running.open){panels.delete(body);running.anim?.cancel();body.style.height=running.height;body.style.overflow=running.overflow;body.style.opacity=running.opacity;synchronize()}
   return
  }
  synchronize()
 });
 summary.addEventListener('click',e=>{
  if(reduced.matches||!body.animate)return;
  e.preventDefault();
  const open=summary.getAttribute('aria-expanded')!=='true';
  summary.setAttribute('aria-expanded',String(open));
  if(open){details.open=true;panelOpen(body,true,{done:()=>{if(body.dataset.panelOpen==='true')details.open=true}})}
  else panelOpen(body,false,{done:()=>{if(body.dataset.panelOpen==='false')details.open=false}});
 });
}
function clearSheet(host){const e=sheetEffects.get(host);if(!e)return;sheetEffects.delete(host);e.enter?.cancel();e.height?.cancel();e.ghost?.remove()}
export function snapshotSheet(host){
 if(!host||!host.closest('dialog[open]')||reduced.matches||!host.animate)return null;
 clearSheet(host);
 const r=host.getBoundingClientRect(),child=[...host.children].find(n=>!n.hidden&&getComputedStyle(n).display!=='none');
 if(!r.height||!child)return null;
 const cr=child.getBoundingClientRect(),ghost=child.cloneNode(true);
 ghost.removeAttribute('id');ghost.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
 ghost.inert=true;ghost.setAttribute('aria-hidden','true');ghost.classList.add('sheet-ghost');
 Object.assign(ghost.style,{position:'absolute',top:(cr.top-r.top)+'px',left:(cr.left-r.left)+'px',width:cr.width+'px',height:cr.height+'px',overflow:'hidden',pointerEvents:'none',margin:'0',zIndex:'2'});
 // Clone is purely visual; disabled hidden fields cannot receive focus or post forms.
 ghost.querySelectorAll('input,textarea,select,button').forEach(n=>{n.disabled=true;n.removeAttribute('name')});
 return {oldH:r.height,ghost};
}
export function changeSheet(host,snapshot,direction=1){
 if(!snapshot||!host||reduced.matches)return;
 const child=[...host.children].find(n=>!n.hidden&&getComputedStyle(n).display!=='none'),nextH=host.getBoundingClientRect().height;
 if(!child||!nextH)return;
 const e={ghost:snapshot.ghost,enter:null,height:null};sheetEffects.set(host,e);host.append(e.ghost);
 const easing='cubic-bezier(.25,.72,.23,1)';
 e.ghost.animate([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:`translateX(${-direction*9}px)`}],{duration:182,easing}).onfinish=()=>e.ghost.remove();
 e.enter=child.animate([{opacity:0,transform:`translateX(${direction*9}px)`},{opacity:1,transform:'none'}],{duration:timing.sheetContent,easing});
 if(Math.abs(nextH-snapshot.oldH)>4)e.height=host.animate([{height:snapshot.oldH+'px'},{height:nextH+'px'}],{duration:timing.sheetHeight,easing});
 const end=e.height||e.enter;end.onfinish=()=>{if(sheetEffects.get(host)===e)clearSheet(host)};
}
export function resetSheet(host){clearSheet(host)}
function stopAll(){settleScene();cleanupFlight();settlePanels();for(const node of [...effects.keys()])cancelEffect(node);for(const h of document.querySelectorAll('.review-stage'))clearSheet(h)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll()});
reduced.addEventListener('change',()=>{if(reduced.matches)stopAll()});
window.addEventListener('pagehide',stopAll);

// Compact action sheets reveal only their visible choices, in one short bounded
// sequence. Closing or switching cancels these visual effects, never the action.
export function cancelDialogRows(root){
 if(!root?.querySelectorAll)return;
 for(const row of root.querySelectorAll('[data-reveal-row]'))cancelEffect(row)
}
export function revealDialogRows(root){
 if(!root?.querySelectorAll)return;
 cancelDialogRows(root);
 const rows=[...root.querySelectorAll('[data-reveal-row]')].filter(row=>!row.closest('[hidden]')&&row.getClientRects().length);
 rows.slice(0,8).forEach((row,index)=>revealElement(row,{duration:240,from:.45,y:5,delay:Math.min(index*24,72)}))
}
