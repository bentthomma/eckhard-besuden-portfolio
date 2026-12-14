import {MOTION} from '../gallery-core.mjs';
import {INTRO,elapsedAt,entryOffset,IDENTITY_EASE,identityRevealPhase,identityFrames,ART_REVEAL_EASE} from './intro-clock.mjs';
import {geometry} from './world-layout.mjs';
import {identitySize} from './packed-world.mjs';
import {mountSplashReveal} from './paint-splats.mjs';
const root=document.documentElement;
let started=null,timelineStart=null,finished=false,finishWorld=null,endTimer=null,languageTimer=0,languageAnimation=null;
const wordmarkAnimations=new WeakMap();
let frontAnimation=null,frontTarget=null,frontEffect=null;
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
 // The name switches contrast in the overlay; it is never animated a second time.
 const medium=copy.querySelector('.module-eyebrow'),descriptions=[...copy.querySelectorAll('.module-line')];
 return [...(medium?[{node:medium,...identityRevealPhase('medium')}]:[]),...descriptions.map((node,i)=>({node,...identityRevealPhase('description',i)}))];
}
export function alignWordmark(el){
 if(!previewEnabled()||finished||started===null||timelineStart===null)return;
 for(const {node,start,duration,travel} of identityParts(el)){
  if(!node.animate||wordmarkAnimations.has(node))continue;
  const a=node.animate(identityFrames(travel),{delay:start,duration,easing:IDENTITY_EASE,fill:'both'});
  a.startTime=timelineStart;wordmarkAnimations.set(node,a);
 }
}
// A single transparent paper surface reveals the stationary paintings.
export function alignArtworkFront(el,g){
 if(!previewEnabled()||finished||started===null)return;
 frontAnimation?.cancel();frontAnimation=null;frontEffect?.dispose();frontEffect=null;frontTarget=el;
 try{frontEffect=mountSplashReveal(el,g,{elapsed:()=>performance.now()-started,start:INTRO.art.start,duration:INTRO.art.duration+INTRO.stagger});}catch(error){console.warn('Splat reveal unavailable; using dissolve',error);}
 if(frontEffect)return;
 if(el.animate&&timelineStart!==null){frontAnimation=el.animate([{opacity:0},{opacity:1}],{delay:INTRO.art.start,duration:INTRO.art.duration+INTRO.stagger,easing:ART_REVEAL_EASE,fill:'both'});frontAnimation.startTime=timelineStart;}
 else el.classList.add('paint-splats-active');
}
function dimensions(){
 const g=geometry(window.innerWidth,window.innerHeight),pad=Math.max(6,Math.min(18,window.innerWidth*.012));
 // Match the central width of the justified exhibition layout.
 const {width:introWidth,height:introHeight}=identitySize(g);
 const wave=document.getElementById('canvas-cutout');if(wave)wave.style.setProperty('--wave-diameter',Math.ceil(Math.hypot(g.w,g.h)*1.18)+'px');
 root.style.setProperty('--preview-identity-w',Math.max(1,introWidth-pad*2)+'px');
 root.style.setProperty('--preview-identity-h',Math.max(1,introHeight-pad*2)+'px');
}
export function finishPreview({settle=false,skipGuide=false}={}){
 if(!previewEnabled()||finished)return;
 const parts=[...document.querySelectorAll('#initial-identity,.spatial-plane .world-intro')].flatMap(identityParts);
 const snapshots=settle&&!matchMedia('(prefers-reduced-motion: reduce)').matches?parts.map(({node})=>{const style=getComputedStyle(node);return {node,opacity:Number(style.opacity),transform:style.transform==='none'?'translate3d(0,0,0)':style.transform};}):[];
 const animateSettle=settle&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const fallback=animateSettle&&!frontEffect&&frontTarget?.isConnected&&frontAnimation?{el:frontTarget,opacity:Number(getComputedStyle(frontTarget).opacity)}:null;
 finished=true;clearTimeout(endTimer);clearTimeout(languageTimer);languageTimer=0;languageAnimation?.cancel();languageAnimation=null;const language=document.getElementById('language');root.classList.add('language-revealed');if(language)language.hidden=false;root.classList.add('canvas-complete');
 for(const {node} of parts)wordmarkAnimations.get(node)?.cancel();
 frontEffect?.dispose({settle:animateSettle});frontEffect=null;frontAnimation?.cancel();frontAnimation=null;
 if(fallback?.el.animate)fallback.el.animate([{opacity:fallback.opacity},{opacity:1}],{duration:MOTION.settle,easing:MOTION.ease});
 frontTarget=null;
 // Interruptible text: finish from the current visual state, without an opacity snap.
 for(const {node,opacity,transform} of snapshots){if(opacity<.999&&node.animate)node.animate([{opacity,transform},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:MOTION.settle,easing:MOTION.ease});}
 document.getElementById('canvas-veil')?.remove();root.classList.remove('intro-boot');
 finishWorld?.({skipGuide});
 for(const name of ['pointerdown','wheel','keydown','touchstart'])window.removeEventListener(name,interrupt,true);
}
function interrupt(e){if(e?.target?.closest?.('#language'))return;if(e?.type==='keydown'&&['Shift','Alt','Control','Meta','CapsLock'].includes(e.key))return;finishPreview({settle:true,skipGuide:true});}
export function installMotionPreview({onFinish,reduced}){
 if(!previewEnabled())return;
 finishWorld=onFinish;dimensions();window.addEventListener('resize',dimensions,{passive:true});
 started=performance.now();timelineStart=document.timeline?.currentTime??null;root.style.setProperty('--motion-elapsed','0ms');
 for(const [name,phase] of Object.entries(INTRO)){if(typeof phase==='object'){root.style.setProperty('--intro-'+name+'-start',phase.start+'ms');root.style.setProperty('--intro-'+name+'-duration',phase.duration+'ms');}}
 preparePreviewIdentity(document.getElementById('initial-identity'));
 if(root.classList.contains('reference-wordmark')){const dark=document.querySelector('.dark-intro .preview-wordmark');if(dark)dark.replaceWith(previewWordmark());}
 if(reduced.matches||timelineStart===null||!Element.prototype.animate){finishPreview();return;}
 const language=document.getElementById('language');
 if(language){
  language.hidden=true;
  const revealLanguage=()=>{
   languageTimer=0;if(finished||!language.isConnected)return;root.classList.add('language-revealed');language.hidden=false;
   languageAnimation=language.animate([{opacity:0,transform:'translate3d(0,5px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],{delay:INTRO.language.start,duration:INTRO.language.duration,easing:MOTION.ease,fill:'both'});
   languageAnimation.startTime=timelineStart;
  };
  languageTimer=setTimeout(revealLanguage,Math.max(0,INTRO.language.start-(performance.now()-started)));
 }
 root.classList.add('canvas-running');
 // Remove the full-screen black mask as soon as its own phase is over.
 document.getElementById('canvas-cutout')?.addEventListener('animationend',()=>{document.getElementById('canvas-veil')?.remove();root.classList.remove('intro-boot');},{once:true});
 for(const name of ['pointerdown','wheel','keydown','touchstart'])window.addEventListener(name,interrupt,{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finishPreview({skipGuide:true});});
 reduced.addEventListener?.('change',e=>{if(e.matches)finishPreview();});
 endTimer=setTimeout(finishPreview,INTRO.end);
}
