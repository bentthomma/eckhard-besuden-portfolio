// V9 host transitions and Action Sheet V1-inspired snapshot transitions.
// Animations are visual only; navigation and native dialog state update synchronously.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export const timing=Object.freeze({tab:200,dialogOpen:250,dialogClose:170,sheetOpen:250,sheetClose:170,sheetContent:240,sheetHeight:280,art:320,ease:'cubic-bezier(.22,.78,.25,1)'});
let scene=null,flight=null,sectionSnapshot=null;
const sheetEffects=new WeakMap();
function cleanupFlight(){if(!flight)return;const f=flight;flight=null;f.anim?.cancel();f.ghost.remove();f.source.style.opacity=f.sourceOpacity;f.target.style.opacity=f.targetOpacity}
export function settleScene(){
 if(!scene)return;
 const s=scene;scene=null;s.enter?.cancel();s.exit?.cancel();
 for(const [key,value] of s.previousStyles)s.old.style[key]=value;
 s.old.hidden=true;s.old.inert=true;s.old.setAttribute('aria-hidden','true');
}
export function captureSection(old){
 settleScene();cleanupFlight();
 if(!old||old.hidden||reduced.matches||!old.animate)return null;
 const r=old.getBoundingClientRect();
 return r.width&&r.height?{old,rect:r}:null;
}
export function crossfadeSection(snapshot,next){
 if(!snapshot||!next||snapshot.old===next||reduced.matches)return;
 const {old,rect}=snapshot;
 const styles={position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',maxWidth:'none',margin:'0',zIndex:'1',pointerEvents:'none',overflow:'hidden'};
 const previousStyles=Object.keys(styles).map(k=>[k,old.style[k]]);
 Object.assign(old.style,styles);old.hidden=false;old.inert=true;old.setAttribute('aria-hidden','true');
 const token={old,previousStyles,enter:null,exit:null};scene=token;
 token.exit=old.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-3px)'}],{duration:timing.tab,easing:'cubic-bezier(.25,.55,.3,1)',fill:'both'});
 token.enter=next.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:timing.tab,easing:'cubic-bezier(.25,.55,.3,1)',fill:'both'});
 token.enter.onfinish=()=>{if(scene===token)settleScene()};
}
// A moving image is a short visual layer, never a second interactive artwork or a navigation gate.
export function captureArt(img){
 if(reduced.matches||!img?.complete||!img.naturalWidth)return null;
 const rect=img.getBoundingClientRect();
 if(rect.width<12||rect.height<12||rect.bottom<0||rect.top>innerHeight||rect.right<0||rect.left>innerWidth)return null;
 return {source:img,rect,src:img.currentSrc||img.src};
}
export function flyArt(snapshot,target){
 if(!snapshot||!target||reduced.matches||!target.animate)return;
 cleanupFlight();
 const {source,rect,src}=snapshot,end=target.getBoundingClientRect();
 if(end.width<12||end.height<12||end.bottom<0||end.top>innerHeight||end.right<0||end.left>innerWidth||(target.currentSrc||target.src)!==src)return;
 if(Math.abs(Math.log((rect.width/rect.height)/(end.width/end.height)))>.12)return;
 const ghost=document.createElement('img');ghost.src=src;ghost.alt='';ghost.setAttribute('aria-hidden','true');
 Object.assign(ghost.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',objectFit:'contain',transformOrigin:'top left',zIndex:'31',pointerEvents:'none',margin:'0'});
 const f={ghost,source,target,sourceOpacity:source.style.opacity,targetOpacity:target.style.opacity,anim:null};flight=f;
 source.style.opacity='0';target.style.opacity='0';document.body.append(ghost);
 f.anim=ghost.animate([{transform:'translate(0,0) scale(1,1)'},{transform:`translate(${end.left-rect.left}px,${end.top-rect.top}px) scale(${end.width/rect.width},${end.height/rect.height})`}],{duration:timing.art,easing:timing.ease,fill:'both'});
 f.anim.onfinish=()=>{if(flight===f)cleanupFlight()};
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
function stopAll(){settleScene();cleanupFlight();for(const h of document.querySelectorAll('.review-stage'))clearSheet(h)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll()});
reduced.addEventListener('change',()=>{if(reduced.matches)stopAll()});
window.addEventListener('pagehide',stopAll);
