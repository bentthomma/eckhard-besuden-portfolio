export const THEME_KEY='besuden-gallery-theme';
export const THEMES=Object.freeze(['light','dark']);
export function resolveTheme(value){return value==='dark'?'dark':'light';}
export function mountTheme({root=document.documentElement,controls=document.getElementById('theme-settings'),reduced=matchMedia('(prefers-reduced-motion: reduce)')}={}){
 let theme=resolveTheme(root.dataset.theme),timer=0;
 const buttons=[...controls.querySelectorAll('[data-gallery-theme]')],meta=root.ownerDocument.querySelector('meta[name="theme-color"]');
 const storage=root.ownerDocument.defaultView;
 function sync(){root.dataset.theme=theme;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.galleryTheme===theme)));meta?.setAttribute('content',theme==='dark'?'#191917':'#f9f8f5');}
 function setTheme(next,{persist=true}={}){
  next=resolveTheme(next);if(next!==theme){clearTimeout(timer);if(!reduced.matches){root.classList.add('theme-changing');timer=setTimeout(()=>root.classList.remove('theme-changing'),1050);}else root.classList.remove('theme-changing');theme=next;sync();}
  if(persist)try{storage.localStorage.setItem(THEME_KEY,next);}catch{}
  return theme;
 }
 const controller=new AbortController(),options={signal:controller.signal};
 buttons.forEach(b=>b.addEventListener('click',()=>setTheme(b.dataset.galleryTheme),options));
 storage.addEventListener('storage',e=>{if(e.key===THEME_KEY)setTheme(e.newValue,{persist:false});},options);
 reduced.addEventListener?.('change',e=>{if(e.matches){clearTimeout(timer);root.classList.remove('theme-changing');}},options);
 sync();
 return {getTheme:()=>theme,setTheme,dispose(){clearTimeout(timer);root.classList.remove('theme-changing');controller.abort();}};
}
