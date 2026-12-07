export const THEME_KEY='besuden-gallery-theme';
export const THEMES=Object.freeze(['light','dark']);
export const THEME_WAVE=Object.freeze({duration:1480,feather:104});
export function resolveTheme(value){return value==='dark'?'dark':'light';}
export function waveGeometry(rect,width,height,feather=THEME_WAVE.feather){
 const x=Math.max(0,Math.min(width,rect?rect.left+rect.width/2:width/2));
 const y=Math.max(0,Math.min(height,rect?rect.top+rect.height/2:height/2));
 const radius=Math.ceil(Math.max(Math.hypot(x,y),Math.hypot(width-x,y),Math.hypot(x,height-y),Math.hypot(width-x,height-y))+feather);
 return {x,y,radius,feather};
}
export function mountTheme({root=document.documentElement,controls=document.getElementById('theme-settings'),reduced=matchMedia('(prefers-reduced-motion: reduce)')}={}){
 const doc=root.ownerDocument,storage=doc.defaultView;
 let theme=resolveTheme(root.dataset.theme),requested=theme,timer=0,serial=0,transition=null;
 const buttons=[...controls.querySelectorAll('[data-gallery-theme]')],toggles=[...doc.querySelectorAll('[data-theme-toggle]')],meta=doc.querySelector('meta[name="theme-color"]');
 function sync(){
  root.dataset.theme=theme;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.galleryTheme===theme)));
  toggles.forEach(b=>{b.setAttribute('aria-pressed',String(theme==='dark'));b.dataset.activeTheme=theme;});
  meta?.setAttribute('content',theme==='dark'?'#080a0e':'#f9f8f5');
  doc.dispatchEvent(new CustomEvent('gallery:theme',{detail:theme}));
 }
 function clear(){
  clearTimeout(timer);root.classList.remove('theme-changing','theme-wave');
  for(const el of doc.querySelectorAll('[data-theme-wave-fallback]')){el.removeAttribute('data-theme-wave-fallback');el.style.removeProperty('--theme-delay');}
 }
 function fallback(origin,token){
  const g=waveGeometry(origin,storage.innerWidth,storage.innerHeight);
  // Progressive local transitions for browsers without same-document snapshots.
  const surfaces=doc.querySelectorAll('body,.spatial-stage,.editorial-board,.world-intro .temporary-wordmark,.dock-surface,#gallery-controls,#language,#detail .detail-scrim,#detail .detail-nav,#detail #close,#gallery-guide .guide-panel,.contact-fields input,.contact-fields textarea,.public-event-row');
  for(const el of surfaces){
   const rect=el.getBoundingClientRect();if(!rect.width||!rect.height||rect.right<0||rect.bottom<0||rect.left>storage.innerWidth||rect.top>storage.innerHeight)continue;
   const x=Math.max(rect.left,Math.min(rect.right,g.x)),y=Math.max(rect.top,Math.min(rect.bottom,g.y));
   el.dataset.themeWaveFallback='';el.style.setProperty('--theme-delay',Math.round(380*Math.min(1,Math.hypot(x-g.x,y-g.y)/Math.max(1,g.radius-g.feather)))+'ms');
  }
  root.classList.add('theme-changing');theme=requested;sync();
  timer=setTimeout(()=>{if(token===serial)clear();},THEME_WAVE.duration+80);
 }
 function setTheme(next,{persist=true,origin=null}={}){
  next=resolveTheme(next);
  if(persist)try{storage.localStorage.setItem(THEME_KEY,next);}catch{}
  if(next===requested)return requested;
  requested=next;const token=++serial;
  transition?.skipTransition();transition=null;clear();
  if(reduced.matches||doc.hidden||!origin){theme=requested;sync();return requested;}
  if(typeof doc.startViewTransition==='function'&&typeof storage.CSS?.registerProperty==='function'){
   const g=waveGeometry(origin,storage.innerWidth,storage.innerHeight);
   for(const [key,value] of Object.entries(g))root.style.setProperty('--theme-wave-'+key,value+'px');
   root.classList.add('theme-wave');
   try{
    const current=doc.startViewTransition(()=>{if(token===serial){theme=requested;sync();}});
    transition=current;
    current.ready.catch(()=>{if(token===serial){theme=requested;sync();}});
    current.finished.catch(()=>{}).then(()=>{if(token===serial){transition=null;clear();}});
    return requested;
   }catch{clear();}
  }
  fallback(origin,token);return requested;
 }
 const controller=new AbortController(),options={signal:controller.signal};
 buttons.forEach(b=>b.addEventListener('click',()=>setTheme(b.dataset.galleryTheme,{origin:b.getBoundingClientRect()}),options));
 toggles.forEach(b=>b.addEventListener('click',()=>setTheme(requested==='dark'?'light':'dark',{origin:b.getBoundingClientRect()}),options));
 doc.addEventListener('pointerdown',e=>{if(transition&&!e.target?.closest?.('[data-gallery-theme],[data-theme-toggle]')){transition.skipTransition();}},options);
 storage.addEventListener('storage',e=>{if(e.key===THEME_KEY)setTheme(e.newValue,{persist:false});},options);
 reduced.addEventListener?.('change',e=>{if(e.matches){++serial;transition?.skipTransition();transition=null;clear();theme=requested;sync();}},options);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){++serial;transition?.skipTransition();transition=null;clear();theme=requested;sync();}},options);
 sync();
 return {getTheme:()=>theme,setTheme,dispose(){++serial;transition?.skipTransition();clear();theme=requested;sync();controller.abort();}};
}
