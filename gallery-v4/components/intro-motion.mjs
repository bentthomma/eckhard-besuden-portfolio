import {MOTION} from '../gallery-core.mjs';
import {INTRO,elapsedAt,entryOffset,IDENTITY_EASE,identityRevealPhase,identityFrames,ART_REVEAL_EASE} from './intro-clock.mjs';
import {geometry} from './world-layout.mjs';
import {identitySize} from './packed-world.mjs';
import {PAINT_MASK_URL,PAINT_FLOW_EASE,paintFrontGeometry,paintFrontFrames} from './paint-mask.mjs';
const root=document.documentElement;
let started=null,timelineStart=null,finished=false,finishWorld=null,endTimer=null;
const wordmarkAnimations=new WeakMap();
let frontAnimation=null,frontTarget=null,frontEnd=null,frontGeometry=null;
export const previewEnabled=()=>root.classList.contains('canvas-preview');
export function previewWordmark(){
 const h=document.createElement('h1');h.className='preview-wordmark';
 if(root.classList.contains('reference-wordmark')){const img=document.createElement('img');img.src='/lab/wordmark-selected.png';img.alt='Eckhard Besuden';img.width=440;img.height=223;img.decoding='async';h.append(img);}
 else{h.classList.add('temporary-wordmark');for(const line of ['Eckhard','Besuden']){const span=document.createElement('span');span.textContent=line;h.append(span);}h.setAttribute('aria-label','Eckhard Besuden');}
 return h;
}
export function preparePreviewIdentity(el){
 if(!previewEnabled()||!el)return;
 const copy=el.querySelector('.module-copy'),current=copy?.querySelector('.preview-wordmark'),reference=root.classList.contains('reference-wordmark');
 if(copy&&(!current||reference!==Boolean(current.querySelector('img')))){const old=copy.querySelector('h1');if(old)old.replaceWith(previewWordmark());else copy.prepend(previewWordmark());}
 el.setAttribute('aria-label','Eckhard Besuden');
 syncPreviewElement(el);alignWordmark(el);
}
export function syncPreviewElement(el,col=0,row=0){
 if(!previewEnabled()||started===null||!el)return;
 el.style.setProperty('--motion-elapsed',elapsedAt(started,performance.now())+'ms');
 el.style.setProperty('--motion-offset',entryOffset(col,row)+'ms');
}
function identityParts(el){
 const copy=el?.querySelector('.module-copy');if(!copy)return [];
 const title=copy.querySelector('.preview-wordmark'),names=title?[...title.querySelectorAll(':scope > span, :scope > img')]:[];
 const medium=copy.querySelector('.module-eyebrow'),descriptions=[...copy.querySelectorAll('.module-line')];
 return [...names.map((node,i)=>({node,...identityRevealPhase('name',i)})),...(medium?[{node:medium,...identityRevealPhase('medium')}]:[]),...descriptions.map((node,i)=>({node,...identityRevealPhase('description',i)}))];
}
export function alignWordmark(el){
 if(!previewEnabled()||finished||started===null||timelineStart===null)return;
 for(const {node,start,duration,travel} of identityParts(el)){
  if(!node.animate||wordmarkAnimations.has(node))continue;
  const a=node.animate(identityFrames(travel),{delay:start,duration,easing:IDENTITY_EASE,fill:'both'});
  a.startTime=timelineStart;wordmarkAnimations.set(node,a);
 }
}
// One descending pigment field covers the stationary artwork surface only.
export function alignArtworkFront(el,g){
 if(!previewEnabled()||finished||timelineStart===null||!el?.animate)return;
 frontAnimation?.cancel();
 frontGeometry=g;
 const pigment=paintFrontGeometry(g);el.style.setProperty('--paint-mask-height',pigment.height+'px');el.style.setProperty('--paint-mask-start',pigment.start+'px');
 const frames=root.classList.contains('paint-title-front')?paintFrontFrames(g):[{opacity:0},{opacity:1}];
 frontTarget=el;frontEnd=frames.at(-1);
 frontAnimation=el.animate(frames,{delay:INTRO.art.start,duration:INTRO.art.duration+INTRO.stagger,easing:root.classList.contains('paint-title-front')?PAINT_FLOW_EASE:ART_REVEAL_EASE,fill:'both'});
 frontAnimation.startTime=timelineStart;
}
function dimensions(){
 const g=geometry(window.innerWidth,window.innerHeight),pad=Math.max(6,Math.min(18,window.innerWidth*.012));
 // Match the central width of the justified exhibition layout.
 const {width:introWidth,height:introHeight}=identitySize(g);
 const wave=document.getElementById('canvas-cutout');if(wave)wave.style.setProperty('--wave-diameter',Math.ceil(Math.hypot(g.w,g.h)*1.18)+'px');
 root.style.setProperty('--preview-identity-w',Math.max(1,introWidth-pad*2)+'px');
 root.style.setProperty('--preview-identity-h',Math.max(1,introHeight-pad*2)+'px');
}
export function finishPreview({settle=false}={}){
 if(!previewEnabled()||finished)return;
 const parts=[...document.querySelectorAll('.world-intro')].flatMap(identityParts);
 const snapshots=settle&&!matchMedia('(prefers-reduced-motion: reduce)').matches?parts.map(({node})=>{const style=getComputedStyle(node);return {node,opacity:Number(style.opacity),transform:style.transform==='none'?'translate3d(0,0,0)':style.transform};}):[];
 // Capture the mask's real position before releasing the intro. A click or
 // scroll may shorten the reveal, but must not instantly expose the wall.
 const animateSettle=settle&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const wall=animateSettle&&frontTarget?.isConnected&&frontAnimation?frontTarget:null;
 const soft=Boolean(wall&&frontEnd?.maskPosition);
 const from=wall?(soft?{maskPosition:getComputedStyle(wall).maskPosition}:{opacity:Number(getComputedStyle(wall).opacity)}):null;
 if(soft)wall.classList.add('front-settling');
 finished=true;clearTimeout(endTimer);root.classList.add('canvas-complete');for(const {node} of parts)wordmarkAnimations.get(node)?.cancel();frontAnimation?.cancel();frontAnimation=null;
 if(wall&&from&&frontEnd&&wall.animate){
  const release=wall.animate([from,frontEnd],{duration:MOTION.settle,easing:MOTION.ease,fill:'both'});
  const clear=()=>{wall.classList.remove('front-settling');release.cancel();};
  release.finished.then(clear,clear);
 }
 frontTarget=null;frontEnd=null;frontGeometry=null;
 // Interruptible text: finish from the current visual state, without an opacity snap.
 for(const {node,opacity,transform} of snapshots){if(opacity<.999&&node.animate)node.animate([{opacity,transform},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:MOTION.settle,easing:MOTION.ease});}
 document.getElementById('canvas-veil')?.remove();
 finishWorld?.();
 for(const name of ['pointerdown','wheel','keydown','touchstart'])window.removeEventListener(name,interrupt,true);
}
function interrupt(e){if(e?.type==='keydown'&&['Shift','Alt','Control','Meta','CapsLock'].includes(e.key))return;finishPreview({settle:true});}
export function installMotionPreview({onFinish,reduced}){
 if(!previewEnabled())return;
 finishWorld=onFinish;dimensions();window.addEventListener('resize',dimensions,{passive:true});
 started=performance.now();timelineStart=document.timeline?.currentTime??null;root.style.setProperty('--motion-elapsed','0ms');
 for(const [name,phase] of Object.entries(INTRO)){if(typeof phase==='object'){root.style.setProperty('--intro-'+name+'-start',phase.start+'ms');root.style.setProperty('--intro-'+name+'-duration',phase.duration+'ms');}}
 preparePreviewIdentity(document.getElementById('initial-identity'));
 if(reduced.matches||timelineStart===null||!Element.prototype.animate){finishPreview();return;}
 // The local, preloaded alpha texture is static; unsupported/failed mask loads use a soft dissolve.
 if(CSS.supports('mask-image',`url("${PAINT_MASK_URL}")`)&&CSS.supports('mask-position','50% -100px')){
  root.classList.add('paint-title-front');const mask=new Image();mask.onerror=()=>{if(finished)return;root.classList.remove('paint-title-front');if(frontTarget&&frontGeometry)alignArtworkFront(frontTarget,frontGeometry);};mask.src=PAINT_MASK_URL;
 }
 root.classList.add('canvas-running');
 // Remove the full-screen black mask as soon as its own phase is over.
 document.getElementById('canvas-cutout')?.addEventListener('animationend',()=>document.getElementById('canvas-veil')?.remove(),{once:true});
 for(const name of ['pointerdown','wheel','keydown','touchstart'])window.addEventListener(name,interrupt,{capture:true,passive:true,once:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finishPreview();});
 reduced.addEventListener?.('change',e=>{if(e.matches)finishPreview();});
 endTimer=setTimeout(finishPreview,INTRO.end);
}
