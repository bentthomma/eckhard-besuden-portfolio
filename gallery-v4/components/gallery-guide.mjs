import {MOTION} from '../gallery-core.mjs';
import {gallerySource} from './image-loader.mjs';
export const GUIDE_STEPS=Object.freeze(['move','zoom','open']);
export const GUIDE_STEP_MS=Object.freeze({move:5600,zoom:4400,open:3500});
// Justify each band from actual source ratios. No empty square frames,
// cropping, invented art or distortion in the miniature wall.
export function guideWallLayout(works){
 const list=works.slice(0,12),W=1000,gap=12,tiles=[];let y=0;
 for(let i=0;i<list.length;i+=4){
  const row=list.slice(i,i+4),ratios=row.map(w=>{const ratio=Number(w.width)/Number(w.height);return Number.isFinite(ratio)&&ratio>0?ratio:1;});
  const height=(W-gap*(row.length-1))/ratios.reduce((a,b)=>a+b,0);let x=0;
  row.forEach((work,j)=>{const width=height*ratios[j];tiles.push({work,x,y,width,height});x+=width+gap;});y+=height+gap;
 }
 const height=Math.max(1,y-gap),ratio=W/height;
 return {width:W,height,ratio,tiles,focus:tiles.reduce((best,t)=>{const distance=q=>Math.hypot((q.x+q.width/2)/W-.5,(q.y+q.height/2)/height-.5);return !best||distance(t)<distance(best)?t:best;},null)};
}
// An interruptible single timer. Pausing preserves the remaining time;
// a hidden tab does not continue the lesson.
export function createGuideSequence({onStep,onPlaying=()=>{},now=()=>performance.now(),setTimer=(f,t)=>setTimeout(f,t),clearTimer=id=>clearTimeout(id)}){
 let step=0,remaining=GUIDE_STEP_MS.move,timer=null,started=0,playing=false,visible=true,opened=false;
 function stopClock(){if(timer!==null){clearTimer(timer);timer=null;remaining=Math.max(0,remaining-(now()-started));}}
 function schedule(){if(!opened||!playing||!visible||timer!==null)return;started=now();timer=setTimer(()=>{timer=null;select((step+1)%GUIDE_STEPS.length);},remaining);}
 function sync(){onPlaying(opened&&playing&&visible);schedule();}
 function select(index){stopClock();step=((index%3)+3)%3;remaining=GUIDE_STEP_MS[GUIDE_STEPS[step]];onStep(GUIDE_STEPS[step],step);sync();}
 return {open(auto=true){stopClock();opened=true;playing=auto;select(0);},select,setPlaying(value){stopClock();playing=Boolean(value);sync();},setVisible(value){stopClock();visible=Boolean(value);sync();},close(){stopClock();opened=false;playing=false;sync();},isPlaying:()=>playing,getStep:()=>GUIDE_STEPS[step]};
}
export function mountGalleryGuide({dialog,reduced,canOpen,onOpen,onClose,getLanguage}){
 const panel=dialog.querySelector('.guide-panel'),demo=dialog.querySelector('.guide-demo-art'),play=dialog.querySelector('#guide-play'),steps=[...dialog.querySelectorAll('[data-guide-step]')],instruction=dialog.querySelector('#guide-instruction'),detail=dialog.querySelector('.guide-demo-detail');
 const touch=matchMedia('(hover: none) and (pointer: coarse)');
 // Keep the once-only state across visual refinements: don't force another
 // modal onto people who have already dismissed the previous guide.
 const seenKey='besuden-gallery-guide-v2';let works=[],focusWork=null,timer=0,shown=false,closing=false,animation=null,disposed=false,lastIntent=-Infinity,manualOpen=false;
 const labels={move:{de:['Ziehen, scrollen oder WASD / Pfeiltasten.','Mit einem Finger wischen.'],en:['Drag, scroll or use WASD / arrow keys.','Swipe with one finger.']},zoom:{de:['Oben links Zoom wählen. Mausrad drehen.','Zwei Finger zusammen- oder auseinanderziehen.'],en:['Select Zoom at the top left. Use the wheel.','Pinch or spread two fingers.']},open:{de:['Ein Gemälde anklicken.','Ein Gemälde antippen.'],en:['Click a painting.','Tap a painting.']}};
 function seen(){if(shown)return true;try{return localStorage.getItem(seenKey)==='1';}catch{return false;}}
 function remember(){shown=true;try{localStorage.setItem(seenKey,'1');}catch{}}
 function syncCopy(){const lang=getLanguage()==='en'?'en':'de';instruction.textContent=labels[sequence.getStep()][lang][touch.matches?1:0];if(focusWork){detail.querySelector('strong').textContent=(lang==='en'&&focusWork.title_en)||focusWork.title_de||'';detail.querySelector('span').textContent=focusWork.year||'';}dialog.querySelector('.guide-demo').setAttribute('aria-label',lang==='en'?'Animated control example':'Animiertes Bedienungsbeispiel');dialog.querySelector('.guide-instructions').setAttribute('aria-label',lang==='en'?'Controls':'Bedienung');}
 function syncDevice(){dialog.dataset.device=touch.matches?'touch':'mouse';syncCopy();}
 function syncPlay(){const playing=sequence.isPlaying(),en=getLanguage()==='en';dialog.dataset.autoplay=String(playing);play.setAttribute('aria-pressed',String(!playing));play.setAttribute('aria-label',playing?(en?'Pause example':'Beispiel pausieren'):(en?'Play example':'Beispiel abspielen'));play.title=play.getAttribute('aria-label');play.disabled=reduced.matches;}
 const sequence=createGuideSequence({onStep(step,index){dialog.dataset.step=step;steps.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.guideStep===step)));dialog.querySelector('#guide-position').textContent=String(index+1).padStart(2,'0')+' / 03';syncCopy();},onPlaying(value){dialog.dataset.playing=String(value);}});
 function fillDemo(){if(demo.children.length||!works.length)return;const layout=guideWallLayout(works);const factor=1.54*Math.max(1,layout.ratio/1.6);demo.style.width=factor*100+'%';demo.style.aspectRatio=String(layout.ratio);
  for(const tile of layout.tiles){const {work:w,x,y,width,height}=tile,img=document.createElement('img');img.alt='';img.src=gallerySource(w,240);img.width=w.width;img.height=w.height;img.decoding='async';img.draggable=false;Object.assign(img.style,{left:x/layout.width*100+'%',top:y/layout.height*100+'%',width:width/layout.width*100+'%',height:height/layout.height*100+'%'});demo.append(img);}
  if(layout.focus){const f=layout.focus;focusWork=f.work;detail.querySelector('img').src=gallerySource(f.work,360);const x=50+((f.x+f.width/2)/layout.width-.5)*factor*100,y=50+((f.y+f.height/2)/layout.height-.5)*factor*1.6/layout.ratio*100;dialog.style.setProperty('--guide-target-x',Math.max(12,Math.min(88,x))+'%');dialog.style.setProperty('--guide-target-y',Math.max(12,Math.min(88,y))+'%');}
 }
 function cancelSchedule(){clearTimeout(timer);timer=0;}
 function open({manual=false}={}){
  cancelSchedule();if(disposed||dialog.open||(!manual&&seen())||!canOpen({manual}))return false;
  fillDemo();syncDevice();delete dialog.dataset.staticPreview;closing=false;manualOpen=manual;onOpen?.();dialog.showModal();sequence.setVisible(!document.hidden);sequence.open(!reduced.matches);syncPlay();
  if(!reduced.matches&&panel.animate)animation=panel.animate([{opacity:0,transform:'translate3d(0,12px,0)'},{opacity:1,transform:'none'}],{duration:950,easing:MOTION.ease});
  // Focus the heading for announcement, not a large primary action ring.
  dialog.querySelector('#guide-title')?.focus({preventScroll:true});return true;
 }
 function schedule(){if(disposed||timer||seen()||dialog.open||performance.now()-lastIntent<1800)return;timer=setTimeout(()=>{timer=0;if(!document.hidden)open();},1680);}
 function close(){if(!dialog.open||closing)return;closing=true;remember();sequence.close();syncPlay();const opacity=Number(getComputedStyle(panel).opacity);animation?.cancel();
  if(!reduced.matches&&panel.animate){animation=panel.animate([{opacity,transform:'none'},{opacity:0,transform:'translate3d(0,6px,0)'}],{duration:MOTION.panelExit,easing:MOTION.ease,fill:'forwards'});animation.finished.then(()=>{if(dialog.open)dialog.close();},()=>{if(dialog.open)dialog.close();});}else dialog.close();
 }
 const events=new AbortController(),opts={signal:events.signal};
 dialog.addEventListener('close',()=>{animation?.cancel();animation=null;closing=false;sequence.close();syncPlay();onClose?.({manual:manualOpen});},opts);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();},opts);
 dialog.addEventListener('click',e=>{if(e.target===dialog)close();},opts);
 dialog.querySelector('#guide-dismiss').addEventListener('click',close,opts);dialog.querySelector('#guide-close').addEventListener('click',close,opts);
 play.addEventListener('click',()=>{const resume=!sequence.isPlaying();if(resume&&dialog.dataset.staticPreview){delete dialog.dataset.staticPreview;sequence.select(GUIDE_STEPS.indexOf(sequence.getStep()));}sequence.setPlaying(resume);syncPlay();},opts);
 steps.forEach((button,index)=>button.addEventListener('click',()=>{if(button.dataset.guideStep===sequence.getStep())return;if(!sequence.isPlaying())dialog.dataset.staticPreview='true';else delete dialog.dataset.staticPreview;sequence.select(index);},opts));
 document.addEventListener('visibilitychange',()=>sequence.setVisible(!document.hidden),opts);
 // A visitor who has already begun exploring is not interrupted by the
 // delayed tutorial. It remains reachable from the help control.
 for(const type of ['pointerdown','wheel','keydown'])window.addEventListener(type,e=>{if(!dialog.open&&!e.target?.closest?.('#language')){lastIntent=performance.now();if(timer)cancelSchedule();}},{capture:true,passive:true,signal:events.signal});
 touch.addEventListener?.('change',syncDevice,opts);reduced.addEventListener?.('change',e=>{if(e.matches)sequence.setPlaying(false);syncPlay();},opts);
 syncDevice();syncPlay();
 return {open,close,schedule,setWorks(list){works=list;},setLanguage(){syncCopy();syncPlay();},dispose(){if(disposed)return;disposed=true;cancelSchedule();sequence.close();const wasOpen=dialog.open;events.abort();animation?.cancel();if(wasOpen){dialog.close();onClose?.({manual:manualOpen});}}};
}
