
import {INTRO,phaseProgress} from './intro-clock.mjs';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export function frontRadius(width,height,x,y){return Math.hypot(Math.max(x,width-x),Math.max(y,height-y))*1.12+12}
export function revealState(elapsed){return{paper:ease(phaseProgress(INTRO.canvas,elapsed)),title:1,art:ease(clamp((elapsed-INTRO.art.start)/(INTRO.art.duration+INTRO.stagger),0,1)),curtain:1-ease(clamp((elapsed-INTRO.art.start)/230,0,1)),name:1-ease(clamp((elapsed-5200)/600,0,1)),dock:ease(phaseProgress(INTRO.dock,elapsed)),done:elapsed>=INTRO.end}}
export function galleryIntro({stage,uniforms,request,reduced}){
 const root=document.getElementById('gallery-intro'),paper=document.getElementById('intro-paper'),title=document.getElementById('intro-title'),dark=document.getElementById('intro-title-dark'),veil=document.getElementById('intro-veil'),body=document.documentElement;
 let seen=false;try{seen=sessionStorage.getItem('besuden-v3.4-intro')==='1'}catch{}
 let active=!seen&&!reduced.matches,start=null;const events=['pointerdown','keydown','wheel','touchstart'];uniforms.enabled.value=active?1:0;
 function finish(){if(!active)return;active=false;uniforms.enabled.value=0;root.hidden=true;body.classList.remove('gallery-intro-running');body.style.removeProperty('--intro-dock');body.dataset.intro='done';try{sessionStorage.setItem('besuden-v3.4-intro','1')}catch{}for(const event of events)window.removeEventListener(event,finish,true);request()}
 function begin(now){if(!active){body.dataset.intro='done';return}if(start!==null)return;start=now;root.hidden=false;body.classList.add('gallery-intro-running');for(const event of events)window.addEventListener(event,finish,{capture:true,passive:true});frame(now);request()}
 function frame(now){if(!active||start===null)return false;const elapsed=Math.max(0,now-start),v=revealState(elapsed);if(v.done){finish();return false}const bounds=stage.getBoundingClientRect(),name=title.getBoundingClientRect(),x=name.left+name.width/2-bounds.left,y=name.top+name.height/2-bounds.top;
 const width=stage.clientWidth,height=stage.clientHeight,dpr=uniforms.dpr.value;
 uniforms.center.value.set(x*dpr,(height-y)*dpr);uniforms.radius.value=v.art*frontRadius(width,height,x,y)*dpr;uniforms.enabled.value=1;
 paper.style.clipPath='circle('+v.paper*frontRadius(width,height,x,y)+'px at '+x+'px '+y+'px)';veil.style.opacity=String(v.curtain);dark.style.clipPath='circle('+v.paper*frontRadius(width,height,x,y)+'px at 50% 50%)';title.style.opacity=String(v.name);body.style.setProperty('--intro-dock',String(v.dock));body.dataset.intro=elapsed<INTRO.art.start?'title':'art';body.dataset.introProgress=v.art.toFixed(4);return true}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()});reduced.addEventListener('change',()=>{if(reduced.matches)finish()});
 return {begin,frame,finish,get active(){return active}};
}
export function revealMaterial(material,uniforms){
 material.onBeforeCompile=shader=>{
  shader.uniforms.besudenRevealOn=uniforms.enabled;shader.uniforms.besudenRevealOrigin=uniforms.center;shader.uniforms.besudenRevealRadius=uniforms.radius;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float besudenRevealOn;\nuniform vec2 besudenRevealOrigin;\nuniform float besudenRevealRadius;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(besudenRevealOn>0.5){vec2 d=gl_FragCoord.xy-besudenRevealOrigin;float a=atan(d.y,d.x);float r=besudenRevealRadius*(1.0+0.025*sin(3.0*a+0.7)+0.018*cos(5.0*a));if(length(d)>r)discard;}');
 };
 material.customProgramCacheKey=()=> 'besuden-title-front-v34';
 return material;
}
