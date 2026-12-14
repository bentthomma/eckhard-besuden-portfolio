import {MOTION,motionProperties,columnCount,masonry,contain,clampView,zoomAt,routeHash,workKey,workHash,visibleRect} from './gallery-core.mjs';
import {createSpatial} from './components/spatial-gallery.mjs';
import {startPublicEvents} from './components/exhibitions-live.mjs';
import {gallerySource,detailSource} from './components/image-loader.mjs';
import {installMotionPreview,syncPreviewElement,finishPreview} from './components/intro-motion.mjs';
import {mountDamicoPill} from './components/damico-pill.mjs';
import {mountCategoryPicker} from './components/category-picker.mjs';
import {createDetailCache,pointerIntent,workSwapFrames} from './components/detail-transitions.mjs';
import {contactDraft} from './components/contact-draft.mjs';
import {createPaperJourney} from './components/paper-journey.mjs';
import {GALLERY_ZOOM,shouldNavigate} from './components/gallery-camera.mjs';
import {mountGalleryGuide} from './components/gallery-guide.mjs';
import {mountAdaptiveZoomPill} from './components/adaptive-zoom-pill.mjs';
'use strict';
for(const [name,value] of Object.entries(motionProperties()))document.documentElement.style.setProperty(name,value);
const $=s=>document.querySelector(s);
const gallery=$('#gallery'),more=$('#more'),sentinel=$('#sentinel'),search=$('#search'),category=$('#category'),count=$('#count');
const dialog=$('#detail'),panel=dialog.querySelector('.detail-panel'),scrim=dialog.querySelector('.detail-scrim'),picture=$('#detail-image'),zoom=$('#zoom');
const nav=$('#navigation'),marker=nav.querySelector('.nav-marker'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let mode='wall',activeSource=null,wallScroll=0,currentDestination='works';
const pageJourney=createPaperJourney($('#site-journey-veil'),reduced);
const dock=$('#gallery-dock'),dockMenu=$('#dock-menu'),dockFilter=$('#dock-filter'),dockHome=$('#dock-home'),dockSimulation=$('#dock-simulation'),dockSearch=$('#dock-search'),dockMore=$('#dock-more');
let dockPanel=null,damicoPill=null,categoryPicker=null,filterTimer=0,adaptiveZoomPill=null;const dockAnimations=new Map(),dockItemAnimations=new Map();const dockSurface=dock.querySelector('.dock-surface');
function focusDockButton(button){(damicoPill?.button(button===dockHome?'home':button===dockSearch?'search':'menu')||button).focus({preventScroll:true});}
const spatial=createSpatial({stage:$('#spatial-stage'),plane:$('#spatial-plane'),empty:$('#space-empty'),onOpen:(i,b)=>openDetail(i,b),getTitle:w=>title(w),getLanguage:()=>lang,reduced,onScale:updateGalleryScale,onInteraction:event=>adaptiveZoomPill?.interaction(event)});
const pages=['works','exhibitions','about','partner','contact','simulation'],BATCH=20,positions=Object.fromEntries(pages.map(p=>[p,0]));
let all=[],view=[],hiddenIds=new Set(),byKey=new Map(),tileMap=new Map(),shown=0,lang='de',page='works',active=-1,opener=null,savedScroll=0,phase='closed',generation=0,flight=null,panelAnim=null,scrimAnim=null,imageAnim=null,imageVersion=0,copyVersion=0,wallA=null,wallB=null,layoutStates=new WeakMap(),observer=null,resize=null,layoutQueued=false,loadQueued=false,zoomView={s:1,x:0,y:0},points=new Map(),moved=false,lastTap=null,gesture=null;
let zoomAnimation=null,pointerStart=null,pendingIndex=-1,swapRequest=0,swapAnimations=[],swapGhosts=[],swapCompletion=Promise.resolve();
const detailCache=createDetailCache(),caption=dialog.querySelector('.detail-caption'),detailNav=dialog.querySelector('.detail-nav');
history.scrollRestoration='manual';
const t=(de,en)=>lang==='en'?en:de;
const guideDialog=$('#gallery-guide'),galleryControls=$('#gallery-controls');
adaptiveZoomPill=mountAdaptiveZoomPill({root:galleryControls,openButton:$('#gallery-controls-open'),compactValue:$('#gallery-controls-compact-value'),reduced,getLanguage:()=>lang});
const guide=mountGalleryGuide({dialog:guideDialog,reduced,getLanguage:()=>lang,canOpen:()=>Boolean(all.length&&page==='works'&&mode==='space'&&['works','exhibitions','about','partner'].includes(currentDestination)&&!pageJourney.pending()&&!dockPanel&&!document.querySelector('dialog[open]')),onOpen:()=>{spatial.freeze();guideDialog.append($('#language'));adaptiveZoomPill?.setBlocked(true);updateGalleryControls();},onClose:()=>{document.body.append($('#language'));spatial.resume();adaptiveZoomPill?.setBlocked(false);updateGalleryControls();$('#guide-help')?.focus({preventScroll:true});}});
function updateGalleryScale(value=1){const percent=Math.round(value*100);$('#gallery-scale-reset').textContent=percent+'%';$('#gallery-controls-compact-value').textContent=percent+'%';$('#gallery-controls-open').setAttribute('aria-label',t('Zoomsteuerung öffnen, '+percent+' Prozent','Open zoom controls, '+percent+' percent'));$('#gallery-minus').disabled=value<=GALLERY_ZOOM.min+.002;$('#gallery-plus').disabled=value>=GALLERY_ZOOM.max-.002;}
function updateGalleryControls(){
 const cameraContext=page==='works'&&mode==='space'&&['works','exhibitions','about','partner'].includes(currentDestination);
 const overlayOpen=Boolean(document.querySelector('dialog[open]'));
 if(adaptiveZoomPill){adaptiveZoomPill.setContext(cameraContext&&!overlayOpen);adaptiveZoomPill.setBlocked(Boolean(dockPanel||pageJourney.pending()||overlayOpen));}
 else galleryControls.hidden=!cameraContext;
}
const galleryDialogObserver=new MutationObserver(updateGalleryControls);
galleryDialogObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
function setWheelMode(mode){const value=spatial.setWheelMode(mode);$('#wheel-scroll').setAttribute('aria-pressed',String(value==='scroll'));$('#wheel-zoom').setAttribute('aria-pressed',String(value==='zoom'));}
const adaptivePointers=new Set();
spatial.stage.addEventListener('pointerdown',event=>{adaptivePointers.add(event.pointerId);adaptiveZoomPill?.setGestureActive(true)},{capture:true});
window.addEventListener('pointerup',event=>{adaptivePointers.delete(event.pointerId);adaptiveZoomPill?.setGestureActive(adaptivePointers.size>0)},{capture:true});
window.addEventListener('pointercancel',event=>{adaptivePointers.delete(event.pointerId);adaptiveZoomPill?.setGestureActive(adaptivePointers.size>0)},{capture:true});
window.addEventListener('blur',()=>{adaptivePointers.clear();adaptiveZoomPill?.setGestureActive(false)});
$('#wheel-scroll').addEventListener('click',()=>setWheelMode('scroll'));$('#wheel-zoom').addEventListener('click',()=>setWheelMode('zoom'));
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
function navigate(next,{animate=true,force=false}={}){if(!pages.includes(next))next='works';if(!shouldNavigate(currentDestination,next,pageJourney.pending(),force))return Promise.resolve(false);finishPreview({settle:true});return pageJourney.run(next,()=>commitNavigation(next,force),{immediate:!animate});}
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
nav.addEventListener('click',e=>{const a=e.target.closest('a');if(a?.id==='pilot-studio-link')return;if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();const next=routeHash(a.hash).page;if(!shouldNavigate(currentDestination,next,pageJourney.pending())){setDockPanel(null);return;}history.pushState({galleryPage:next},'',a.hash);navigate(next);setDockPanel(null);});
$('.wordmark').addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();if(page!=='works'){history.pushState({galleryPage:'works'},'','#works');navigate('works');}else if(mode==='space')navigate('works');else window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});setDockPanel(null);});
function syncDockSurface(){
 if(!dock.classList.contains('continuous-dock')||dock.hidden)return;
 const base=dock.querySelector('.dock-pill'),panel=dockPanel==='menu'?dockMenu:dockPanel==='filter'?dockFilter:null;
 const width=panel&&!panel.hidden?panel.offsetWidth:base.offsetWidth,height=panel&&!panel.hidden?panel.offsetHeight:base.offsetHeight;
 if(width&&height){dockSurface.style.width=width+'px';dockSurface.style.height=height+'px';dockSurface.style.borderRadius=panel?'30px':(height/2)+'px';}
}
function staggerDockItems(el,id){
 for(const a of dockItemAnimations.get(el)||[])a.cancel();
 const items=id==='menu'?[...el.querySelectorAll('#navigation a')]:[el.querySelector('.category-picker'),el.querySelector('#search'),el.querySelector('#space-reset')];
 const animations=items.filter(Boolean).map((node,i)=>node.animate([{opacity:0,transform:'translate3d(0,6px,0)'},{opacity:1,transform:'none'}],{duration:500,delay:220+i*65,easing:MOTION.ease,fill:'backwards'}));dockItemAnimations.set(el,animations);
}
function setDockPanel(next,{focus=false}={}){
 if(!dock||dock.hidden||dockPanel===next)return;
 const previous=dockPanel;dockPanel=next;dock.dataset.panel=next||'';if(next!=='filter')categoryPicker?.setOpen(false);
 updateGalleryControls();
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
 dockMenu.append(nav);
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
document.addEventListener('pointerdown',e=>{if(!dock.hidden&&!e.target.closest('#language'))spatial.finishIntro();if(dockPanel&&!dock.contains(e.target)&&!dialog.open)setDockPanel(null);},{capture:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dockPanel&&!dialog.open){e.preventDefault();setDockPanel(null,{focus:true});}});
function updateCategories(){const chosen=category.value;category.replaceChildren(new Option(t('Alle Werke','All works'),'all'));const cats=new Map(all.map(w=>[w.category,cat(w)]));for(const [key,label] of cats)category.add(new Option(label,key));category.value=Array.from(category.options).some(o=>o.value===chosen)?chosen:'all';categoryPicker?.sync();}
function setMode(next){if(next!=='space'&&next!=='wall')return;const changed=mode!==next;if(changed&&page==='works'&&mode==='wall')wallScroll=window.scrollY;mode=next;$('#spatial-view').hidden=mode!=='space';$('#flat-view').hidden=mode!=='wall';$('#space-hint').hidden=mode!=='space';$('#space-reset').hidden=mode!=='space';updateFullscreen();spatial.setActive(page==='works'&&mode==='space');markerPosition();if(page==='works'&&mode==='wall'){if(!shown&&view.length)renderMore();layoutAll();if(changed)window.scrollTo(0,wallScroll);checkMore();}else if(page==='works')window.scrollTo(0,0);}
$('#space-reset').addEventListener('click',()=>{setDockPanel(null);if(location.hash!=='#works')history.pushState({galleryPage:'works'},'','#works');navigate('works',{force:true});});
function updateCount(){text(count,t(shown+' von '+view.length+' Werken',shown+' of '+view.length+' works'));more.hidden=shown>=view.length;sentinel.hidden=shown>=view.length;}
function resetCopy(){}
function applyLanguage(){
 document.documentElement.lang=lang;translate();guide.setLanguage();updateGalleryScale(spatial.stats().zoom);galleryControls.setAttribute('aria-label',t('Bilderwand bedienen','Artwork wall controls'));$('#wheel-scroll').title=t('Scrollen','Scroll');for(const [id,label] of [['gallery-minus',t('Herauszoomen','Zoom out')],['gallery-plus',t('Hineinzoomen','Zoom in')],['gallery-scale-reset',t('Originalgrösse','Original size')],['guide-help',t('Anleitung zur Bilderwand','Artwork wall guide')],['guide-close',t('Schliessen','Close')]]){$('#'+id).setAttribute('aria-label',label);$('#'+id).title=label;}search.placeholder=t('Werk suchen','Find artwork');category.setAttribute('aria-label',t('Kategorie','Category'));
 dock.querySelector('.dock-pill').setAttribute('aria-label',t('Galerie-Navigation','Gallery navigation'));dockHome.setAttribute('aria-label',t('Werke','Works'));dockHome.title=t('Werke','Works');dockSimulation.setAttribute('aria-label',t('Galeriesimulation','Gallery simulation'));dockSimulation.title=t('Simulation','Simulation');dockSearch.setAttribute('aria-label',t('Galerie suchen und filtern','Search and filter gallery'));dockSearch.title=t('Filter','Filter');dockMore.setAttribute('aria-label',t('Menü','Menu'));dockMore.title=t('Menü','Menu');nav.setAttribute('aria-label',t('Hauptnavigation','Main navigation'));document.querySelectorAll('.language-switch [data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
 $('#close').setAttribute('aria-label',t('Schließen','Close'));$('#prev').setAttribute('aria-label',t('Vorheriges Werk','Previous artwork'));$('#next').setAttribute('aria-label',t('Nächstes Werk','Next artwork'));zoom.setAttribute('aria-label',t('Gemälde anklicken zum Zoomen','Click artwork to zoom'));
 updateCategories();for(const [k,b] of tileMap){const w=byKey.get(k);if(w){b.setAttribute('aria-label',title(w));b.querySelector('img').alt=title(w);text(b.querySelector('.art-label'),title(w));}}updateCount();spatial.setLanguage();damicoPill?.setLanguage(lang);$('#spatial-stage').setAttribute('aria-label',t('Interaktive Bilderwand. Mit den Pfeiltasten bewegen, mit Tab ein Werk wählen.','Interactive image wall. Use arrows to move and Tab to select artwork.'));$('#space-reset').setAttribute('aria-label',t('Galerie zur Mitte zurücksetzen','Return to the gallery centre'));updateZoom();resetCopy();if(active>=0&&dialog.open)fillMeta(view[active],active);const empty=gallery.querySelector('.empty');if(empty)text(empty,t('Keine Werke gefunden.','No works found.'));markerPosition();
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
function queueLayout(){if(layoutQueued)return;layoutQueued=true;requestAnimationFrame(()=>{layoutQueued=false;layoutAll();markerPosition();if(dialog.open)updateZoom();});}
function renderMore(){
 if(page!=='works'||shown>=view.length)return;const end=Math.min(shown+BATCH,view.length),first=shown===0;
 if(first)wallA=makeWall();else if(!wallB)wallB=makeWall();
 const wall=first?wallA:wallB,fragment=document.createDocumentFragment();
 for(;shown<end;shown++)fragment.append(createTile(view[shown]));
 wall.append(fragment);layoutWall(wall);if(shown===view.length&&category.value==='all'&&!search.value.trim()&&!gallery.querySelector('.partner'))installBanner();updateCount();checkMore();
}
function checkMore(){if(loadQueued||mode!=='wall'||page!=='works'||shown>=view.length||!all.length||!('IntersectionObserver' in window))return;loadQueued=true;requestAnimationFrame(()=>{loadQueued=false;if(mode==='wall'&&page==='works'&&shown<view.length&&rect(sentinel).top<innerHeight+400)renderMore();});}
function matchesFilter(w){const q=search.value.trim().toLocaleLowerCase(),id=w._studioId||w.path;return !hiddenIds.has(id)&&(category.value==='all'||w.category===category.value)&&(!q||[w.title_de,w.title_en,w.year,w.category_de,w.category_en].join(' ').toLocaleLowerCase().includes(q))}
function filter(){
 clearTimeout(filterTimer);filterTimer=0;categoryPicker?.sync();wallScroll=0;
 view=all.filter(matchesFilter);
 spatial.setWorks(view,category.value==='all'&&!search.value.trim());if(wallA)resize?.unobserve(wallA);if(wallB)resize?.unobserve(wallB);gallery.replaceChildren();wallA=wallB=null;tileMap=new Map();shown=0;if(mode==='wall')renderMore();updateCount();if(!view.length){const p=document.createElement('p');p.className='empty';text(p,t('Keine Werke gefunden.','No works found.'));gallery.append(p);}
}
function frameGeometry(){const f={width:zoom.clientWidth,height:zoom.clientHeight};return {frame:f,image:contain(f.width,f.height,Number(zoom.style.getPropertyValue('--ratio'))||1)};}
function updateZoom(){const {frame,image}=frameGeometry();if(image.width>0&&image.height>0){picture.style.width=image.width+'px';picture.style.height=image.height+'px';}zoomView=clampView(zoomView,frame,image);const on=zoomView.s>1.001;zoom.classList.toggle('zoomed',on);zoom.setAttribute('aria-pressed',String(on));zoom.setAttribute('aria-label',on?t('Gemälde anklicken für Gesamtansicht','Click artwork to fit'):t('Gemälde anklicken zum Zoomen','Click artwork to zoom'));picture.style.transform='translate3d('+zoomView.x+'px,'+zoomView.y+'px,0) scale('+zoomView.s+')';$('#zoom-toggle').setAttribute('aria-pressed',String(on));$('#zoom-toggle').setAttribute('aria-label',on?t('Gesamtansicht','Fit artwork'):t('Bild vergrößern','Zoom artwork'));text($('#zoom-label'),on?t('Original','Fit'):'Zoom');$('#zoom-plus').setAttribute('d',on?'m15 15 5 5M7 10h6':'m15 15 5 5M7 10h6M10 7v6');}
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
function fillMeta(w,i){inlineEditor?.setWork(w);text($('#detail-title'),title(w));text($('#detail-category'),cat(w));text($('#detail-year'),w.year?String(w.year):'');picture.alt=title(w);const meta=$('#detail-meta');meta.replaceChildren();for(const [label,value] of [[t('Technik','Medium'),(lang==='en'&&w.technique_en)||w.technique_de],[t('Maße','Dimensions'),w.dimensions],[t('Beschreibung','Description'),(lang==='en'&&w.description_en)||w.description_de]]){if(!value)continue;const dt=document.createElement('dt'),dd=document.createElement('dd');text(dt,label);text(dd,value);meta.append(dt,dd);}text($('#position'),(i+1)+' / '+view.length);$('#prev').disabled=i===0;$('#next').disabled=i===view.length-1;$('#detail-extra').hidden=!meta.children.length;}
function previewSource(i){return gallerySource(view[i],Math.min(600,innerWidth));}
function prefetchNeighbors(i){for(const j of [i-1,i+1])if(j>=0&&j<view.length)detailCache.load(previewSource(j),'low').catch(()=>{});}
function selectWork(i,src=null){
 if(i<0||i>=view.length)return;active=i;pendingIndex=i;const w=view[i],stamp=++imageVersion;
 imageAnim?.cancel();stopZoomAnimation();picture.style.visibility='';picture.style.opacity='1';
 zoom.style.setProperty('--ratio',String(w.width/w.height));panel.style.setProperty('--detail-ratio',String(w.width/w.height));picture.width=w.width;picture.height=w.height;picture.src=src||previewSource(i);resetZoom();fillMeta(w,i);
 const hi=detailSource(w);if(hi!==picture.getAttribute('src')){const img=new Image();img.src=hi;img.decode().then(()=>{if(stamp===imageVersion&&phase!=='closed'&&phase!=='closing')picture.src=hi;}).catch(()=>{});}
 prefetchNeighbors(i);
}
function clearWorkSwap(){for(const a of swapAnimations)a.cancel();for(const e of swapGhosts)e.remove();swapAnimations=[];swapGhosts=[];swapCompletion=Promise.resolve();caption.style.opacity='';picture.style.opacity='1';}
function invalidateWorkSwap(){++swapRequest;pendingIndex=active;dialog.removeAttribute('aria-busy');clearWorkSwap();}
function fixedGhost(element,rect){
 const ghost=element.cloneNode(true);ghost.removeAttribute('id');ghost.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));ghost.classList.add('detail-ghost');ghost.setAttribute('aria-hidden','true');ghost.inert=true;
 Object.assign(ghost.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
 dialog.append(ghost);swapGhosts.push(ghost);return ghost;
}
function imageGhost(){
 const source=flight?.el||picture,from=source.getBoundingClientRect(),frame=flight?from:zoom.getBoundingClientRect();
 const wrap=document.createElement('div');wrap.className='detail-ghost detail-image-ghost';wrap.setAttribute('aria-hidden','true');
 Object.assign(wrap.style,{left:frame.left+'px',top:frame.top+'px',width:frame.width+'px',height:frame.height+'px'});
 const im=document.createElement('img');im.alt='';im.src=source.currentSrc||source.src;Object.assign(im.style,{left:(from.left-frame.left)+'px',top:(from.top-frame.top)+'px',width:from.width+'px',height:from.height+'px'});wrap.append(im);dialog.append(wrap);swapGhosts.push(wrap);return wrap;
}
function commitWorkSwap(i,src,writeHistory){
 const direction=i>active?1:-1;clearWorkSwap();stopZoomAnimation();
 const animate=!reduced.matches&&picture.animate;
 const oldNav=detailNav.getBoundingClientRect(),oldCaption=caption.getBoundingClientRect();
 const ghostImage=animate?imageGhost():null,ghostCaption=animate?fixedGhost(caption,oldCaption):null;
 ++generation;stopFlight();clearSource();phase='open';selectWork(i,src);
 if(writeHistory)history.replaceState(history.state,'',workHash(view[i]));
 if(!animate)return;
 const newNav=detailNav.getBoundingClientRect(),frames=workSwapFrames(direction),opts=frames.options;
 swapAnimations=[picture.animate(frames.image,opts),caption.animate(frames.caption,opts),ghostImage.animate(frames.oldImage,opts),ghostCaption.animate(frames.oldCaption,opts),$('#position').animate(frames.image,opts)];
 const dx=oldNav.left-newNav.left,dy=oldNav.top-newNav.top;
 if(Math.abs(dx)+Math.abs(dy)>1)swapAnimations.push(detailNav.animate([{transform:`translate3d(${dx}px,${dy}px,0)`},{transform:'none'}],opts));
 const own=swapAnimations,ghosts=swapGhosts.slice();
 swapCompletion=Promise.allSettled(own.map(a=>a.finished)).then(()=>{for(const ghost of ghosts)ghost.remove();if(swapAnimations===own){swapAnimations=[];swapGhosts=[];}});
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
 if(i<0||i>=view.length)return;setDockPanel(null);
 if(dialog.open&&phase!=='closing'){if(i!==pendingIndex)stepTo(i,writeHistory);return;}
 spatial.freeze();const reversing=phase==='closing';const prior=stopFlight();const from=prior||(button?rect(button.querySelector('img')):null);const token=++generation;clearSource();activeSource=button;if(button)button.classList.add('art-in-flight');
 if(!reversing){opener=button||document.activeElement;savedScroll=window.scrollY;}
 invalidateWorkSwap();selectWork(i,button?.querySelector('img')?.currentSrc||null);phase='opening';
 if(!dialog.open){panel.style.opacity='0';scrim.style.opacity='0';dialog.append($('#language'));dialog.showModal();updateGalleryControls();document.documentElement.style.overflow='hidden';panel.scrollTop=0;}
 if(writeHistory){const h=workHash(view[i]);if(history.state?.galleryEntry)history.replaceState(history.state,'',h);else history.pushState({galleryEntry:true},'',h);}
 $('#close').focus({preventScroll:true});updateGalleryControls();panelAnim=animateOpacity(panel,panelAnim,1,MOTION.cross);scrimAnim=animateOpacity(scrim,scrimAnim,1,MOTION.cross);
 updateZoom();const to=rect(picture);const done=()=>{if(token!==generation)return;picture.style.visibility='';phase='open';};
 if(visibleRect(from,innerWidth,innerHeight))runFlight(from,to,button?.querySelector('img')?.currentSrc||picture.src,MOTION.enter,token,done);else done();
}
function finishClose(token,restore){
 if(token!==generation)return;inlineEditor?.reset();invalidateWorkSwap();stopFlight();panelAnim?.cancel();scrimAnim?.cancel();imageAnim?.cancel();picture.style.visibility='';picture.style.opacity='1';dialog.close();updateGalleryControls();document.body.append($('#language'));clearSource();spatial.resume();document.documentElement.style.overflow='';phase='closed';active=-1;pendingIndex=-1;imageVersion++;resetZoom();resetCopy();if(restore&&page==='works'){window.scrollTo(0,savedScroll);if(opener?.isConnected)opener.focus({preventScroll:true});else focusDockButton(dockHome);}opener=null;
}
function closeDetail(immediate=false){
 if(!dialog.open)return;if(phase==='closing'&&!immediate)return;const token=++generation;invalidateWorkSwap();stopZoomAnimation();const prior=stopFlight(),wasZoomed=zoomView.s>1.001;const from=wasZoomed?null:prior||rect(picture);phase='closing';imageVersion++;imageAnim?.cancel();const w=view[active],key=w&&workKey(w),tile=w&&(activeSource?.isConnected&&activeSource.dataset.key===key?activeSource:(mode==='space'?spatial.findTile(key):tileMap.get(key)));const target=tile&&rect(tile.querySelector('img'));
 if(immediate||reduced.matches){finishClose(token,!immediate);return;}
 panelAnim=animateOpacity(panel,panelAnim,0,MOTION.exit);scrimAnim=animateOpacity(scrim,scrimAnim,0,MOTION.exit);
 const done=()=>finishClose(token,true);
 if(visibleRect(target,innerWidth,innerHeight)&&from)runFlight(from,target,picture.src,MOTION.exit,token,done);else if(panelAnim)panelAnim.finished.then(done).catch(()=>{});else done();
}
function requestClose(){if(!dialog.open||phase==='closing')return;closeDetail();if(history.state?.galleryEntry)history.back();else history.replaceState({galleryPage:'works'},'','#works');}
async function stepTo(n,writeHistory=true){
 if(n<0||n>=view.length||phase==='closing'||phase==='closed')return;
 if(n===pendingIndex)return;const token=++swapRequest;pendingIndex=n;
 if(n===active){dialog.removeAttribute('aria-busy');return;}
 dialog.setAttribute('aria-busy','true');text($('#detail-status'),'');
 const source=previewSource(n);
 try{await detailCache.load(source,'high');await swapCompletion;
  if(token!==swapRequest||phase==='closing'||phase==='closed'||!dialog.open)return;
  commitWorkSwap(n,source,writeHistory);
 }catch{if(token===swapRequest){pendingIndex=active;text($('#detail-status'),t('Werk konnte nicht geladen werden.','Artwork could not be loaded.'));}}
 finally{if(token===swapRequest)dialog.removeAttribute('aria-busy');}
}
function route({initial=false}={}){
 setDockPanel(null);if(location.hash==='#termine'){finishPreview({settle:true});pageJourney.cancel();if(dialog.open)closeDetail(true);currentDestination='exhibitions';switchPage('exhibitions');updateGalleryControls();return}const r=routeHash(location.hash);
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
document.addEventListener('keydown',e=>{if(e.defaultPrevented||!dialog.open||phase==='closing'||e.target.closest?.('input,textarea,select,[contenteditable]')||!$('#inline-edit-form').hidden)return;if(e.key==='ArrowLeft'){e.preventDefault();stepTo((pendingIndex>=0?pendingIndex:active)-1);}if(e.key==='ArrowRight'){e.preventDefault();stepTo((pendingIndex>=0?pendingIndex:active)+1);}});

window.addEventListener('popstate',route);window.addEventListener('hashchange',route);
window.addEventListener('resize',queueLayout,{passive:true});
if('ResizeObserver' in window){resize=new ResizeObserver(queueLayout);resize.observe(nav);resize.observe(zoom);}
document.fonts?.ready.then(markerPosition);
document.addEventListener('besuden:access-opening',()=>{setDockPanel(null);if($('#access-enrol-dialog')?.open)spatial.freeze()});
document.addEventListener('besuden:access-closed',()=>{if(!document.querySelector('dialog[open]')){spatial.resume();focusDockButton(dockMore)}});
let inlineEditor=null,publicationManager=null;
function appendLocalWork(work){
 if(byKey.has(workKey(work)))return;
 all=[...all,work];byKey.set(workKey(work),work);guide.setWorks(all);updateCategories();
 if(matchesFilter(work)){view=[...view,work];spatial.setWorks(view,category.value==='all'&&!search.value.trim(),{preserveCamera:true});
  gallery.querySelector('.empty')?.remove();const banner=gallery.querySelector('.partner');if(banner&&shown<view.length)banner.remove();updateCount();checkMore();
 }
}
function showAddedWork(work){
 if(!matchesFilter(work)){search.value='';category.value='all';filter()}
 const index=view.findIndex(w=>workKey(w)===workKey(work));if(index<0)return;
 pageJourney.cancel();currentDestination='works';switchPage('works');openDetail(index,spatial.findTile(workKey(work))||tileMap.get(workKey(work))||null);
}
async function setupInlineEditing(){
 if(document.documentElement.dataset.accessPreview!=='true')return;
 const [{mountInlineEditor},{mountPreviewExhibitions},{mountPreviewPublications},{applyLocalMetadata,localIntakeWorks},{change},storage,{mountWorkIntake}]=await Promise.all([import('./components/inline-work-editor.mjs'),import('./components/preview-exhibitions.mjs'),import('./components/preview-publications.mjs'),import('/studio/inline-work-core.mjs'),import('/studio/catalog-core.mjs'),import('/studio/data.mjs'),import('./components/work-intake.mjs')]);
 const state=await storage.readState();applyLocalMetadata(all,state);
 hiddenIds=new Set(Object.entries(state.items||{}).filter(([id,record])=>record?.hidden&&record.published).map(([id])=>id));
 for(const work of all)if(work._previewImageReplacement&&work.imageBlob instanceof Blob)work._studioUrl=storage.imageUrl(work);
 all=[...all,...localIntakeWorks(state).map(storage.projectImage)];
 for(const [id,record] of Object.entries(state.items||{}))if(id.startsWith('local-')&&record?.hidden&&record.published?.imageBlob instanceof Blob&&!all.some(work=>(work._studioId||work.path)===id))all.push(storage.projectImage(record.published));
 const hiddenDialog=$('#hidden-works-dialog'),hiddenList=$('#hidden-works-list'),hiddenButton=$('#pilot-manage-hidden');
 mountPreviewExhibitions({dialog:$('#preview-events-dialog'),trigger:$('#pilot-manage-exhibitions'),onOpen:()=>{setDockPanel(null);spatial.freeze();updateGalleryControls()},onClose:()=>{if(!document.querySelector('dialog[open]'))spatial.resume();updateGalleryControls();focusDockButton(dockMore)},onUpdated:()=>import('./components/exhibitions-live.mjs').then(module=>module.refreshPublicEvents()),getLanguage:()=>lang});
 mountPreviewPublications({dialog:$('#preview-publications-dialog'),trigger:$('#pilot-manage-publications'),workTrigger:$('#inline-publication-open'),getCurrentWork:()=>active>=0?view[active]:null,onOpen:()=>{setDockPanel(null);spatial.freeze();updateGalleryControls()},onClose:()=>{if(!document.querySelector('dialog[open]'))spatial.resume();updateGalleryControls();focusDockButton(dockMore)},getLanguage:()=>lang,onUpdated:async()=>{
  const state=await storage.readState(),currentId=dialog.open&&view[active]?workKey(view[active]):null;
  const publicWorks=await storage.publicWorks();
  for(const published of publicWorks){
   const key=published._studioId||published.path,existing=all.find(work=>(work._studioId||work.path)===key);
   if(existing)Object.assign(existing,published);else all.push(published);
  }
  for(const work of all){
   const record=state.items?.[work._studioId||work.path];if(!record?.published)continue;
   const published=record.published;
   for(const key of ['title_de','title_en','category','category_de','category_en','year','technique_de','technique_en','dimensions','description_de','description_en','width','height','imageBlob','imageKey','variants','_previewImageReplacement'])if(Object.hasOwn(published,key))work[key]=published[key];
   if(published.imageBlob instanceof Blob)work._studioUrl=storage.imageUrl(published);
  }
  hiddenIds=new Set(Object.entries(state.items||{}).filter(([id,record])=>record?.hidden&&record.published).map(([id])=>id));
  for(const work of localIntakeWorks(state).map(storage.projectImage))if(!all.some(existing=>(existing._studioId||existing.path)===(work._studioId||work.path)))all.push(work);
  guide.setWorks(all);byKey=new Map(all.map(work=>[workKey(work),work]));filter();
  if(currentId&&dialog.open){const index=view.findIndex(work=>workKey(work)===currentId);if(index>=0){active=index;fillMeta(view[index],index)}}
 }});
 function renderHidden(){
  hiddenList.replaceChildren();
  const hidden=all.filter(work=>hiddenIds.has(work._studioId||work.path));
  if(!hidden.length){const empty=document.createElement('p');empty.className='inline-edit-note';text(empty,t('Keine ausgeblendeten Werke.','No hidden artworks.'));hiddenList.append(empty);return}
  for(const work of hidden){
   const row=document.createElement('div');row.className='hidden-work-row';
   const label=document.createElement('span');text(label,title(work));
   const button=document.createElement('button');button.type='button';button.className='inline-edit-button';text(button,t('Wiederherstellen','Restore'));
   button.addEventListener('click',async()=>{button.disabled=true;try{const base=await storage.baseData();await storage.mutate(state=>change(state,base.works,base.rooms,{type:'restore',id:work._studioId||work.path}));hiddenIds.delete(work._studioId||work.path);filter();renderHidden();}catch(error){console.warn('Could not restore hidden artwork',error);button.disabled=false;button.textContent=t('Fehler · erneut versuchen','Failed · retry')}finally{button.disabled=false}});
   row.append(label,button);hiddenList.append(row);
  }
 }
 hiddenButton.addEventListener('click',()=>{renderHidden();setDockPanel(null);if(!hiddenDialog.open){spatial.freeze();hiddenDialog.showModal();updateGalleryControls()}});
 $('#hidden-works-close').addEventListener('click',()=>hiddenDialog.close());
 hiddenDialog.addEventListener('close',()=>{spatial.resume();updateGalleryControls();focusDockButton(dockMore)});
 mountWorkIntake({dialog:$('#intake-dialog'),trigger:$('#pilot-add-work'),onOpen:()=>{setDockPanel(null);spatial.freeze();updateGalleryControls()},onClose:()=>{if(!document.querySelector('dialog[open]'))spatial.resume();updateGalleryControls();focusDockButton(dockMore)},onAdded:appendLocalWork,onView:showAddedWork});
 inlineEditor=mountInlineEditor({root:$('#inline-work-editor'),getLanguage:()=>lang,onSaved:(work,patch)=>{
  Object.assign(work,patch);const key=workKey(work),tile=tileMap.get(key);
  if(tile){tile.setAttribute('aria-label',title(work));tile.querySelector('img').alt=title(work);text(tile.querySelector('.art-label'),title(work))}
  spatial.refreshWorkMetadata(key,patch);
  if(dialog.open&&view[active]===work)fillMeta(work,active);
 },onHidden:work=>{
  hiddenIds.add(work._studioId||work.path);closeDetail(true);filter();renderHidden();document.getElementById('pilot-manage-hidden')?.focus({preventScroll:true});
 },onImageReplaced:(work,replacement)=>{
  Object.assign(work,replacement);const key=workKey(work),src=replacement._studioUrl,tile=tileMap.get(key);
  if(tile){const image=tile.querySelector('img');image.src=src;image.width=work.width;image.height=work.height;}
  for(const wall of [wallA,wallB])if(wall)layoutStates.delete(wall);layoutAll();
  const world=spatial.findTile(key);if(world){const image=world.querySelector('img');if(image){world.classList.remove('failed');world.disabled=false;image.src=src;image.width=work.width;image.height=work.height;}}
  if(dialog.open&&view[active]===work){picture.src=src;zoom.style.setProperty('--ratio',String(work.width/work.height));panel.style.setProperty('--detail-ratio',String(work.width/work.height));picture.width=work.width;picture.height=work.height;resetZoom();}
 }});
 renderHidden();
}
async function init(){
 installMotionPreview({onFinish:({skipGuide=false}={})=>{spatial.finishIntro();adaptiveZoomPill?.introFinished();updateGalleryControls();if(!skipGuide)maybeGuide();},reduced});document.documentElement.classList.add('js-ready');switchPage('works',{restore:false});
 try{const r=await fetch('/works.json');if(!r.ok)throw Error('Gallery unavailable');all=await r.json();try{await setupInlineEditing()}catch(e){console.warn('Local editing unavailable',e)}guide.setWorks(all);byKey=new Map(all.map(w=>[workKey(w),w]));view=all.filter(matchesFilter);wallA=gallery.querySelector('.wall');shown=gallery.querySelectorAll('.art').length;
 gallery.querySelectorAll('.art').forEach(b=>tileMap.set(b.dataset.key,b));if(wallA){resize?.observe(wallA);layoutWall(wallA);}updateCategories();
 if(shown&&shown===view.length)installBanner();updateCount();spatial.setWorks(view);setupDock();setMode('space');document.getElementById('initial-identity')?.remove();if(reduced.matches)spatial.finishIntro();if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))checkMore();},{rootMargin:'400px'});observer.observe(sentinel);}
 route({initial:true});if(!document.documentElement.classList.contains('canvas-preview')||document.documentElement.classList.contains('canvas-complete'))maybeGuide();checkMore();const lab=new URLSearchParams(location.search).get('lab');if(lab&&['about','exhibitions','partner','contact','simulation'].includes(lab))navigate(lab,{animate:false});if(lab==='filter')setDockPanel('filter');if(lab==='detail'&&view.length)openDetail(0,spatial.findTile(workKey(view[0])),false);if(lab==='dock')setDockPanel('menu');
 }catch(e){console.error(e);finishPreview();document.getElementById('initial-identity')?.remove();text(count,t('Galerie konnte nicht geladen werden.','Gallery could not be loaded.'));more.hidden=true;}
}
startPublicEvents({preview:document.documentElement.dataset.accessPreview==='true'});
init();
