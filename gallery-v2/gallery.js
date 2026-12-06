import {MOTION,columnCount,masonry,contain,clampView,zoomAt,routeHash,workKey,workHash,visibleRect} from './gallery-core.mjs';
import {createSpatial} from './spatial-gallery.mjs';
import {timing} from '/studio/design-motion.mjs';
import {watchArt,unwatchArt,revealElement,cancelEffect} from '/studio/motion.mjs';
'use strict';
const $=s=>document.querySelector(s);
const gallery=$('#gallery'),more=$('#more'),sentinel=$('#sentinel'),search=$('#search'),category=$('#category'),count=$('#count');
const dialog=$('#detail'),panel=dialog.querySelector('.detail-panel'),scrim=dialog.querySelector('.detail-scrim'),picture=$('#detail-image'),zoom=$('#zoom'),share=$('#share');
const nav=$('#navigation'),marker=nav.querySelector('.nav-marker'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let mode='wall',activeSource=null,wallScroll=0;
const dock=$('#gallery-dock'),dockMenu=$('#dock-menu'),dockFilter=$('#dock-filter'),dockHome=$('#dock-home'),dockSearch=$('#dock-search'),dockMore=$('#dock-more');
let dockPanel=null,dockAnimations=[],pageAnimation=null;
const spatial=createSpatial({stage:$('#spatial-stage'),plane:$('#spatial-plane'),empty:$('#space-empty'),onOpen:(i,b)=>openDetail(i,b),getTitle:w=>title(w),reduced});
const pages=['works','exhibitions','about','contact'],BATCH=20,positions=Object.fromEntries(pages.map(p=>[p,0]));
let all=[],view=[],byKey=new Map(),tileMap=new Map(),shown=0,lang='de',page='works',active=-1,opener=null,savedScroll=0,phase='closed',generation=0,flight=null,panelAnim=null,scrimAnim=null,imageAnim=null,imageVersion=0,copyVersion=0,wallA=null,wallB=null,layoutStates=new WeakMap(),observer=null,resize=null,layoutQueued=false,loadQueued=false,zoomView={s:1,x:0,y:0},points=new Map(),moved=false,lastTap=null,gesture=null;
history.scrollRestoration='manual';
const t=(de,en)=>lang==='en'?en:de;
const title=w=>(lang==='en'&&w.title_en)||w.title_de||w.file;
const cat=w=>(lang==='en'&&w.category_en)||w.category_de||w.category;
const url=w=>'/'+w.path.split('/').map(encodeURIComponent).join('/');
const rect=e=>e?.getBoundingClientRect();
function text(e,value){e.textContent=value??'';}
function translate(root=document){root.querySelectorAll('[data-de][data-en]').forEach(e=>text(e,e.dataset[lang]));}
function markerPosition(){const a=nav.querySelector('[aria-current=page]');if(!a||!nav.clientWidth)return;marker.style.transform='translateX('+a.offsetLeft+'px) scaleX('+a.offsetWidth+')';}
function updateDockPage(){if(page==='works')dockHome.setAttribute('aria-current','page');else dockHome.removeAttribute('aria-current');}
function updateFullscreen(){document.documentElement.classList.toggle('space-fullscreen',page==='works'&&mode==='space');}
function switchPage(next,{restore=true}={}){
 if(!pages.includes(next))next='works';
 const changed=next!==page;
 if(changed){pageAnimation?.cancel();positions[page]=window.scrollY;if(page==='works'&&mode==='wall')wallScroll=window.scrollY;}
 pages.forEach(p=>{document.getElementById(p).hidden=p!==next;});
 nav.querySelectorAll('a').forEach(a=>{const selected=a.hash==='#'+next;a.classList.toggle('nav-active',selected);if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 page=next;updateFullscreen();updateDockPage();markerPosition();
 spatial.setActive(next==='works'&&mode==='space'&&all.length>0);
 if(next==='works'&&mode==='wall'){layoutAll();checkMore();}
 if(changed&&restore){window.scrollTo(0,next==='works'?(mode==='space'?0:wallScroll):(positions[next]||0));const section=document.getElementById(next);if(!reduced.matches&&!document.hidden&&section.animate&&next!=='works')pageAnimation=section.animate([{opacity:.65,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:timing.tab,easing:timing.ease});}
}
nav.addEventListener('click',e=>{const a=e.target.closest('a');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();const next=routeHash(a.hash).page;if(next===page){setDockPanel(null);return;}history.pushState({galleryPage:next},'',a.hash);switchPage(next);setDockPanel(null);});
$('.wordmark').addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();if(page!=='works'){history.pushState({galleryPage:'works'},'','#works');switchPage('works');}else window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});setDockPanel(null);});
function setDockPanel(next,{focus=false}={}){
 if(!dock||dock.hidden)return;const target=next==='menu'?dockMenu:next==='filter'?dockFilter:null;
 if(dockPanel===next)return;dockAnimations.forEach(a=>a.cancel());dockAnimations=[];const previous=dockPanel;dockPanel=next;
 for(const [id,el] of [['menu',dockMenu],['filter',dockFilter]]){const show=next===id;el.hidden=!show;el.inert=!show;}
 dockSearch.setAttribute('aria-expanded',String(next==='filter'));dockMore.setAttribute('aria-expanded',String(next==='menu'));
 if(target){markerPosition();if(!reduced.matches&&target.animate)dockAnimations.push(target.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:timing.tab,easing:timing.ease}));}
 if(focus){if(target){const first=next==='menu'?nav.querySelector('[aria-current=page]'):search;first?.focus({preventScroll:true});}else if(previous==='menu')dockMore.focus({preventScroll:true});else if(previous==='filter')dockSearch.focus({preventScroll:true});}
}
function setupDock(){
 dockMenu.append($('.wordmark'),nav,$('#language'),$('#spatial-banner'));
 dockFilter.append($('.tools'),$('#view-tools'));
 dock.hidden=false;document.documentElement.classList.add('dock-ready');updateDockPage();
}
dockHome.addEventListener('click',()=>{setDockPanel(null);if(page!=='works'){history.pushState({galleryPage:'works'},'','#works');switchPage('works');}});
dockSearch.addEventListener('click',e=>{if(dockPanel==='filter'){setDockPanel(null);return;}if(page!=='works'){history.pushState({galleryPage:'works'},'','#works');switchPage('works');}setDockPanel('filter',{focus:e.detail===0});});
dockMore.addEventListener('click',e=>setDockPanel(dockPanel==='menu'?null:'menu',{focus:e.detail===0}));
document.addEventListener('pointerdown',e=>{if(dockPanel&&!dock.contains(e.target)&&!dialog.open)setDockPanel(null);},{capture:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dockPanel&&!dialog.open){e.preventDefault();setDockPanel(null,{focus:true});}});
function updateCategories(){const chosen=category.value;category.replaceChildren(new Option(t('Alle Werke','All works'),'all'));const cats=new Map(all.map(w=>[w.category,cat(w)]));for(const [key,label] of cats)category.add(new Option(label,key));category.value=Array.from(category.options).some(o=>o.value===chosen)?chosen:'all';}
function setMode(next){if(next!=='space'&&next!=='wall')return;const changed=mode!==next;if(changed&&page==='works'&&mode==='wall')wallScroll=window.scrollY;mode=next;$('#spatial-view').hidden=mode!=='space';$('#flat-view').hidden=mode!=='wall';$('#space-hint').hidden=mode!=='space';$('#space-reset').hidden=mode!=='space';$('#space-mode').setAttribute('aria-pressed',String(mode==='space'));$('#wall-mode').setAttribute('aria-pressed',String(mode==='wall'));updateFullscreen();spatial.setActive(page==='works'&&mode==='space');markerPosition();if(page==='works'&&mode==='wall'){layoutAll();if(changed)window.scrollTo(0,wallScroll);checkMore();}else if(page==='works')window.scrollTo(0,0);}
$('#space-mode').addEventListener('click',()=>{setMode('space');setDockPanel(null);});$('#wall-mode').addEventListener('click',()=>{setMode('wall');setDockPanel(null);});$('#space-reset').addEventListener('click',()=>{spatial.reset();setDockPanel(null);});
function updateCount(){text(count,t(shown+' von '+view.length+' Werken',shown+' of '+view.length+' works'));more.hidden=shown>=view.length;sentinel.hidden=shown>=view.length;}
function resetCopy(){copyVersion++;share.disabled=false;share.dataset.state='ready';$('#share-check').hidden=true;text($('#share-label'),t('Link kopieren','Copy link'));text($('#share-status'),'');$('#share-fallback').hidden=true;}
function applyLanguage(){
 document.documentElement.lang=lang;translate();search.placeholder=t('Werk suchen','Find artwork');category.setAttribute('aria-label',t('Kategorie','Category'));
 dock.querySelector('.dock-pill').setAttribute('aria-label',t('Galerie-Navigation','Gallery navigation'));dockHome.setAttribute('aria-label',t('Werke','Works'));dockHome.title=t('Werke','Works');dockSearch.setAttribute('aria-label',t('Galerie suchen und filtern','Search and filter gallery'));dockSearch.title=t('Filter','Filter');dockMore.setAttribute('aria-label',t('Menü','Menu'));dockMore.title=t('Menü','Menu');nav.setAttribute('aria-label',t('Hauptnavigation','Main navigation'));$('#language').textContent=t('EN','DE');$('#language').setAttribute('aria-label',t('Switch to English','Auf Deutsch wechseln'));
 $('#close').setAttribute('aria-label',t('Schließen','Close'));$('#prev').setAttribute('aria-label',t('Vorheriges Werk','Previous artwork'));$('#next').setAttribute('aria-label',t('Nächstes Werk','Next artwork'));zoom.setAttribute('aria-label',t('Gemälde, Doppeltippen zum Zoomen','Artwork, double tap to zoom'));
 updateCategories();for(const [k,b] of tileMap){const w=byKey.get(k);if(w){b.setAttribute('aria-label',title(w));b.querySelector('img').alt=title(w);text(b.querySelector('.art-label'),title(w));}}updateCount();spatial.setLanguage();$('#spatial-stage').setAttribute('aria-label',t('Interaktive Bilderwand. Mit den Pfeiltasten bewegen, mit Tab ein Werk wählen.','Interactive image wall. Use arrows to move and Tab to select artwork.'));$('#space-reset').setAttribute('aria-label',t('Galerieposition zurücksetzen','Reset gallery position'));updateZoom();resetCopy();if(active>=0&&dialog.open)fillMeta(view[active],active);const empty=gallery.querySelector('.empty');if(empty)text(empty,t('Keine Werke gefunden.','No works found.'));markerPosition();
}
function observeTile(b,delay=0){const im=b.querySelector('img');if(im)watchArt(im,b.dataset.key+'|'+im.src,delay)}
function createTile(w){const b=document.createElement('button');b.type='button';b.className='art';b.dataset.key=workKey(w);b.setAttribute('aria-label',title(w));const im=document.createElement('img');im.alt=title(w);im.width=w.width;im.height=w.height;im.loading=shown<8?'eager':'lazy';im.decoding='async';im.src=url(w);const label=document.createElement('span');label.className='art-label';text(label,title(w));b.append(im,label);tileMap.set(workKey(w),b);observeTile(b,Math.min((shown%4)*18,54));return b;}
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
 if(first){if(!wallA)wallA=makeWall()}else if(!wallB)wallB=makeWall();
 const wall=first?wallA:wallB,fragment=document.createDocumentFragment();wall.hidden=false;
 for(;shown<end;shown++)fragment.append(createTile(view[shown]));
 wall.append(fragment);layoutWall(wall);if(first&&category.value==='all'&&!search.value.trim()&&!gallery.querySelector('.partner'))installBanner();updateCount();checkMore();
}
function checkMore(){if(loadQueued||mode!=='wall'||page!=='works'||shown>=view.length||!all.length||!('IntersectionObserver' in window))return;loadQueued=true;requestAnimationFrame(()=>{loadQueued=false;if(mode==='wall'&&page==='works'&&shown<view.length&&rect(sentinel).top<innerHeight+400)renderMore();});}
function filter(){
 const q=search.value.trim().toLocaleLowerCase();
 const next=all.filter(w=>(category.value==='all'||w.category===category.value)&&(!q||[w.title_de,w.title_en,w.year,w.category_de,w.category_en].join(' ').toLocaleLowerCase().includes(q)));
 // Typing a different query with identical results is a visual no-op.
 if(next.length===view.length&&next.every((w,i)=>workKey(w)===workKey(view[i]))){updateCount();return}
 const before=new Map();
 if(mode==='wall'&&!reduced.matches&&!document.hidden)for(const b of tileMap.values()){const r=rect(b);if(visibleRect(r,innerWidth,innerHeight))before.set(b,r)}
 const prior=tileMap;view=next;wallScroll=0;
 spatial.setWorks(view);
 const limit=Math.min(view.length,Math.max(BATCH,Math.min(shown,80)));
 if(!wallA)wallA=makeWall();
 if(limit>BATCH&&!wallB)wallB=makeWall();
 const nextMap=new Map(),first=[],rest=[];
 for(let i=0;i<limit;i++){
  const w=view[i],key=workKey(w);let b=prior.get(key);
  if(!b){b=createTile(w)}
  nextMap.set(key,b);(i<BATCH?first:rest).push(b)
 }
 for(const [key,b] of prior)if(!nextMap.has(key)){unwatchArt(b.querySelector('img'));cancelEffect(b);b.remove()}
 function place(wall,nodes){
  if(!wall)return;
  let cursor=wall.firstElementChild;
  for(const b of nodes){if(b!==cursor)wall.insertBefore(b,cursor);cursor=b.nextElementSibling}
  for(const b of [...wall.children])if(!nextMap.has(b.dataset.key))b.remove();
  layoutStates.delete(wall)
 }
 place(wallA,first);place(wallB,rest);
 tileMap=nextMap;shown=limit;
 const full=category.value==='all'&&!q;
 let banner=gallery.querySelector('.partner');
 if(full&&!banner){installBanner();banner=gallery.querySelector('.partner')}
 if(!full&&banner){banner.remove();banner=null}
 if(banner&&wallB&&banner.nextElementSibling!==wallB)gallery.insertBefore(banner,wallB);
 wallA.hidden=!first.length;
 if(wallB)wallB.hidden=!rest.length;
 let empty=gallery.querySelector('.empty');
 if(!view.length){if(!empty){empty=document.createElement('p');empty.className='empty';gallery.append(empty)}text(empty,t('Keine Werke gefunden.','No works found.'))}
 else empty?.remove();
 if(mode==='wall'){
  layoutAll();let moved=0;
  for(const [b,r] of before){if(!nextMap.has(b.dataset.key)||!b.isConnected||!b.animate)continue;const end=rect(b),dx=r.left-end.left,dy=r.top-end.top;if(moved<20&&visibleRect(end,innerWidth,innerHeight)&&Math.hypot(dx,dy)>1&&Math.abs(dy)<innerHeight*.8){b.getAnimations().filter(a=>a.id==='gallery-filter').forEach(a=>a.cancel());const a=b.animate([{translate:dx+'px '+dy+'px'},{translate:'0px 0px'}],{duration:timing.sheetHeight,easing:timing.ease});a.id='gallery-filter';moved++}}
 }
 updateCount();checkMore();
}
function frameGeometry(){const f={width:zoom.clientWidth,height:zoom.clientHeight};return {frame:f,image:contain(f.width,f.height,Number(zoom.style.getPropertyValue('--ratio'))||1)};}
function updateZoom(){const {frame,image}=frameGeometry();zoomView=clampView(zoomView,frame,image);const on=zoomView.s>1.001;zoom.classList.toggle('zoomed',on);picture.style.transform='translate3d('+zoomView.x+'px,'+zoomView.y+'px,0) scale('+zoomView.s+')';$('#zoom-toggle').setAttribute('aria-pressed',String(on));$('#zoom-toggle').setAttribute('aria-label',on?t('Gesamtansicht','Fit artwork'):t('Bild vergrößern','Zoom artwork'));text($('#zoom-label'),on?t('Original','Fit'):'Zoom');$('#zoom-plus').setAttribute('d',on?'m15 15 5 5M7 10h6':'m15 15 5 5M7 10h6M10 7v6');}
function resetZoom(){points.clear();gesture=null;lastTap=null;zoomView={s:1,x:0,y:0};updateZoom();}
function localAnchor(x,y){const r=rect(zoom);return {x:x-r.left-r.width/2,y:y-r.top-r.height/2};}
function changeZoom(s,anchor={x:0,y:0},delta={x:0,y:0},smooth=false){const {frame,image}=frameGeometry();const old=picture.style.transform;zoomView=zoomAt(zoomView,s,anchor,frame,image,delta);updateZoom();if(smooth&&!reduced.matches&&picture.animate){picture.getAnimations().forEach(a=>a.cancel());picture.animate([{transform:old||'none'},{transform:picture.style.transform}],{duration:260,easing:MOTION.ease});}}
function toggleZoom(anchor){changeZoom(zoomView.s>1.01?1:2.2,anchor,undefined,true);}
function pair(){const [a,b]=Array.from(points.values());return {distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
zoom.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;if(!points.size){moved=false;gesture=null;}picture.getAnimations().forEach(a=>a.cancel());points.set(e.pointerId,{x:e.clientX,y:e.clientY});try{zoom.setPointerCapture(e.pointerId);}catch{}if(points.size>=2){moved=true;gesture=pair();}});
zoom.addEventListener('pointermove',e=>{const p=points.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.size>=2){const n=pair();if(gesture)changeZoom(zoomView.s*n.distance/gesture.distance,localAnchor(gesture.x,gesture.y),{x:n.x-gesture.x,y:n.y-gesture.y});gesture=n;moved=true;return;}if(Math.abs(dx)+Math.abs(dy)>2)moved=true;if(zoomView.s>1.001)changeZoom(zoomView.s,{x:0,y:0},{x:dx,y:dy});else if(e.pointerType==='touch'&&moved)panel.scrollTop-=dy;});
function endPointer(e,cancel=false){if(!points.has(e.pointerId))return;points.delete(e.pointerId);gesture=points.size>=2?pair():null;if(points.size||cancel||moved){lastTap=null;return;}const now=performance.now();if(lastTap&&now-lastTap.time<320&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<32){lastTap=null;toggleZoom(localAnchor(e.clientX,e.clientY));}else lastTap={time:now,x:e.clientX,y:e.clientY};}
zoom.addEventListener('pointerup',e=>endPointer(e));zoom.addEventListener('pointercancel',e=>endPointer(e,true));zoom.addEventListener('lostpointercapture',e=>{if(points.has(e.pointerId))endPointer(e,true);});
zoom.addEventListener('click',e=>{if(e.detail===0)toggleZoom();});
$('#zoom-toggle').addEventListener('click',()=>toggleZoom());
zoom.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();changeZoom(zoomView.s*Math.exp(-e.deltaY*.009),localAnchor(e.clientX,e.clientY));},{passive:false});
zoom.addEventListener('keydown',e=>{let handled=true;if(e.key==='+'||e.key==='=')changeZoom(zoomView.s*1.35,undefined,undefined,true);else if(e.key==='-')changeZoom(zoomView.s/1.35,undefined,undefined,true);else if(e.key==='0')changeZoom(1,undefined,undefined,true);else if(zoomView.s>1.001&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){changeZoom(zoomView.s,{x:0,y:0},{x:e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0,y:e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0});}else handled=false;if(handled){e.preventDefault();e.stopPropagation();}});
function fillMeta(w,i){text($('#detail-title'),title(w));text($('#detail-category'),cat(w));text($('#detail-year'),w.year?String(w.year):'');picture.alt=title(w);const meta=$('#detail-meta');meta.replaceChildren();for(const [label,value] of [[t('Technik','Medium'),(lang==='en'&&w.technique_en)||w.technique_de],[t('Maße','Dimensions'),w.dimensions]]){if(!value)continue;const dt=document.createElement('dt'),dd=document.createElement('dd');text(dt,label);text(dd,value);meta.append(dt,dd);}text($('#position'),(i+1)+' / '+view.length);$('#prev').disabled=i===0;$('#next').disabled=i===view.length-1;$('#inquire').href='mailto:EckhardBesuden@web.de?subject='+encodeURIComponent(t('Anfrage zum Werk: ','Artwork inquiry: ')+title(w));}
function selectWork(i,fade=false){
 if(i<0||i>=view.length)return;active=i;const w=view[i];const stamp=++imageVersion;imageAnim?.cancel();picture.getAnimations().forEach(a=>a.cancel());picture.style.visibility='';picture.style.opacity='1';zoom.style.setProperty('--ratio',String(w.width/w.height));picture.width=w.width;picture.height=w.height;picture.src=url(w);resetZoom();resetCopy();fillMeta(w,i);
 if(fade&&!reduced.matches){picture.style.opacity='0';picture.decode().catch(()=>{}).then(()=>{if(stamp!==imageVersion||phase==='closed'||phase==='closing')return;picture.style.opacity='1';imageAnim=picture.animate([{opacity:0},{opacity:1}],{duration:MOTION.cross,easing:MOTION.ease});});}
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
 if(i<0||i>=view.length)return;setDockPanel(null);
 if(dialog.open&&phase!=='closing'){if(i!==active)stepTo(i,writeHistory);return;}
 spatial.freeze();const reversing=phase==='closing';const prior=stopFlight();const from=prior||(button?rect(button.querySelector('img')):null);const token=++generation;clearSource();activeSource=button;if(button)button.classList.add('art-in-flight');
 if(!reversing){opener=button||document.activeElement;savedScroll=window.scrollY;}
 selectWork(i);phase='opening';
 if(!dialog.open){panel.style.opacity='0';scrim.style.opacity='0';dialog.showModal();document.documentElement.style.overflow='hidden';panel.scrollTop=0;}
 if(writeHistory){const h=workHash(view[i]);if(history.state?.galleryEntry)history.replaceState(history.state,'',h);else history.pushState({galleryEntry:true},'',h);}
 $('#close').focus({preventScroll:true});panelAnim=animateOpacity(panel,panelAnim,1,MOTION.cross);scrimAnim=animateOpacity(scrim,scrimAnim,1,MOTION.cross);
 const to=rect(picture);const done=()=>{if(token!==generation)return;picture.style.visibility='';phase='open';};
 if(visibleRect(from,innerWidth,innerHeight))runFlight(from,to,picture.src,MOTION.enter,token,done);else done();
}
function finishClose(token,restore){
 if(token!==generation)return;stopFlight();panelAnim?.cancel();scrimAnim?.cancel();imageAnim?.cancel();picture.style.visibility='';picture.style.opacity='1';dialog.close();clearSource();spatial.resume();document.documentElement.style.overflow='';phase='closed';active=-1;imageVersion++;resetZoom();resetCopy();if(restore&&page==='works'){window.scrollTo(0,savedScroll);if(opener?.isConnected)opener.focus({preventScroll:true});else nav.querySelector('[aria-current=page]')?.focus({preventScroll:true});}opener=null;
}
function closeDetail(immediate=false){
 if(!dialog.open)return;if(phase==='closing'&&!immediate)return;const token=++generation;const prior=stopFlight();resetZoom();const from=prior||rect(picture);phase='closing';imageVersion++;imageAnim?.cancel();const w=view[active],key=w&&workKey(w),tile=w&&(activeSource?.isConnected&&activeSource.dataset.key===key?activeSource:(mode==='space'?spatial.findTile(key):tileMap.get(key)));const target=tile&&rect(tile.querySelector('img'));
 if(immediate||reduced.matches){finishClose(token,!immediate);return;}
 panelAnim=animateOpacity(panel,panelAnim,0,MOTION.exit);scrimAnim=animateOpacity(scrim,scrimAnim,0,MOTION.exit);
 const done=()=>finishClose(token,true);
 if(visibleRect(target,innerWidth,innerHeight)&&from)runFlight(from,target,picture.src,MOTION.exit,token,done);else if(panelAnim)panelAnim.finished.then(done).catch(()=>{});else done();
}
function requestClose(){if(!dialog.open||phase==='closing')return;closeDetail();if(history.state?.galleryEntry)history.back();else history.replaceState({galleryPage:'works'},'','#works');}
function stepTo(n,writeHistory=true){if(n<0||n>=view.length||phase==='closing'||phase==='closed')return;++generation;stopFlight();clearSource();picture.style.visibility='';phase='open';selectWork(n,true);if(writeHistory)history.replaceState(history.state,'',workHash(view[n]));}
function route(){
 setDockPanel(null);const r=routeHash(location.hash);
 if(r.key){switchPage('works');if(!all.length)return;let i=view.findIndex(w=>workKey(w)===r.key);if(i<0&&byKey.has(r.key)){search.value='';category.value='all';filter();i=view.findIndex(w=>workKey(w)===r.key);}if(i>=0){if(dialog.open&&i===active&&phase!=='closing')return;openDetail(i,(mode==='space'?spatial.findTile(r.key):tileMap.get(r.key))||null,false);}else{closeDetail();history.replaceState({galleryPage:'works'},'','#works');}}
 else{if(dialog.open)closeDetail(r.page!==page);switchPage(r.page);}
}
gallery.addEventListener('click',e=>{const b=e.target.closest('.art');if(!b||b.classList.contains('failed'))return;const i=view.findIndex(w=>workKey(w)===b.dataset.key);openDetail(i,b);});
gallery.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement){const b=e.target.closest('.art');if(b){b.classList.add('failed');b.disabled=true;}}},true);
more.addEventListener('click',renderMore);category.addEventListener('change',filter);search.addEventListener('input',filter);
$('#language').addEventListener('click',()=>{lang=lang==='de'?'en':'de';applyLanguage();});
$('#close').addEventListener('click',requestClose);scrim.addEventListener('click',requestClose);
dialog.addEventListener('cancel',e=>{e.preventDefault();requestClose();});
$('#prev').addEventListener('click',()=>stepTo(active-1));$('#next').addEventListener('click',()=>stepTo(active+1));
document.addEventListener('keydown',e=>{if(e.defaultPrevented||!dialog.open||phase==='closing'||e.target instanceof HTMLInputElement)return;if(e.key==='ArrowLeft'){e.preventDefault();stepTo(active-1);}if(e.key==='ArrowRight'){e.preventDefault();stepTo(active+1);}});
share.addEventListener('click',async()=>{if(share.disabled)return;const stamp=++copyVersion,link=location.href;share.disabled=true;try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(link);if(stamp!==copyVersion)return;share.dataset.state='success';$('#share-check').hidden=false;text($('#share-status'),t('Link kopiert.','Link copied.'));}catch{if(stamp!==copyVersion)return;const input=$('#share-fallback');input.value=link;input.hidden=false;text($('#share-status'),t('Link zum manuellen Kopieren.','Select and copy the link.'));input.focus();input.select();}finally{if(stamp===copyVersion)share.disabled=false;}});
window.addEventListener('popstate',route);window.addEventListener('hashchange',route);
window.addEventListener('resize',queueLayout,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pageAnimation?.cancel();dockAnimations.forEach(a=>a.cancel());for(const b of tileMap.values())b.getAnimations?.().filter(a=>a.id==='gallery-filter').forEach(a=>a.cancel())}});
if('ResizeObserver' in window){resize=new ResizeObserver(queueLayout);resize.observe(nav);}
document.fonts?.ready.then(markerPosition);
async function init(){
 document.documentElement.classList.add('js-ready');switchPage(routeHash(location.hash).page,{restore:false});
 try{const r=await fetch('/works.json');if(!r.ok)throw Error('Gallery unavailable');all=await r.json();byKey=new Map(all.map(w=>[workKey(w),w]));view=all;wallA=gallery.querySelector('.wall');shown=gallery.querySelectorAll('.art').length;
 gallery.querySelectorAll('.art').forEach(b=>{tileMap.set(b.dataset.key,b);observeTile(b)});if(wallA){resize?.observe(wallA);layoutWall(wallA);}updateCategories();
 if(!shown)renderMore();else installBanner();updateCount();const banner=$('#partner-template').content.cloneNode(true);$('#spatial-banner').append(banner);spatial.setWorks(view);$('#view-tools').hidden=false;setupDock();setMode(reduced.matches?'wall':'space');if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))checkMore();},{rootMargin:'400px'});observer.observe(sentinel);}
 route();checkMore();
 }catch(e){console.error(e);text(count,t('Galerie konnte nicht geladen werden.','Gallery could not be loaded.'));more.hidden=true;}
}
init();
