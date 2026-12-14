import {MOTION} from '../gallery-core.mjs';
import {gallerySource} from './image-loader.mjs';
// A browser-animated gallery example using genuine catalogue artwork.
export function mountGalleryGuide({dialog,reduced,canOpen,onOpen,onClose,getLanguage}){
 const panel=dialog.querySelector('.guide-panel'),demo=dialog.querySelector('.guide-demo-art'),play=dialog.querySelector('#guide-play');
 const touch=matchMedia('(hover: none) and (pointer: coarse)');
 const seenKey='besuden-gallery-guide-v2';let works=[],timer=0,shown=false,closing=false,animation=null,playing=!reduced.matches;
 function seen(){try{return localStorage.getItem(seenKey)==='1';}catch{return shown;}}
 function remember(){shown=true;try{localStorage.setItem(seenKey,'1');}catch{}}
 function syncDevice(){dialog.dataset.device=touch.matches?'touch':'mouse';}
 function syncPlay(){dialog.dataset.playing=String(playing);play.setAttribute('aria-pressed',String(!playing));play.querySelector('span').textContent=playing?'Pause':(getLanguage()==='en'?'Play':'Abspielen');play.setAttribute('aria-label',playing?(getLanguage()==='en'?'Pause example':'Beispiel pausieren'):(getLanguage()==='en'?'Play example':'Beispiel abspielen'));}
 function fillDemo(){if(demo.children.length||!works.length)return;for(const w of works.slice(0,9)){const img=document.createElement('img');img.alt='';img.src=gallerySource(w,180);img.width=w.width;img.height=w.height;img.decoding='async';img.draggable=false;demo.append(img);}}
 function open({manual=false}={}){
  clearTimeout(timer);timer=0;if(dialog.open||(!manual&&seen())||!canOpen())return false;
  syncDevice();fillDemo();closing=false;playing=!reduced.matches;syncPlay();onOpen?.();dialog.showModal();
  if(!reduced.matches&&panel.animate)animation=panel.animate([{opacity:0,transform:'translate3d(0,16px,0)'},{opacity:1,transform:'none'}],{duration:1050,easing:MOTION.ease});
  dialog.querySelector('#guide-dismiss')?.focus({preventScroll:true});return true;
 }
 function schedule(){if(timer||seen()||dialog.open)return;timer=setTimeout(()=>{timer=0;open();},600);}
 function close(){if(!dialog.open||closing)return;closing=true;remember();animation?.cancel();
  if(!reduced.matches&&panel.animate){animation=panel.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translate3d(0,8px,0)'}],{duration:MOTION.panelExit,easing:MOTION.ease,fill:'forwards'});animation.finished.then(()=>dialog.close(),()=>dialog.close());}else dialog.close();
 }
 dialog.addEventListener('close',()=>{animation?.cancel();animation=null;closing=false;playing=false;syncPlay();onClose?.();});
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
 dialog.querySelector('#guide-dismiss').addEventListener('click',close);dialog.querySelector('#guide-close').addEventListener('click',close);
 play.addEventListener('click',()=>{playing=!playing;syncPlay();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){playing=false;syncPlay();}});touch.addEventListener?.('change',syncDevice);reduced.addEventListener?.('change',e=>{if(e.matches){playing=false;syncPlay();}});
 syncDevice();syncPlay();
 return {open,close,schedule,setWorks(list){works=list;},setLanguage:syncPlay};
}
