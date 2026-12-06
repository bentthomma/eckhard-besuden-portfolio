import {INTRO,elapsedAt,entryOffset} from './intro-clock.mjs';
import {geometry} from './world-layout.mjs';
import {identityDiameter} from './packed-world.mjs';
import {titleFrontFrames} from './title-front.mjs';
const root=document.documentElement;
let started=null,timelineStart=null,finished=false,finishWorld=null,endTimer=null;
const wordmarkAnimations=new WeakMap(),artAnimations=new WeakMap();
let organicFront=false;
export const previewEnabled=()=>root.classList.contains('canvas-preview');
export function previewWordmark(){
 const h=document.createElement('h1');h.className='preview-wordmark';
 if(root.classList.contains('reference-wordmark')){const img=document.createElement('img');img.src='/lab/wordmark-selected.png';img.alt='Eckhard Besuden';img.width=440;img.height=223;img.decoding='async';h.append(img);}
 else{h.classList.add('temporary-wordmark');h.textContent='Eckhard Besuden';}
 return h;
}
export function preparePreviewIdentity(el){
 if(!previewEnabled()||!el)return;
 const copy=el.querySelector('.module-copy');if(copy&&!copy.querySelector('.preview-wordmark'))copy.replaceChildren(previewWordmark());
 el.setAttribute('aria-label','Eckhard Besuden');
 syncPreviewElement(el);alignWordmark(el);
}
export function syncPreviewElement(el,col=0,row=0){
 if(!previewEnabled()||started===null||!el)return;
 el.style.setProperty('--motion-elapsed',elapsedAt(started,performance.now())+'ms');
 el.style.setProperty('--motion-offset',entryOffset(col,row)+'ms');
}
export function alignWordmark(el){
 if(!previewEnabled()||finished||started===null)return;
 const h=el?.querySelector('.preview-wordmark');if(!h?.animate||timelineStart===null)return;
 const previous=wordmarkAnimations.get(h);if(previous)previous.cancel();
 const a=h.animate([{opacity:0},{opacity:1}],{delay:INTRO.wordmark.start,duration:INTRO.wordmark.duration,easing:'ease-in-out',fill:'both'});
 a.startTime=timelineStart;wordmarkAnimations.set(h,a);
}
// Every visible tile receives the same title-centred world contour and shared clock.
// No per-tile centre reveal, no per-tile time offset and no image movement.
export function alignArtwork(el,box,g){
 if(!previewEnabled()||finished||!root.classList.contains('title-front')||timelineStart===null||!el?.animate)return;
 const previous=artAnimations.get(el);if(previous)previous.cancel();
 const a=el.animate(titleFrontFrames(box,g,organicFront),{delay:INTRO.art.start,duration:INTRO.art.duration+INTRO.stagger,easing:'cubic-bezier(.42,0,.28,1)',fill:'both'});
 a.startTime=timelineStart;artAnimations.set(el,a);
}
function dimensions(){
 const g=geometry(window.innerWidth,window.innerHeight),pad=Math.max(6,Math.min(18,window.innerWidth*.012));
 // Match the central width of the justified exhibition layout.
 const introWidth=identityDiameter(g);
 const veil=document.getElementById('canvas-veil'),cut=document.getElementById('canvas-cutout');
 if(veil&&cut){const w=g.w,h=g.h,cx=w/2,cy=h/2,r=Math.hypot(cx,cy)*1.12;veil.setAttribute('viewBox',`0 0 ${w} ${h}`);for(const n of veil.querySelectorAll('rect,mask')){n.setAttribute('width',w);n.setAttribute('height',h);}cut.setAttribute('d',`M ${cx} ${cy-r} a ${r} ${r} 0 1 1 0 ${2*r} a ${r} ${r} 0 1 1 0 ${-2*r} Z`);}
 root.style.setProperty('--preview-identity-w',Math.max(1,introWidth-pad*2)+'px');
 root.style.setProperty('--preview-identity-h',Math.max(1,introWidth-pad*2)+'px');
}
export function finishPreview(){
 if(!previewEnabled()||finished)return;
 finished=true;clearTimeout(endTimer);root.classList.add('canvas-complete');document.querySelectorAll('.preview-wordmark').forEach(h=>wordmarkAnimations.get(h)?.cancel());document.querySelectorAll('.world-art').forEach(el=>artAnimations.get(el)?.cancel());
 document.getElementById('canvas-veil')?.remove();
 finishWorld?.();
 for(const name of ['pointerdown','wheel','keydown','touchstart'])window.removeEventListener(name,interrupt,true);
}
function interrupt(){finishPreview();}
export function installMotionPreview({onFinish,reduced}){
 if(!previewEnabled())return;
 finishWorld=onFinish;dimensions();window.addEventListener('resize',dimensions,{passive:true});
 started=performance.now();timelineStart=document.timeline?.currentTime??null;root.style.setProperty('--motion-elapsed','0ms');
 for(const [name,phase] of Object.entries(INTRO)){if(typeof phase==='object'){root.style.setProperty('--intro-'+name+'-start',phase.start+'ms');root.style.setProperty('--intro-'+name+'-duration',phase.duration+'ms');}}
 preparePreviewIdentity(document.getElementById('initial-identity'));
 if(reduced.matches||timelineStart===null||!Element.prototype.animate||!CSS.supports('clip-path','polygon(0% 0%,100% 0%,100% 100%,0% 100%)')){finishPreview();return;}
 organicFront=false; // One truly circular expanding radius in world pixels.
 if(CSS.supports('clip-path','circle(1px at 0px 0px)'))root.classList.add('title-front');
 root.classList.add('canvas-running');
 for(const name of ['pointerdown','wheel','keydown','touchstart'])window.addEventListener(name,interrupt,{capture:true,passive:true,once:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finishPreview();});
 reduced.addEventListener?.('change',e=>{if(e.matches)finishPreview();});
 endTimer=setTimeout(finishPreview,INTRO.end);
}
