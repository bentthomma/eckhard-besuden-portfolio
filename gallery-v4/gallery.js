import {MOTION,motionProperties,columnCount,masonry,contain,clampView,zoomAt,routeHash,workKey,workHash,visibleRect} from './gallery-core.mjs';
import {createSpatial} from './components/spatial-gallery.mjs';
import {gallerySource,detailSource} from './components/image-loader.mjs';
import {installMotionPreview,syncPreviewElement,finishPreview} from './components/intro-motion.mjs';
import {mountDamicoPill} from './components/damico-pill.mjs';
import {mountCategoryPicker} from './components/category-picker.mjs';
import {createDetailCache,pointerIntent,workSwapFrames,workSwapTiming} from './components/detail-transitions.mjs';
import {fitArtworkTitle} from './components/detail-type.mjs';
import {contactDraft} from './components/contact-draft.mjs';
import {createPaperJourney} from './components/paper-journey.mjs';
import {GALLERY_ZOOM,shouldNavigate} from './components/gallery-camera.mjs';
import {mountGalleryGuide} from './components/gallery-guide.mjs';
import {createViewingMode,createQuietTapRouter,revealsChrome} from './components/viewing-mode.mjs';
import {startPublicEvents} from './components/exhibitions-live.mjs';
import {EDITORIAL_JOURNEY,animateEditorialArrival} from './components/editorial-journey.mjs';
import {mountTheme} from './components/theme.mjs';
import {createAdaptiveZoom} from './components/adaptive-zoom.mjs';
'use strict';
for(const [name,value] of Object.entries(motionProperties()))document.documentElement.style.setProperty(name,value);
const $=s=>document.querySelector(s);
const gallery=$('#gallery'),more=$('#more'),sentinel=$('#sentinel'),search=$('#search'),category=$('#category'),count=$('#count');
const dialog=$('#detail'),panel=dialog.querySelector('.detail-panel'),scrim=dialog.querySelector('.detail-scrim'),picture=$('#detail-image'),zoom=$('#zoom');
const nav=$('#navigation'),marker=nav.querySelector('.nav-marker'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let mode='wall',activeSource=null,wallScroll=0,currentDestination='works';
const pageJourney=createPaperJourney($('#site-journey-veil'),reduced);
const dock=$('#gallery-dock'),dockMenu=$('#dock-menu'),dockFilter=$('#dock-filter'),dockHome=$('#dock-home'),dockSimulation=$('#dock-simulation'),dockSearch=$('#dock-search'),dockMore=$('#dock-more');
let dockPanel=null,damicoPill=null,categoryPicker=null,filterTimer=0;const dockAnimations=new Map(),dockItemAnimations=new Map();const dockSurface=dock.querySelector('.dock-surface');
function focusDockButton(button){(damicoPill?.button(button===dockHome?'home':button===dockSearch?'search':'menu')||button).focus({preventScroll:true});}
const spatial=createSpatial({stage:$('#spatial-stage'),plane:$('#spatial-plane'),empty:$('#space-empty'),onOpen:(i,b)=>openDetail(i,b),getTitle:w=>title(w),getLanguage:()=>lang,reduced,onScale:updateGalleryScale,onExplore:delta=>zoomPill.explore(delta),onTap:event=>quietTap.tap(event),onGesture:()=>quietTap.cancel(),canKeyboardPan:()=>page==='works'&&mode==='space'&&!dialog.open&&!guideDialog.open&&!dockPanel&&!pageJourney.pending()});
const pages=['works','exhibitions','about','partner','contact','simulation'],BATCH=20,positions=Object.fromEntries(pages.map(p=>[p,0]));
let all=[],view=[],byKey=new Map(),tileMap=new Map(),shown=0,lang='de',page='works',active=-1,opener=null,savedScroll=0,phase='closed',generation=0,flight=null,panelAnim=null,scrimAnim=null,imageAnim=null,imageVersion=0,copyVersion=0,wallA=null,wallB=null,layoutStates=new WeakMap(),observer=null,resize=null,layoutQueued=false,loadQueued=false,zoomView={s:1,x:0,y:0},points=new Map(),moved=false,lastTap=null,gesture=null;
let zoomAnimation=null,pointerStart=null,pendingIndex=-1,swapRequest=0,swapAnimations=[],swapCompletion=Promise.resolve();
const detailCache=createDetailCache(),caption=dialog.querySelector('.detail-caption');
history.scrollRestoration='manual';
const t=(de,en)=>lang==='en'?en:de;
const guideDialog=$('#gallery-guide'),galleryControls=$('#gallery-controls');
const zoomOpen=$('#zoom-pill-open'),zoomTrack=$('#zoom-pill-content'),zoomItems=zoomTrack.querySelector('.zoom-pill-items');
function updateZoomPillCopy(){const compact=galleryControls.dataset.zoomState==='compact';zoomOpen.setAttribute('aria-label',compact?t('Zoomsteuerung öffnen, '+$('#zoom-pill-percent').textContent,'Open zoom controls, '+$('#zoom-pill-percent').textContent):t('Zoomsteuerung','Zoom controls'));zoomOpen.title=compact?t('Zoomsteuerung öffnen','Open zoom controls'):t('Zoomsteuerung','Zoom controls');}
function renderZoomPill(state){const compact=state==='compact';galleryControls.dataset.zoomState=state;zoomTrack.inert=compact;zoomOpen.setAttribute('aria-expanded',String(!compact));updateZoomPillCopy();}
const zoomPill=createAdaptiveZoom({onState:renderZoomPill});renderZoomPill(zoomPill.state());zoomOpen.hidden=false;
function measureZoomTrack(){const w=zoomItems.getBoundingClientRect().width;if(w>0)galleryControls.style.setProperty('--zoom-track-width',Math.ceil(w)+'px');}
if('ResizeObserver' in window)new ResizeObserver(measureZoomTrack).observe(zoomItems);else window.addEventListener('resize',measureZoomTrack,{passive:true});
zoomOpen.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!e.buttons)zoomPill.hover();});zoomOpen.addEventListener('pointerleave',()=>zoomPill.cancelHover());
zoomOpen.addEventListener('click',()=>{zoomPill.intent();const first=[...zoomItems.querySelectorAll('button')].find(b=>!b.disabled&&b.getClientRects().length);first?.focus({preventScroll:true});syncZoomPill();});
galleryControls.addEventListener('focusin',e=>{if(e.target===zoomOpen&&zoomOpen.matches(':focus-visible'))zoomPill.intent();syncZoomPill();});
galleryControls.addEventListener('focusout',()=>queueMicrotask(syncZoomPill));
galleryControls.addEventListener('click',e=>{if(e.target.closest('button')&&e.target.closest('button')!==zoomOpen)zoomPill.intent();});
galleryControls.addEventListener('keydown',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key!=='Tab')zoomPill.intent();});
const guide=mountGalleryGuide({dialog:guideDialog,reduced,getLanguage:()=>lang,canOpen:({manual}={})=>Boolean(all.length&&page==='works'&&mode==='space'&&(manual||currentDestination==='works')&&!pageJourney.pending()&&!dockPanel&&!dialog.open),onOpen:()=>{suspendViewing();spatial.freeze();guideDialog.append($('#language'));},onClose:({manual=false}={})=>{document.body.append($('#language'));spatial.resume();syncViewing();if(manual)zoomPill.intent();(manual?$('#guide-help'):spatial.stage)?.focus({preventScroll:true});syncViewing();}});
// The viewing clock starts only after the intro and the usable gallery.
const chrome=[dock,galleryControls,$('#language')],ownedInert=new Set(),viewPointers=new Set();
const inChrome=node=>Boolean(node?.closest?.('#gallery-dock,#gallery-controls,#language'));
const viewing=createViewingMode({onHidden(hidden){
 quietTap.cancel();
 if(hidden&&inChrome(document.activeElement))spatial.stage.focus({preventScroll:true});
 document.documentElement.dataset.galleryChrome=hidden?'hidden':'shown';
 for(const el of chrome){if(hidden&&!el.inert){el.inert=true;ownedInert.add(el);}else if(!hidden&&ownedInert.delete(el))el.inert=false;}
 syncZoomPill();
}});
const quietTap=createQuietTapRouter({isHidden:viewing.isHidden,onReveal:()=>viewing.reveal(),onSingle:event=>{
 const i=view.findIndex(w=>workKey(w)===event.key);
 if(i<0||dialog.open||guideDialog.open||page!=='works'||mode!=='space')return;
 const tile=event.tile?.isConnected&&event.tile.dataset.key===event.key?event.tile:spatial.findTile(event.key);
 openDetail(i,tile||null);
}});
function syncViewing(){
 const root=document.documentElement;
 const ready=(!root.classList.contains('canvas-preview')||root.classList.contains('canvas-complete'));
 const eligible=Boolean(ready&&all.length&&!dock.hidden&&page==='works'&&mode==='space'&&currentDestination==='works'&&!dialog.open&&!guideDialog.open&&!pageJourney.pending());
 // Visibility pauses the timeout, not the viewing deadline. Programmatic
 // focus and mouse hover are not actual use of the controls.
 viewing.setContext({eligible,visible:!document.hidden,blocked:Boolean(dockPanel||viewPointers.size)});
 if(!eligible)quietTap.cancel();syncZoomPill();
}
function syncZoomPill(){
 const root=document.documentElement,ready=!root.classList.contains('canvas-preview')||root.classList.contains('canvas-complete');
 const cameraContext=Boolean(all.length&&!dock.hidden&&page==='works'&&mode==='space'&&!dialog.open&&!guideDialog.open),active=ready&&cameraContext;
 const wasHidden=galleryControls.hidden;galleryControls.hidden=!cameraContext;
 zoomPill.setContext({active,visible:!document.hidden&&!viewing.isHidden(),editorial:page==='works'&&currentDestination!=='works',blocked:Boolean(dockPanel||viewPointers.size||pageJourney.pending()||galleryControls.contains(document.activeElement))});
 if(cameraContext&&wasHidden&&!('ResizeObserver' in window))measureZoomTrack();
}
function suspendViewing(){quietTap.cancel();viewPointers.clear();viewing.setContext({eligible:false,blocked:false});zoomPill.setContext({active:false,visible:false,editorial:page==='works'&&currentDestination!=='works'});galleryControls.hidden=true;}
document.addEventListener('pointerdown',e=>{if(inChrome(e.target)){viewing.controlIntent();viewPointers.add(e.pointerId);syncViewing();}else if(spatial.stage.contains(e.target)){viewPointers.add(e.pointerId);syncViewing();}},{capture:true,passive:true});
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,e=>{if(viewPointers.delete(e.pointerId))queueMicrotask(syncViewing);},{capture:true,passive:true});
// Pointer releases can be lost across tab switches. Clear stale gesture
// state without treating a browser focus change as a new gallery visit.
function clearViewingPointers(){viewPointers.clear();quietTap.cancel();}
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!e.buttons&&viewPointers.delete(e.pointerId))syncViewing();},{capture:true,passive:true});
window.addEventListener('blur',()=>{clearViewingPointers();syncViewing();});
window.addEventListener('focus',syncViewing);
window.addEventListener('pageshow',syncViewing);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearViewingPointers();syncViewing();});
document.addEventListener('keydown',e=>{
 if(viewing.isHidden()&&revealsChrome(e)&&!dialog.open&&!guideDialog.open){quietTap.cancel();viewing.reveal();if(e.key==='Escape')e.preventDefault();}
 else if(!viewing.isHidden()&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(inChrome(e.target)||e.key==='Tab'))viewing.controlIntent();
},{capture:true});
function updateGalleryScale(value=1){const percent=Math.round(value*100);$('#gallery-scale-reset').textContent=percent+'%';$('#zoom-pill-percent').textContent=percent+'%';if(galleryControls.dataset.zoomState==='compact')updateZoomPillCopy();$('#gallery-minus').disabled=value<=GALLERY_ZOOM.min+.002;$('#gallery-plus').disabled=value>=GALLERY_ZOOM.max-.002;}
function updateGalleryControls(){syncViewing();}
function setWheelMode(mode){const value=spatial.setWheelMode(mode);$('#wheel-scroll').setAttribute('aria-pressed',String(value==='scroll'));$('#wheel-zoom').setAttribute('aria-pressed',String(value==='zoom'));try{localStorage.setItem('besuden-wheel-mode',value);}catch{}}
$('#wheel-scroll').addEventListener('click',()=>setWheelMode('scroll'));$('#wheel-zoom').addEventListener('click',()=>setWheelMode('zoom'));try{setWheelMode(localStorage.getItem('besuden-wheel-mode'));}catch{}
$('#gallery-minus').addEventListener('click',()=>spatial.zoomBy(1/GALLERY_ZOOM.step));$('#gallery-plus').addEventListener('click',()=>spatial.zoomBy(GALLERY_ZOOM.step));$('#gallery-scale-reset').addEventListener('click',()=>spatial.setZoom(1));
$('#guide-help').addEventListener('click',()=>{setDockPanel(null);guide.open({manual:true});});
function maybeGuide(){const params=new URLSearchParams(location.search);if(!params.has('lab')&&(!location.hash||location.hash==='#works'))guide.schedule();}

const title=w=>(lang==='en'&&w.title_en)||w.title_de||w.file;
const cat=w=>(lang==='en'&&w.category_en)||w.category_de||w.category;
const url=w=>'/'+w.path.split('/').map(encodeURIComponent).join('/');
const rect=e=>e?.getBoundingClientRect();
function text(e,value){e.textContent=value??'';}
function translate(root=document){root.querySelectorAll('[data-de][data-en]').forEach(e=>text(e,e.dataset[lang]));}
function markerPosition(){if(nav.closest('#dock-menu'))return;const a=nav.querySelector('[aria-current=page]');if(!a||!nav.clientWidth)return;marker.style.transform='translateX('+a.offsetLeft+'px) scaleX('+a.offsetWidth+')';}
function updateDockSelector(){dock.querySelector('.dock-pill').style.setProperty('--dock-index',dockPanel==='filter'?2:dockPanel==='menu'?3:page==='simulation'?1:page!=='works'?3:0);}
function updateDockPage(){if(page==='works')dockHome.setAttribute('aria-current','page');else dockHome.removeAttribute('aria-current');if(page==='simulation')dockSimulation.setAttribute('aria-current','page');else dockSimulation.removeAttribute('aria-current');updateDockSelector();}
function updateFullscreen(){document.documentElement.classList.toggle('space-fullscreen',page==='works'&&mode==='space');updateGalleryControls();}
function markNavigation(next){nav.querySelectorAll('a').forEach(a=>{const selected=a.hash==='#'+next;a.classList.toggle('nav-active',selected);if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}
function commitNavigation(next,force=false){currentDestination=next;updateGalleryControls();if(next==='contact'||next==='simulation'){switchPage(next);return;}if(next==='works'&&page!=='works'){switchPage('works');if(!force)return;}if(mode==='space'&&all.length){if(category.value!=='all'||search.value){category.value='all';search.value='';filter();}switchPage('works');if(spatial.goTo(next==='works'?'intro':next,{instant:true})){markNavigation(next);return;}}switchPage(next);}
function navigate(next,{animate=true,force=false}={}){if(!pages.includes(next))next='works';if(!shouldNavigate(currentDestination,next,pageJourney.pending(),force))return Promise.resolve(false);finishPreview({settle:true});const journey=pageJourney.run(next,()=>commitNavigation(next,force),{immediate:!animate});syncViewing();journey.then(syncViewing,syncViewing);return journey;}
function switchPage(next,{restore=true}={}){
 if(!pages.includes(next))next='works';
 const changed=next!==page;
 if(changed){positions[page]=window.scrollY;if(page==='works'&&mode==='wall')wallScroll=window.scrollY;}
 pages.forEach(p=>{document.getElementById(p).hidden=p!==next;});
 nav.querySelectorAll('a').forEach(a=>{const selected=a.hash==='#'+next;a.classList.toggle('nav-active',selected);if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 page=next;updateFullscreen();updateDockPage();markerPosition();
 spatial.setActive(next==='works'&&mode==='space'&&all.length>0);
 if(next==='works'&&mode==='wall'){layoutAll();checkMore();}
 if(changed&&restore)window.scrollTo(0,next==='works'?(mode==='space'?0:wallScroll):(next==='contact'||next==='simulation'?0:positions[next]||0));
}
nav.addEventListener('click',e=>{const a=e.target.closest('a');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();const next=routeHash(a.hash).page;if(!shouldNavigate(currentDestination,next,pageJourney.pending())){setDockPanel(null);return;}history.pushState({galleryPage:next},'',a.hash);navigate(next);setDockPanel(null);});
$('.wordmark').addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();if(page!=='works'){history.pushState({galleryPage:'works'},'','#works');navigate('works');}else if(mode==='space')navigate('works');else window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});setDockPanel(null);});
function syncDockSurface(){
 if(!dock.classList.contains('continuous-dock')||dock.hidden)return;
 const base=dock.querySelector('.dock-pill'),panel=dockPanel==='menu'?dockMenu:dockPanel==='filter'?dockFilter:null;
 const width=panel&&!panel.hidden?panel.offsetWidth:base.offsetWidth,height=panel&&!panel.hidden?panel.offsetHeight:base.offsetHeight;
 if(width&&height){dockSurface.style.width=width+'px';dockSurface.style.height=height+'px';dockSurface.style.borderRadius=panel?'30px':(height/2)+'px';}
}
function staggerDockItems(el,id){
 for(const a of dockItemAnimations.get(el)||[])a.cancel();
 const items=id==='menu'?[...el.querySelectorAll('#navigation a'),el.querySelector('#theme-settings')]:[el.querySelector('.category-picker'),el.querySelector('#search'),el.querySelector('#space-reset')];
 const animations=items.filter(Boolean).map((node,i)=>node.animate([{opacity:0,transform:'translate3d(0,6px,0)'},{opacity:1,transform:'none'}],{duration:500,delay:220+i*65,easing:MOTION.ease,fill:'backwards'}));dockItemAnimations.set(el,animations);
}
function setDockPanel(next,{focus=false}={}){
 if(!dock||dock.hidden||dockPanel===next)return;
 const previous=dockPanel;dockPanel=next;viewing.controlIntent();syncViewing();dock.dataset.panel=next||'';if(next!=='filter')categoryPicker?.setOpen(false);
 dockSearch.setAttribute('aria-expanded',String(next==='filter'));dockMore.setAttribute('aria-expanded',String(next==='menu'));damicoPill?.setPanel(next);updateDockSelector();
 const target=next==='menu'?dockMenu:next==='filter'?dockFilter:null;
 for(const [id,el] of [['menu',dockMenu],['filter',dockFilter]]){
  const show=next===id,wasHidden=el.hidden;
  const style=wasHidden?null:getComputedStyle(el);
  const fromOpacity=style?Number(style.opacity):0,fromTransform=style?.transform||'translateY(10px)';
  dockAnimations.get(el)?.cancel();dockAnimations.delete(el);for(const a of dockItemAnimations.get(el)||[])a.cancel();dockItemAnimations.delete(el);
  if(!show&&wasHidden)continue;
  if(!show&&el.contains(document.activeElement)){focusDockButton(next==='filter'?dockSearch:next==='menu'?dockMore:previous==='filter'?dockSearch:dockMore);}
  el.hidden=false;el.inert=!show;el.setAttribute('aria-hidden',String(!show));
  el.style.opacity=show?'1':'0';el.style.transform=show?'none':'translateY(10px)';
  if(reduced.matches||!el.animate){el.hidden=!show;continue;}
  const a=el.animate([{opacity:fromOpacity,transform:fromTransform==='none'?'translateY(0px)':fromTransform},{opacity:show?1:0,transform:show?'translateY(0px)':'translateY(10px)'}],{duration:show?MOTION.panel:MOTION.panelExit,easing:MOTION.ease});
  dockAnimations.set(el,a);if(show&&wasHidden&&dock.classList.contains('continuous-dock'))staggerDockItems(el,id);
  a.finished.then(()=>{if(dockAnimations.get(el)!==a)return;dockAnimations.delete(el);if(!show&&dockPanel!==id)el.hidden=true;}).catch(()=>{});
 }
 syncDockSurface();if(target){markerPosition();}
 if(focus){if(target){const first=next==='menu'?(nav.querySelector('[aria-current=page]')||nav.querySelector('a')):search;first?.focus({preventScroll:true});}else if(previous==='menu')focusDockButton(dockMore);else if(previous==='filter')focusDockButton(dockSearch);}
}
function setupDock(){
 dockMenu.append(nav);dockMenu.append($('#theme-settings'));
 dockFilter.append($('.tools'));categoryPicker=mountCategoryPicker(category,reduced);
 syncPreviewElement(dock);dock.hidden=false;dock.classList.add('continuous-dock');document.documentElement.classList.add('dock-ready');updateDockPage();syncDockSurface();if('ResizeObserver' in window){const surfaceObserver=new ResizeObserver(syncDockSurface);surfaceObserver.observe(dockMenu);surfaceObserver.observe(dockFilter);surfaceObserver.observe(dock.querySelector('.dock-pill'));}window.addEventListener('resize',syncDockSurface,{passive:true});
 if(new URLSearchParams(location.search).get('pill')==='damico'){
  try{damicoPill=mountDamicoPill(dock,{onOpen:on=>{if(on)setDockPanel(null);},onAction:action=>{
   if(action==='home'){dockHome.click();return;}if(action==='search'){dockSearch.click();return;}
   if(['about','exhibitions','partner','contact'].includes(action)){setDockPanel(null);if(location.hash!=='#'+action)history.pushState({galleryPage:action},'','#'+action);navigate(action);}
  }});if(damicoPill){const classic=dock.querySelector('.dock-pill');classic.inert=true;classic.setAttribute('aria-hidden','true');dock.classList.add('damico-pill-ready');dock.classList.remove('continuous-dock');const prefs=document.createElement('div');prefs.className='damico-preferences';for(const a of document.querySelectorAll('footer a[href*="kontakt.php"],footer a[href*="datenschutz.php"]'))prefs.append(a.cloneNode(true));dockFilter.append(prefs);damicoPill.setLanguage(lang);}}
  catch(error){console.warn('V9 pill unavailable; using classic dock',error);damicoPill?.dispose();damicoPill=null;dock.querySelector('.besuden-damico-pill')?.remove();dock.classList.remove('damico-pill-ready');dock.classList.add('continuous-dock');syncDockSurface();const classic=dock.querySelector('.dock-pill');classic.inert=false;classic.removeAttribute('aria-hidden');}
 }
 // The shared surface clips the content throughout its expansion. Keep the
 // optional canvas-pill experiment separate from the standard V1 capsule.
 if(dock.classList.contains('continuous-dock')){dockSurface.removeAttribute('aria-hidden');dockSurface.append(dockMenu,dockFilter);syncDockSurface();}
}
dockHome.addEventListener('click',()=>{setDockPanel(null);if(currentDestination==='works'&&!pageJourney.pending())return;if(location.hash!=='#works')history.pushState({galleryPage:'works'},'','#works');navigate('works');});
dockSimulation.addEventListener('click',()=>{setDockPanel(null);if(currentDestination==='simulation'&&!pageJourney.pending())return;if(location.hash!=='#simulation')history.pushState({galleryPage:'simulation'},'','#simulation');navigate('simulation');});
dockSearch.addEventListener('click',e=>{if(dockPanel==='filter'){setDockPanel(null);return;}if(page!=='works'){history.pushState({galleryPage:'works'},'','#works');navigate('works');}setDockPanel('filter',{focus:e.detail===0});});
dockMore.addEventListener('click',e=>setDockPanel(dockPanel==='menu'?null:'menu',{focus:e.detail===0}));
document.addEventListener('pointerdown',e=>{if(!dock.hidden&&!e.target.closest('#language'))spatial.finishIntro();if(dockPanel&&!dock.contains(e.target)&&!dialog.open&&!e.target.closest('[data-theme-toggle],[data-gallery-theme]'))setDockPanel(null);},{capture:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dockPanel&&!dialog.open){e.preventDefault();setDockPanel(null,{focus:true});}});
function updateCategories(){const chosen=category.value;category.replaceChildren(new Option(t('Alle Werke','All works'),'all'));const cats=new Map(all.map(w=>[w.category,cat(w)]));for(const [key,label] of cats)category.add(new Option(label,key));category.value=Array.from(category.options).some(o=>o.value===chosen)?chosen:'all';categoryPicker?.sync();}
function setMode(next){if(next!=='space'&&next!=='wall')return;const changed=mode!==next;if(changed&&page==='works'&&mode==='wall')wallScroll=window.scrollY;mode=next;$('#spatial-view').hidden=mode!=='space';$('#flat-view').hidden=mode!=='wall';$('#space-hint').hidden=mode!=='space';$('#space-reset').hidden=mode!=='space';updateFullscreen();spatial.setActive(page==='works'&&mode==='space');markerPosition();if(page==='works'&&mode==='wall'){if(!shown&&view.length)renderMore();layoutAll();if(changed)window.scrollTo(0,wallScroll);checkMore();}else if(page==='works')window.scrollTo(0,0);}
$('#space-reset').addEventListener('click',()=>{setDockPanel(null);if(location.hash!=='#works')history.pushState({galleryPage:'works'},'','#works');navigate('works',{force:true});});
function updateCount(){text(count,t(shown+' von '+view.length+' Werken',shown+' of '+view.length+' works'));more.hidden=shown>=view.length;sentinel.hidden=shown>=view.length;}
function resetCopy(){}
function applyLanguage(){
 document.documentElement.lang=lang;translate();guide.setLanguage();updateZoomPillCopy();galleryControls.setAttribute('aria-label',t('Bilderwand bedienen','Artwork wall controls'));$('#wheel-scroll').title=t('Scrollen','Scroll');for(const [id,label] of [['gallery-minus',t('Herauszoomen','Zoom out')],['gallery-plus',t('Hineinzoomen','Zoom in')],['gallery-scale-reset',t('Originalgrösse','Original size')],['guide-help',t('Anleitung zur Bilderwand','Artwork wall guide')],['guide-close',t('Schliessen','Close')]]){$('#'+id).setAttribute('aria-label',label);$('#'+id).title=label;}search.placeholder=t('Werk suchen','Find artwork');category.setAttribute('aria-label',t('Kategorie','Category'));
 dock.querySelector('.dock-pill').setAttribute('aria-label',t('Galerie-Navigation','Gallery navigation'));dockHome.setAttribute('aria-label',t('Werke','Works'));dockHome.title=t('Werke','Works');dockSimulation.setAttribute('aria-label',t('Galeriesimulation','Gallery simulation'));dockSimulation.title=t('Simulation','Simulation');dockSearch.setAttribute('aria-label',t('Galerie suchen und filtern','Search and filter gallery'));dockSearch.title=t('Filter','Filter');dockMore.setAttribute('aria-label',t('Menü','Menu'));dockMore.title=t('Menü','Menu');nav.setAttribute('aria-label',t('Hauptnavigation','Main navigation'));$('#language').dataset.active=lang;document.querySelectorAll('.language-switch [data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
 $('#close').setAttribute('aria-label',t('Zur Bilderwand zurückkehren','Return to the artworks'));$('#close').title=t('Schliessen','Close');dialog.querySelector('.detail-nav').setAttribute('aria-label',t('Werksteuerung','Artwork controls'));$('#prev').setAttribute('aria-label',t('Vorheriges Werk','Previous artwork'));$('#next').setAttribute('aria-label',t('Nächstes Werk','Next artwork'));zoom.setAttribute('aria-label',t('Gemälde anklicken zum Zoomen','Click artwork to zoom'));
 updateCategories();for(const [k,b] of tileMap){const w=byKey.get(k);if(w){b.setAttribute('aria-label',title(w));b.querySelector('img').alt=title(w);text(b.querySelector('.art-label'),title(w));}}updateCount();spatial.setLanguage();damicoPill?.setLanguage(lang);$('#spatial-stage').setAttribute('aria-label',t('Interaktive Bilderwand. Mit WASD oder den Pfeiltasten bewegen, mit Tab ein Werk wählen.','Interactive image wall. Use WASD or arrow keys to move and Tab to select artwork.'));$('#space-reset').setAttribute('aria-label',t('Galerie zur Mitte zurücksetzen','Return to the gallery centre'));updateZoom();resetCopy();if(active>=0&&dialog.open)fillMeta(view[active],active,{preserveScroll:true});const empty=gallery.querySelector('.empty');if(empty)text(empty,t('Keine Werke gefunden.','No works found.'));markerPosition();
}
function createTile(w){const b=document.createElement('button');b.type='button';b.className='art';b.dataset.key=workKey(w);b.setAttribute('aria-label',title(w));const im=document.createElement('img');im.alt=title(w);im.width=w.width;im.height=w.height;im.loading=shown<8?'eager':'lazy';im.decoding='async';im.src=gallerySource(w,Math.min(420,innerWidth/2));const label=document.createElement('span');label.className='art-label';text(label,title(w));b.append(im,label);tileMap.set(workKey(w),b);return b;}
function makeWall(){const w=document.createElement('div');w.className='wall';gallery.append(w);resize?.observe(w);return w;}
function installBanner(){const fragment=$('#partner-template').content.cloneNode(true);translate(fragment);gallery.append(fragment);}
function layoutWall(wall){
 if(!wall||!wall.isConnected||page!=='works')return;const width=wall.clientWidth;if(!width)return;
 const cols=columnCount(innerWidth),gap=innerWidth<=650?6:10,old=layoutStates.get(wall);
 const nodes=wall.children;const same=old&&old.width===width&&old.cols===cols&&old.gap===gap&&old.count<=nodes.length;
 const start=same?old.count:0;if(same&&start===nodes.length)return;
 const batch=Array.from(nodes).slice(start);const ratios=batch.map(b=>{const im=b.querySelector('img');return Number(im.getAttribute('width'))/Number(im.getAttribute('height'));});
 const layout=masonry(width,cols,gap,ratios,same?old.heights:null);
 wall.classList.add('enhanced');
 batch.forEach((b,i)=>{const p=layout.items[i];Object.assign(b.style,{left:p.x+'px',top:p.y+'px',width:p.width+'px',height:p.height+'px'});});
 wall.style.height=Math.max(0,layout.height)+'px';layoutStates.set(wall,{width,cols,gap,count:nodes.length,heights:layout.heights});
}
function layoutAll(){layoutWall(wallA);layoutWall(wallB);}
function queueLayout(){if(layoutQueued)return;layoutQueued=true;requestAnimationFrame(()=>{layoutQueued=false;layoutAll();markerPosition();if(dialog.open){updateZoom();fitArtworkTitle($('#detail-title'));}});}
function renderMore(){
 if(page!=='works'||shown>=view.length)return;const end=Math.min(shown+BATCH,view.length),first=shown===0;
 if(first)wallA=makeWall();else if(!wallB)wallB=makeWall();
 const wall=first?wallA:wallB,fragment=document.createDocumentFragment();
 for(;shown<end;shown++)fragment.append(createTile(view[shown]));
 wall.append(fragment);layoutWall(wall);if(shown===view.length&&category.value==='all'&&!search.value.trim()&&!gallery.querySelector('.partner'))installBanner();updateCount();checkMore();
}
function checkMore(){if(loadQueued||mode!=='wall'||page!=='works'||shown>=view.length||!all.length||!('IntersectionObserver' in window))return;loadQueued=true;requestAnimationFrame(()=>{loadQueued=false;if(mode==='wall'&&page==='works'&&shown<view.length&&rect(sentinel).top<innerHeight+400)renderMore();});}
function filter(){
 clearTimeout(filterTimer);filterTimer=0;categoryPicker?.sync();wallScroll=0;
 const q=search.value.trim().toLocaleLowerCase();view=all.filter(w=>(category.value==='all'||w.category===category.value)&&(!q||[w.title_de,w.title_en,w.year,w.category_de,w.category_en].join(' ').toLocaleLowerCase().includes(q)));
 spatial.setWorks(view,category.value==='all'&&!search.value.trim());if(wallA)resize?.unobserve(wallA);if(wallB)resize?.unobserve(wallB);gallery.replaceChildren();wallA=wallB=null;tileMap=new Map();shown=0;if(mode==='wall')renderMore();updateCount();if(!view.length){const p=document.createElement('p');p.className='empty';text(p,t('Keine Werke gefunden.','No works found.'));gallery.append(p);}
}
function frameGeometry(){const f={width:zoom.clientWidth,height:zoom.clientHeight};const inset=Math.min(f.width/8,f.height/8,innerHeight<=480||innerWidth<=800&&innerHeight>=innerWidth?14:24);return {frame:f,image:contain(f.width-2*inset,f.height-2*inset,Number(zoom.style.getPropertyValue('--ratio'))||1)};}
function updateZoom(){const {frame,image}=frameGeometry();if(image.width>0&&image.height>0){picture.style.width=image.width+'px';picture.style.height=image.height+'px';}zoomView=clampView(zoomView,frame,image);const on=zoomView.s>1.001;zoom.classList.toggle('zoomed',on);zoom.setAttribute('aria-pressed',String(on));zoom.setAttribute('aria-label',on?t('Gemälde anklicken für Gesamtansicht','Click artwork to fit'):t('Gemälde anklicken zum Zoomen','Click artwork to zoom'));picture.style.transform='translate3d('+zoomView.x+'px,'+zoomView.y+'px,0) scale('+zoomView.s+')';$('#zoom-toggle').setAttribute('aria-pressed',String(on));$('#zoom-toggle').setAttribute('aria-label',on?t('Gesamtansicht','Fit artwork'):t('Bild vergrößern','Zoom artwork'));text($('#zoom-label'),on?t('Gesamtansicht','Fit artwork'):t('Vergrössern','Zoom in'));text($('#detail-zoom-value'),Math.round(zoomView.s*100)+' %');$('#zoom-plus').setAttribute('d',on?'m15 15 5 5M7 10h6':'m15 15 5 5M7 10h6M10 7v6');}
function resetZoom(){zoomAnimation?.cancel();zoomAnimation=null;points.clear();gesture=null;pointerStart=null;lastTap=null;zoomView={s:1,x:0,y:0};updateZoom();}
function localAnchor(x,y){const r=rect(zoom);return {x:x-r.left-r.width/2,y:y-r.top-r.height/2};}
function stopZoomAnimation(){
 if(!zoomAnimation)return;
 const transform=getComputedStyle(picture).transform;
 if(transform!=='none'&&typeof DOMMatrixReadOnly==='function'){const m=new DOMMatrixReadOnly(transform);const {frame,image}=frameGeometry();zoomView=clampView({s:Math.hypot(m.a,m.b),x:m.e,y:m.f},frame,image);}
 zoomAnimation.cancel();zoomAnimation=null;updateZoom();
}
function changeZoom(s,anchor={x:0,y:0},delta={x:0,y:0},smooth=false){
 stopZoomAnimation();const {frame,image}=frameGeometry();const old=picture.style.transform;zoomView=zoomAt(zoomView,s,anchor,frame,image,delta);updateZoom();
 if(smooth&&!reduced.matches&&picture.animate){const animation=picture.animate([{transform:old||'none'},{transform:picture.style.transform}],{duration:MOTION.zoom,easing:MOTION.ease});zoomAnimation=animation;animation.finished.then(()=>{if(zoomAnimation===animation)zoomAnimation=null;}).catch(()=>{});}
}
function toggleZoom(anchor){if(phase!=='open')return;stopZoomAnimation();changeZoom(zoomView.s>1.01?1:2.2,anchor,undefined,true);}
function pair(){const [a,b]=Array.from(points.values());return {distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
zoom.addEventListener('pointerdown',e=>{
 if(phase!=='open'||(e.button!==0&&e.pointerType==='mouse'))return;
 if(!points.size){stopZoomAnimation();moved=false;gesture=null;pointerStart={x:e.clientX,y:e.clientY,multi:false,zoomed:zoomView.s>1.001,touch:e.pointerType==='touch'};}
 points.set(e.pointerId,{x:e.clientX,y:e.clientY});try{zoom.setPointerCapture(e.pointerId);}catch{}
 if(points.size>=2){moved=true;if(pointerStart)pointerStart.multi=true;gesture=pair();}
});
zoom.addEventListener('pointermove',e=>{
 const p=points.get(e.pointerId);if(!p)return;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;points.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(points.size>=2){const n=pair();if(gesture)changeZoom(zoomView.s*n.distance/gesture.distance,localAnchor(gesture.x,gesture.y),{x:n.x-gesture.x,y:n.y-gesture.y});gesture=n;moved=true;return;}
 const wasMoved=moved;if(pointerStart&&Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>=7)moved=true;
 if(zoomView.s>1.001&&moved)changeZoom(zoomView.s,{x:0,y:0},!wasMoved&&pointerStart?{x:e.clientX-pointerStart.x,y:e.clientY-pointerStart.y}:{x:dx,y:dy});
});
function endPointer(e,cancel=false){
 if(!points.has(e.pointerId))return;points.delete(e.pointerId);gesture=points.size>=2?pair():null;
 if(cancel&&pointerStart)pointerStart.multi=true;if(points.size)return;
 const start=pointerStart;pointerStart=null;if(!start)return;
 const intent=pointerIntent(e.clientX-start.x,e.clientY-start.y,{...start,cancelled:cancel||phase!=='open',multi:start.multi||moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<7});
 if(intent==='zoom')toggleZoom(localAnchor(e.clientX,e.clientY));else if(intent==='next')stepTo((pendingIndex>=0?pendingIndex:active)+1);else if(intent==='previous')stepTo((pendingIndex>=0?pendingIndex:active)-1);
}
zoom.addEventListener('pointerup',e=>endPointer(e));zoom.addEventListener('pointercancel',e=>endPointer(e,true));zoom.addEventListener('lostpointercapture',e=>{if(points.has(e.pointerId))endPointer(e,true);});
zoom.addEventListener('click',e=>{if(e.detail===0)toggleZoom();});
$('#zoom-toggle').addEventListener('click',()=>toggleZoom());
zoom.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();changeZoom(zoomView.s*Math.exp(-e.deltaY*.009),localAnchor(e.clientX,e.clientY));},{passive:false});
zoom.addEventListener('keydown',e=>{let handled=true;if(e.key==='+'||e.key==='=')changeZoom(zoomView.s*1.35,undefined,undefined,true);else if(e.key==='-')changeZoom(zoomView.s/1.35,undefined,undefined,true);else if(e.key==='0')changeZoom(1,undefined,undefined,true);else if(zoomView.s>1.001&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){changeZoom(zoomView.s,{x:0,y:0},{x:e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0,y:e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0});}else handled=false;if(handled){e.preventDefault();e.stopPropagation();}});
function fillMeta(w,i,{preserveScroll=false}={}){text($('#detail-title'),title(w));text($('#detail-category'),cat(w));text($('#detail-year'),w.year?String(w.year):'');picture.alt=title(w);const meta=$('#detail-meta');meta.replaceChildren();for(const [label,value] of [[t('Technik','Medium'),(lang==='en'&&w.technique_en)||w.technique_de],[t('Maße','Dimensions'),w.dimensions]]){if(!value)continue;const dt=document.createElement('dt'),dd=document.createElement('dd');text(dt,label);text(dd,value);meta.append(dt,dd);}text($('#position'),(i+1)+' / '+view.length);$('#prev').disabled=i===0;$('#next').disabled=i===view.length-1;meta.hidden=!meta.children.length;if(!preserveScroll)dialog.querySelector('.detail-info').scrollTop=0;fitArtworkTitle($('#detail-title'));}
function previewSource(i){return gallerySource(view[i],Math.min(600,innerWidth));}
function prefetchNeighbors(i){for(const j of [i-1,i+1])if(j>=0&&j<view.length)detailCache.load(previewSource(j),'low').catch(()=>{});}
function selectWork(i,src=null){
 if(i<0||i>=view.length)return;active=i;pendingIndex=i;const w=view[i],stamp=++imageVersion;
 imageAnim?.cancel();stopZoomAnimation();picture.style.visibility='';picture.style.opacity='1';
 zoom.style.setProperty('--ratio',String(w.width/w.height));picture.width=w.width;picture.height=w.height;picture.src=src||previewSource(i);resetZoom();fillMeta(w,i);
 const hi=detailSource(w);if(hi!==picture.getAttribute('src')){const img=new Image();img.src=hi;img.decode().then(()=>{if(stamp===imageVersion&&phase!=='closed'&&phase!=='closing')picture.src=hi;}).catch(()=>{});}
 prefetchNeighbors(i);
}
function clearWorkSwap({preserveVisual=false}={}){const elements=[picture,caption],opacities=elements.map(el=>preserveVisual?getComputedStyle(el).opacity:'1');for(const a of swapAnimations)a.cancel();swapAnimations=[];swapCompletion=Promise.resolve();elements.forEach((el,i)=>el.style.opacity=opacities[i]);}
function invalidateWorkSwap(options={}){++swapRequest;pendingIndex=active;dialog.removeAttribute('aria-busy');text($('#detail-status'),'');clearWorkSwap(options);}
function fadeWorkPair(to,duration){
 const elements=[picture,caption],from=elements.map(el=>Number(getComputedStyle(el).opacity));
 for(const a of swapAnimations)a.cancel();
 swapAnimations=[];
 elements.forEach((el,i)=>{el.style.opacity=String(to);if(!reduced.matches&&el.animate&&Math.abs(from[i]-to)>.001)swapAnimations.push(el.animate(workSwapFrames(from[i],to),{duration,easing:MOTION.ease}));});
 const own=swapAnimations;
 return Promise.allSettled(own.map(a=>a.finished)).then(()=>{if(swapAnimations===own)swapAnimations=[];});
}
async function commitWorkSwap(i,src,writeHistory,token){
 const session=++generation;stopFlight();clearSource();stopZoomAnimation();picture.style.visibility='';phase='open';
 const alive=()=>session===generation&&phase==='open'&&dialog.open;
 const valid=()=>alive()&&token===swapRequest;
 const timing=workSwapTiming(),animated=!reduced.matches&&typeof picture.animate==='function';
 if(animated){await fadeWorkPair(0,timing.out);if(!valid()){if(alive())await fadeWorkPair(1,MOTION.settle);return false;}}
 if(!valid())return false;
 // Update the decoded picture and every caption field together, while the
 // pair is fully concealed. The side rail never leaves its grid area.
 selectWork(i,src);
 if(writeHistory)history.replaceState(history.state,'',workHash(view[i]));
 if(animated){picture.style.opacity='0';caption.style.opacity='0';await fadeWorkPair(1,timing.enter);}
 return true;
}
function stopFlight(){const current=flight?rect(flight.el):null;if(flight){flight.animation.cancel();flight.el.remove();flight=null;}return current;}
function animateOpacity(el,existing,to,duration){const from=Number(getComputedStyle(el).opacity)||0;existing?.cancel();el.style.opacity=String(to);if(reduced.matches||!el.animate)return null;return el.animate([{opacity:from},{opacity:to}],{duration,easing:MOTION.ease});}
function runFlight(from,to,src,duration,token,done){
 if(reduced.matches||!from||!to||!from.width||!from.height||!to.width||!to.height||!dialog.animate){done();return;}
 const clone=document.createElement('img');clone.src=src;clone.alt='';clone.className='flip-image';clone.setAttribute('aria-hidden','true');Object.assign(clone.style,{left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px'});dialog.append(clone);picture.style.visibility='hidden';
 const animation=clone.animate([{transform:'translate3d('+(from.left-to.left)+'px,'+(from.top-to.top)+'px,0) scale('+from.width/to.width+','+from.height/to.height+')'},{transform:'none'}],{duration,easing:MOTION.ease,fill:'forwards'});
 flight={el:clone,animation};animation.finished.then(()=>{if(token!==generation)return;clone.remove();flight=null;done();}).catch(()=>{});
}
function clearSource(){activeSource?.classList.remove('art-in-flight');activeSource=null;}
function openDetail(i,button=null,writeHistory=true){
 pageJourney.cancel();
 if(i<0||i>=view.length)return;setDockPanel(null);suspendViewing();
 if(dialog.open&&phase!=='closing'){if(i!==pendingIndex)stepTo(i,writeHistory);return;}
 spatial.freeze();const reversing=phase==='closing';const prior=stopFlight();const from=prior||(button?rect(button.querySelector('img')):null);const token=++generation;clearSource();activeSource=button;if(button)button.classList.add('art-in-flight');
 if(!reversing){opener=button||document.activeElement;savedScroll=window.scrollY;}
 invalidateWorkSwap();selectWork(i,button?.querySelector('img')?.currentSrc||null);phase='opening';
 if(!dialog.open){panel.style.opacity='0';scrim.style.opacity='0';dialog.append($('#language'));dialog.showModal();document.documentElement.style.overflow='hidden';dialog.querySelector('.detail-info').scrollTop=0;}
 if(writeHistory){const h=workHash(view[i]);if(history.state?.galleryEntry)history.replaceState(history.state,'',h);else history.pushState({galleryEntry:true},'',h);}
 $('#close').focus({preventScroll:true});panelAnim=animateOpacity(panel,panelAnim,1,MOTION.cross);scrimAnim=animateOpacity(scrim,scrimAnim,1,MOTION.cross);
 updateZoom();fitArtworkTitle($('#detail-title'));const to=rect(picture);const done=()=>{if(token!==generation)return;picture.style.visibility='';phase='open';};
 if(visibleRect(from,innerWidth,innerHeight))runFlight(from,to,button?.querySelector('img')?.currentSrc||picture.src,MOTION.enter,token,done);else done();
}
function finishClose(token,restore){
 if(token!==generation)return;invalidateWorkSwap();stopFlight();panelAnim?.cancel();scrimAnim?.cancel();imageAnim?.cancel();picture.style.visibility='';picture.style.opacity='1';dialog.close();document.body.append($('#language'));clearSource();spatial.resume();document.documentElement.style.overflow='';phase='closed';active=-1;pendingIndex=-1;imageVersion++;resetZoom();resetCopy();if(restore&&page==='works'){window.scrollTo(0,savedScroll);if(opener?.isConnected)opener.focus({preventScroll:true});else focusDockButton(dockHome);}opener=null;syncViewing();
}
function closeDetail(immediate=false){
 if(!dialog.open)return;if(phase==='closing'&&!immediate)return;const token=++generation;invalidateWorkSwap({preserveVisual:true});stopZoomAnimation();const prior=stopFlight(),wasZoomed=zoomView.s>1.001,partlyFaded=Number(getComputedStyle(picture).opacity)<.98;const from=wasZoomed||partlyFaded?null:prior||rect(picture);phase='closing';imageVersion++;imageAnim?.cancel();const w=view[active],key=w&&workKey(w),tile=w&&(activeSource?.isConnected&&activeSource.dataset.key===key?activeSource:(mode==='space'?spatial.findTile(key):tileMap.get(key)));const target=tile&&rect(tile.querySelector('img'));
 if(immediate||reduced.matches){finishClose(token,!immediate);return;}
 panelAnim=animateOpacity(panel,panelAnim,0,MOTION.exit);scrimAnim=animateOpacity(scrim,scrimAnim,0,MOTION.exit);
 const done=()=>finishClose(token,true);
 if(visibleRect(target,innerWidth,innerHeight)&&from)runFlight(from,target,picture.src,MOTION.exit,token,done);else if(panelAnim)panelAnim.finished.then(done).catch(()=>{});else done();
}
function requestClose(){if(!dialog.open||phase==='closing')return;closeDetail();if(history.state?.galleryEntry)history.back();else history.replaceState({galleryPage:'works'},'','#works');}
async function stepTo(n,writeHistory=true){
 if(n<0||n>=view.length||phase==='closing'||phase==='closed')return;
 if(n===pendingIndex)return;const token=++swapRequest;pendingIndex=n;
 if(n===active){dialog.removeAttribute('aria-busy');text($('#detail-status'),'');return;}
 dialog.setAttribute('aria-busy','true');text($('#detail-status'),t('Werk wird geladen …','Loading artwork …'));
 const source=previewSource(n);
 try{await detailCache.load(source,'high');await swapCompletion;
  if(token!==swapRequest||phase==='closing'||phase==='closed'||!dialog.open)return;
  const task=commitWorkSwap(n,source,writeHistory,token);swapCompletion=task.catch(()=>{});await task;if(token===swapRequest)text($('#detail-status'),'');
 }catch{if(token===swapRequest){pendingIndex=active;text($('#detail-status'),t('Werk konnte nicht geladen werden.','Artwork could not be loaded.'));}}
 finally{if(token===swapRequest)dialog.removeAttribute('aria-busy');}
}
function openEditorialPage(hash,{animate=true}={}){
 const target=hash==='#termine'?'exhibitions':'about',destination=hash.slice(1);
 if(currentDestination===destination&&page===target&&!pageJourney.pending())return Promise.resolve(false);
 if(pageJourney.pending()===destination)return Promise.resolve(false);
 finishPreview({settle:true});if(dialog.open)closeDetail(true);
 const journey=pageJourney.run(destination,()=>{currentDestination=destination;switchPage(target,{restore:false});window.scrollTo(0,0);updateGalleryControls();},{immediate:!animate,profile:EDITORIAL_JOURNEY,beforeReveal:()=>animateEditorialArrival(document.getElementById(target),reduced)});
 syncViewing();journey.then(syncViewing,syncViewing);return journey;
}
function route({initial=false}={}){
 setDockPanel(null);if(location.hash==='#termine'||location.hash==='#kuenstler'){openEditorialPage(location.hash,{animate:!initial});return;}const r=routeHash(location.hash);
 if(r.key){pageJourney.cancel();currentDestination='works';switchPage('works');if(!all.length)return;let i=view.findIndex(w=>workKey(w)===r.key);if(i<0&&byKey.has(r.key)){search.value='';category.value='all';filter();i=view.findIndex(w=>workKey(w)===r.key);}if(i>=0){if(dialog.open&&i===active&&phase!=='closing'){if(pendingIndex!==active)stepTo(i,false);return;}openDetail(i,(mode==='space'?spatial.findTile(r.key):tileMap.get(r.key))||null,false);}else{closeDetail();history.replaceState({galleryPage:'works'},'','#works');}}
 else{const wasOpen=dialog.open;if(wasOpen)closeDetail(r.page!=='works'||mode==='wall'&&r.page!==page);if((wasOpen||initial)&&r.page==='works'){currentDestination='works';switchPage('works');return;}if(!initial&&r.page===currentDestination&&!pageJourney.pending())return;navigate(r.page,{animate:!initial});}
}
gallery.addEventListener('click',e=>{const b=e.target.closest('.art');if(!b||b.classList.contains('failed'))return;const i=view.findIndex(w=>workKey(w)===b.dataset.key);openDetail(i,b);});
gallery.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement){const b=e.target.closest('.art');if(b){b.classList.add('failed');b.disabled=true;}}},true);
more.addEventListener('click',renderMore);category.addEventListener('change',filter);search.addEventListener('input',e=>{if(e.isComposing)return;clearTimeout(filterTimer);filterTimer=setTimeout(filter,95);});search.addEventListener('compositionend',()=>{clearTimeout(filterTimer);filterTimer=setTimeout(filter,95);});
$('#contact-form').addEventListener('submit',e=>{e.preventDefault();const form=e.currentTarget;if(!form.reportValidity())return;const data=Object.fromEntries(new FormData(form));const status=$('#contact-status');status.hidden=false;status.textContent=t('Bitte senden Sie den vorbereiteten Entwurf in Ihrem E-Mail-Programm ab.','Please send the prepared draft in your email application.');location.href=contactDraft(data,lang);});
document.addEventListener('click',e=>{const button=e.target.closest('.language-switch [data-lang]');if(!button||button.dataset.lang===lang)return;lang=button.dataset.lang==='en'?'en':'de';applyLanguage();});
$('#close').addEventListener('click',requestClose);scrim.addEventListener('click',requestClose);
dialog.addEventListener('cancel',e=>{e.preventDefault();requestClose();});
$('#prev').addEventListener('click',()=>stepTo((pendingIndex>=0?pendingIndex:active)-1));$('#next').addEventListener('click',()=>stepTo((pendingIndex>=0?pendingIndex:active)+1));
document.addEventListener('keydown',e=>{if(e.defaultPrevented||!dialog.open||phase==='closing'||e.target instanceof HTMLInputElement)return;if(e.key==='ArrowLeft'){e.preventDefault();stepTo((pendingIndex>=0?pendingIndex:active)-1);}if(e.key==='ArrowRight'){e.preventDefault();stepTo((pendingIndex>=0?pendingIndex:active)+1);}});

window.addEventListener('popstate',route);window.addEventListener('hashchange',route);
window.addEventListener('resize',queueLayout,{passive:true});
if('ResizeObserver' in window){resize=new ResizeObserver(queueLayout);resize.observe(nav);resize.observe(zoom);}
document.fonts?.ready.then(()=>{markerPosition();if(dialog.open)fitArtworkTitle($('#detail-title'));});document.fonts?.addEventListener?.('loadingdone',()=>{if(dialog.open)queueLayout();});
async function init(){
 mountTheme({reduced});
 installMotionPreview({onFinish:()=>{spatial.finishIntro();maybeGuide();syncViewing();},reduced});document.documentElement.classList.add('js-ready');switchPage('works',{restore:false});
 try{const r=await fetch('/works.json');if(!r.ok)throw Error('Gallery unavailable');all=await r.json();guide.setWorks(all);byKey=new Map(all.map(w=>[workKey(w),w]));view=all;wallA=gallery.querySelector('.wall');shown=gallery.querySelectorAll('.art').length;
 gallery.querySelectorAll('.art').forEach(b=>tileMap.set(b.dataset.key,b));if(wallA){resize?.observe(wallA);layoutWall(wallA);}updateCategories();
 if(shown&&shown===view.length)installBanner();updateCount();spatial.setWorks(view);setupDock();setMode('space');document.getElementById('initial-identity')?.remove();if(reduced.matches)spatial.finishIntro();if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))checkMore();},{rootMargin:'400px'});observer.observe(sentinel);}
 startPublicEvents();route({initial:true});if(!document.documentElement.classList.contains('canvas-preview')||document.documentElement.classList.contains('canvas-complete'))maybeGuide();checkMore();const lab=new URLSearchParams(location.search).get('lab');if(lab&&['about','exhibitions','partner','contact','simulation'].includes(lab))navigate(lab,{animate:false});if(lab==='filter')setDockPanel('filter');if(lab==='detail'&&view.length)openDetail(0,spatial.findTile(workKey(view[0])),false);if(lab==='dock')setDockPanel('menu');if(lab==='guide')guide.open({manual:true});syncViewing();
 }catch(e){console.error(e);finishPreview();document.getElementById('initial-identity')?.remove();text(count,t('Galerie konnte nicht geladen werden.','Gallery could not be loaded.'));more.hidden=true;}
}
init();
