export const THEME_KEY='besuden-gallery-theme';
export const THEMES=Object.freeze(['light','dark']);
export const THEME_WAVE=Object.freeze({duration:1480,feather:104});
export function resolveTheme(value){return value==='dark'?'dark':'light';}
export function themeCookie(value,secure=false){return THEME_KEY+'='+resolveTheme(value)+'; Max-Age=31536000; Path=/; SameSite=Lax'+(secure?'; Secure':'');}
export function waveGeometry(rect,width,height,feather=THEME_WAVE.feather){
 const x=Math.max(0,Math.min(width,rect?rect.left+rect.width/2:width/2));
 const y=Math.max(0,Math.min(height,rect?rect.top+rect.height/2:height/2));
 const radius=Math.ceil(Math.max(Math.hypot(x,y),Math.hypot(width-x,y),Math.hypot(x,height-y),Math.hypot(width-x,height-y))+feather);
 return {x,y,radius,feather};
}
const inside=(r,x,y)=>r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
export function mountTheme({root=document.documentElement,controls=document.getElementById('theme-settings'),reduced=matchMedia('(prefers-reduced-motion: reduce)')}={}){
 const doc=root.ownerDocument,storage=doc.defaultView;
 let theme=resolveTheme(root.dataset.theme),requested=theme,origin=null,timer=0,transition=null,disposed=false,hitboxes=[],held=null,suppressClick=false;
 const buttons=[...controls.querySelectorAll('[data-gallery-theme]')],toggles=[...doc.querySelectorAll('[data-theme-toggle]')],meta=doc.querySelector('meta[name="theme-color"]');
 const targets=[...buttons,...toggles];
 function sync(){
  root.dataset.theme=theme;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.galleryTheme===theme)));
  toggles.forEach(b=>{b.setAttribute('aria-pressed',String(theme==='dark'));b.dataset.activeTheme=theme;});
  meta?.setAttribute('content',theme==='dark'?'#080a0e':'#f9f8f5');
  doc.dispatchEvent(new CustomEvent('gallery:theme',{detail:theme}));
 }
 function clear(){
  clearTimeout(timer);timer=0;root.classList.remove('theme-changing','theme-wave');delete root.dataset.themeWaveDirection;
  for(const el of doc.querySelectorAll('[data-theme-wave-fallback]')){el.removeAttribute('data-theme-wave-fallback');el.style.removeProperty('--theme-delay');}
  hitboxes=[];
 }
 function settle(){
  const current=transition;transition=null;current?.skipTransition();clear();theme=requested;sync();
 }
 function fallback(target,from){
  const g=waveGeometry(from,storage.innerWidth,storage.innerHeight);
  const surfaces=doc.querySelectorAll('body,.spatial-stage,.editorial-board,.world-intro .temporary-wordmark,.dock-surface,.dock-selector,.dock-button,#gallery-controls,#language,#theme-settings .theme-picker,#detail .detail-scrim,#detail .detail-nav,#detail #close,#gallery-guide .guide-panel,.contact-fields input,.contact-fields textarea,.public-event-row');
  for(const el of surfaces){
   const rect=el.getBoundingClientRect();if(!rect.width||!rect.height||rect.right<0||rect.bottom<0||rect.left>storage.innerWidth||rect.top>storage.innerHeight)continue;
   const x=Math.max(rect.left,Math.min(rect.right,g.x)),y=Math.max(rect.top,Math.min(rect.bottom,g.y));
   const distance=Math.min(1,Math.hypot(x-g.x,y-g.y)/Math.max(1,g.radius-g.feather));
   el.dataset.themeWaveFallback='';el.style.setProperty('--theme-delay',Math.round(380*(target==='dark'?distance:1-distance))+'ms');
  }
  root.classList.add('theme-changing');theme=target;sync();
  timer=setTimeout(()=>{clear();start();},THEME_WAVE.duration+80);
 }
 function start(){
  if(disposed||transition||timer||theme===requested)return;
  const target=requested,from=origin;
  if(reduced.matches||doc.hidden||!from){theme=target;sync();return;}
  if(typeof doc.startViewTransition==='function'&&typeof storage.CSS?.registerProperty==='function'){
   const g=waveGeometry(from,storage.innerWidth,storage.innerHeight);
   for(const [key,value] of Object.entries(g))root.style.setProperty('--theme-wave-'+key,value+'px');
   root.dataset.themeWaveDirection=target==='dark'?'out':'in';
   hitboxes=targets.filter(b=>!b.disabled&&!b.closest('[hidden],[inert]')&&b.getClientRects().length&&storage.getComputedStyle(b).visibility==='visible').map(b=>({b,rect:b.getBoundingClientRect()}));
   root.classList.add('theme-wave');
   try{
    // Keep one transition at a time. Rapid clicks update the desired theme;
    // its next wave starts from the completed previous visual state.
    const current=doc.startViewTransition(()=>{if(transition===current){theme=target;sync();}});
    transition=current;
    current.ready.catch(()=>{});
    current.finished.catch(()=>{}).then(()=>{if(transition!==current)return;transition=null;theme=target;sync();clear();start();});
    return;
   }catch{clear();}
  }
  fallback(target,from);
 }
 function setTheme(next,{persist=true,origin:from=null}={}){
  next=resolveTheme(next);
  if(persist){try{storage.localStorage.setItem(THEME_KEY,next);}catch{}try{doc.cookie=themeCookie(next,storage.location.protocol==='https:');}catch{}}
  requested=next;origin=from;
  if(reduced.matches||doc.hidden||!from){settle();return requested;}
  start();return requested;
 }
 function activate(b){setTheme(b.dataset.galleryTheme|| (requested==='dark'?'light':'dark'),{origin:b.getBoundingClientRect()});}
 const controller=new AbortController(),options={signal:controller.signal},capture={...options,capture:true};
 targets.forEach(b=>b.addEventListener('click',()=>activate(b),options));
 // Chromium delivers pointer events to HTML while a root snapshot is visible,
 // even with pointer-events:none on ::view-transition. Route the captured
 // appearance controls by their pre-snapshot geometry instead of treating
 // these taps as outside-menu presses. No synthetic duplicate click.
 storage.addEventListener('pointerdown',e=>{
  suppressClick=false;
  if(!transition||e.button!==0||e.isPrimary===false)return;
  if(e.target!==root&&e.target!==doc.body)return;
  const hit=hitboxes.find(h=>inside(h.rect,e.clientX,e.clientY));
  if(hit){held={...hit,id:e.pointerId};e.preventDefault();e.stopImmediatePropagation();return;}
  const dock=doc.getElementById('gallery-dock'),panel=dock?.querySelector('.dock-expand:not([hidden]):not([inert])');
  if(inside(panel?.getBoundingClientRect(),e.clientX,e.clientY)||inside(doc.getElementById('gallery-controls')?.getBoundingClientRect(),e.clientX,e.clientY)){e.stopImmediatePropagation();return;}
  settle();
 },capture);
 storage.addEventListener('pointerup',e=>{
  if(!held||held.id!==e.pointerId)return;
  const hit=held;held=null;suppressClick=true;e.preventDefault();e.stopImmediatePropagation();
  if(inside(hit.rect,e.clientX,e.clientY))activate(hit.b);
 },capture);
 storage.addEventListener('pointercancel',e=>{if(held?.id===e.pointerId)held=null;},capture);
 storage.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},capture);
 storage.addEventListener('blur',()=>{held=null;suppressClick=false;},options);
 storage.addEventListener('storage',e=>{if(e.key===THEME_KEY)setTheme(e.newValue,{persist:false});},options);
 reduced.addEventListener?.('change',e=>{if(e.matches)settle();},options);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){held=null;settle();}},options);
 sync();
 return {getTheme:()=>theme,setTheme,dispose(){disposed=true;held=null;settle();controller.abort();}};
}
