import {categoryRegistry,resolveCategory,calendarEvents,idOf,entry,catalog,placementIds,change,captionFor,dateRange,eventsFor,eventStatus,localToday,quickWorkDefaults,quickChannelDefaults,quickPublicationLabel,sourceReviewGroups,importableHistory,acceptSourceRows} from './catalog-core.mjs';
import {baseData,readState,mutate,imageUrl,onChange} from './data.mjs';
import {renderCalendar,calendarCommand} from './calendar-ui.mjs';
import {eventRequest,eventMap} from './events-client.mjs';
import {timing,setFloatingPanel} from './design-motion.mjs';
import {captureSection,crossfadeSection,captureArt,flyArt,snapshotSheet,changeSheet,resetSheet,settleScene,revealElement,watchArt,unwatchArt,panelOpen,bindDisclosure,settlePanels,captureGrid,moveGrid,cancelEffect,revealDialogRows,cancelDialogRows} from './motion.mjs';
const $=s=>document.querySelector(s), by=id=>document.getElementById(id), text=(id,value)=>{by(id).textContent=value??""};
const previewPilot=document.documentElement.dataset.studioPreview==="true"&&location.pathname.startsWith("/preview/studio");
const accessPilot=location.pathname==="/atelier/"||location.pathname==="/atelier",studioHome=previewPilot?"/preview/studio/":accessPilot?"/atelier/":"/";
let centralEvents=null,centralError="",centralLoading=null;
const controls=["title","edit-category","year","description","technique","dimensions","slot"];
const screens=["works","editor","history","exhibitions","previews"];
let base,state,screen="works",activeId=null,editing=null,expectedUpdated=0,dirty=false,saving=null,timer=0,shown=48,filtered=[],listScroll=0,editingEvent=null,toastTimer=0,confirmResolve=null,busy=false,booted=false,changingPhoto=false;
let layoutRAF=0,lastGridWidth=0,reviewTab="web",lastRenderedState=null,lastRenderSignature="",screenGeneration=0;
const scrollPositions=new Map();
let quickMode=false,quickTargets={web:true,ig:true},preparing=false,quickLocked=false,navigating=false;
let dockSearchOpen=false,dockSearchAnimation=null;
let categoryManager=false,categoryAction=null,categorySelection=null,categoryFromSettings=false,categoryRevision=0,eventOriginal=null,sourceMode="all",sourceFromSettings=false;
let statusTimer=0,sourceBusy=false,sourceError="",sourceAttempted=false,editingSource=null;
const hasPicture=()=>Boolean(editing&&(editing.imageBlob||editing.path&&editing.width>0&&editing.height>0));
const uuid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
const titleOf=w=>w?.title_de||w?.title_en||"Ohne Titel";
const current=()=>entry(state,base.works,activeId);
const categories=()=>categoryRegistry(state||{});
const categoryName=id=>categories()[resolveCategory(state||{},id)]||"Sonstige";
const values=w=>[w.title_de,w.title_en,w.category_de,w.year,w.description_de].filter(Boolean).join(" ").normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase("de");
const normalize=x=>String(x).normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase("de");
function el(tag,cls,content){const node=document.createElement(tag);if(cls)node.className=cls;if(content!=null)node.textContent=content;return node}
const iconPaths={"chevron":"m9 5 7 7-7 7","tag":"M4 4h8l8 8-8 8-8-8V4z M8 8h.01","check":"m5 12 4 4L19 6","calendar":"M5 5h14v16H5z M8 3v4M16 3v4M5 10h14 M8 14h2m4 0h2m-8 3h2"};
function actionIcon(name,cls="action-icon"){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("class",cls);svg.setAttribute("data-icon",name);path.setAttribute("d",iconPaths[name]);svg.append(path);return svg
}
function actionRow(title,subtitle,{icon,selected=false,chevron=true}={}){
 const b=el("button","action-row");b.type="button";b.dataset.revealRow="";
 if(icon)b.append(actionIcon(icon));
 const content=el("span","action-copy");content.append(el("strong","",title));if(subtitle)content.append(el("small","",subtitle));b.append(content);
 if(selected){b.setAttribute("aria-current","true");b.append(actionIcon("check","action-chevron selected"))}
 else if(chevron)b.append(actionIcon("chevron","action-chevron"));
 return b
}
function option(select,value,label){select.add(new Option(label,value))}
function notify(message){clearTimeout(toastTimer);const toast=by("toast"),wasHidden=toast.hidden;text("toast",message);toast.hidden=false;if(wasHidden)revealElement(toast,{duration:200,from:.6,y:4});toastTimer=setTimeout(()=>{toast.hidden=true},3600)}
function fail(e,id="editor-error"){text(id,e?.message||"Das hat nicht funktioniert. Bitte erneut versuchen.")}
function closeDialog(id){const d=by(id);if(id==="review-dialog")resetSheet(by("review-stage"));if(d.open){cancelDialogRows(d);d.close()}}
function openDialog(id){
 if(id==="profile-dialog"&&state)renderSources();
 const d=by(id);if(d.open)return;d.showModal();revealDialogRows(d)
}
function switchDialog(from,to){
 const previous=by(from),next=by(to);
 if(!previous.open){openDialog(to);return}
 // Both dialogs switch synchronously; the outgoing backdrop is not animated
 // independently over the new one. Native focus/escape remain intact.
 previous.dataset.handoff="out";next.dataset.handoff="in";
 closeDialog(from);openDialog(to);
 requestAnimationFrame(()=>{delete previous.dataset.handoff;delete next.dataset.handoff});
}
function setDockSearch(open,{motion=true,focus=false}={}){
 open=Boolean(open&&screen==="works"&&!document.querySelector("dialog[open]"));
 const button=by("search-toggle"),panel=by("dock-search-panel");
 if(dockSearchOpen===open&&motion)return;
 dockSearchOpen=open;
 if(screen==="works")button.setAttribute("aria-expanded",String(open));
 dockSearchAnimation=setFloatingPanel(panel,open,{animate:motion,base:"translateX(-50%)",lift:"translateX(-50%) translateY(9px)"});
 if(open)by("clear-search").hidden=!by("search").value;
 if(focus){if(open){if(matchMedia("(pointer:fine)").matches)by("search").focus({preventScroll:true})}
 else button.focus({preventScroll:true})}
}
function updateDockContext(){
 const inWorks=screen==="works",button=by("search-toggle");
 by("dock-left-search").toggleAttribute("hidden",!inWorks);by("dock-left-gallery").toggleAttribute("hidden",inWorks);
 text("dock-left-label",inWorks?"Suche":"Werke");
 button.setAttribute("aria-label",inWorks?"Suche und Filter":"Zur Werkübersicht");
 button.removeAttribute("aria-current");
 if(inWorks){button.setAttribute("aria-controls","dock-search-panel");button.setAttribute("aria-expanded",String(dockSearchOpen))}
 else{button.removeAttribute("aria-controls");button.removeAttribute("aria-expanded")}
}
function syncCategories(){
 const list=Object.entries(categories()).sort((a,b)=>a[1].localeCompare(b[1],"de"));
 for(const [id,placeholder] of [["category","Alle Kategorien"],["edit-category","Kategorie auswählen"]]){
  const select=by(id),old=select.value,mapped=resolveCategory(state,old);select.replaceChildren(new Option(placeholder,""));for(const [key,label] of list)option(select,key,label);select.value=mapped||"";
 }
}
function setScreen(next,{scroll=true,motion=true}={}){
 const previous=screen,changed=next!==previous,old=by(previous);
 const snapshot=changed&&motion?captureSection(old):(changed?settleScene():null);
 if(changed){setDockSearch(false,{motion:false});scrollPositions.set(previous,window.scrollY);screenGeneration++}
 screen=next;document.body.dataset.view=next;
 for(const s of screens){const node=by(s);node.hidden=s!==next;node.inert=s!==next;node.setAttribute("aria-hidden",String(s!==next))}
 // The dock is a permanent sibling of every Studio screen; never remount or hide it on navigation.
 const nav=by("nav");
 const navAction={works:"werke",editor:quickMode?"neu":"werke",exhibitions:"termine",previews:"werke",history:"werke"}[next];if(navAction)nav.dispatchEvent(new CustomEvent("studio:pill-screen",{detail:{action:navAction}}));
 updateDockContext();
 document.querySelectorAll("[data-screen]").forEach(b=>{if(b.dataset.screen===next)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
 if(next==="works"){syncCategories();renderWorks();layoutWorks()}
 else if(next==="history")renderHistory();else if(next==="exhibitions"){renderEvents();if(accessPilot&&changed)loadCentralEvents()}
 if(scroll&&changed)window.scrollTo(0,next==="works"?listScroll:next==="editor"?0:(scrollPositions.get(next)||0));
 if(snapshot)crossfadeSection(snapshot,by(next));
}
async function route(next,{push=true}={}){
 if(!booted||busy||preparing||changingPhoto||navigating)return false;
 if(next===screen){if(next==="works")layoutWorks();return true}
 navigating=true;
 try{
 const returnId=screen==="editor"&&next==="works"?activeId:null,returnArt=returnId?captureArt(by("work-image")):null;
 if(screen==="editor"&&next!=="editor"){if(!await flush())return false;activeId=null;editing=null}
 if(screen==="works"&&next!=="works")listScroll=window.scrollY;
 setScreen(next);if(push)history.pushState({studio:next},"",next==="works"?studioHome:"#"+next);
 if(returnId){const tile=[...by("grid").children].find(n=>n.dataset.workId===returnId);if(tile){tile.focus({preventScroll:true});const token=screenGeneration;requestAnimationFrame(()=>{if(screenGeneration===token)flyArt(returnArt,tile.querySelector("img"))})}else by("search-toggle").focus({preventScroll:true})}
 return true;
 }finally{navigating=false}
}
function renderWorks(){
 if(!state||!base)return;
 const q=normalize(by("search").value.trim()),cat=by("category").value,f=by("filter").value;
 const signature=JSON.stringify([q,cat,f,shown]);if(lastRenderedState===state&&lastRenderSignature===signature)return;lastRenderedState=state;lastRenderSignature=signature;
 filtered=catalog(state,base.works).filter(r=>{const w=r.draft||r.published;return(!q||values(w).includes(q))&&(!cat||w.category===cat)&&(f==="all"||(f==="draft"&&r.draft)||(f==="public"&&r.published&&!r.hidden)||(f==="hidden"&&r.hidden))});
 const total=filtered.length;
 text("count",String(total));
 const filterCount=Number(Boolean(cat))+Number(f!=="all");text("filter-name",filterCount?"Suche und Filter · "+filterCount:"Suche und Filter");
 by("clear-search").hidden=!by("search").value;
 const grid=by('grid'),positions=captureGrid(grid),existing=new Map([...grid.children].map(n=>[n.dataset.workId,n])),next=[],newArt=[];
 for(const r of filtered.slice(0,shown)){
  const w=r.draft||r.published,assetKey=r.id+'|'+(w.imageKey||w.path||''),label=r.hidden?'Ausgeblendet':r.published?r.draft?'Änderungen offen':'':'Entwurf';
  const fingerprint=JSON.stringify([assetKey,titleOf(w),w.year||'',w.width||0,w.height||0,label]);
  const previous=existing.get(r.id);existing.delete(r.id);
  if(previous&&previous.dataset.fingerprint===fingerprint){next.push(previous);continue}
  if(previous){cancelEffect(previous);unwatchArt(previous.querySelector('img'));previous.remove()}
  const b=el('button','tile'),frame=el('span','thumb'),img=new Image();b.dataset.fingerprint=fingerprint;
  b.type="button";b.dataset.workId=r.id;b.setAttribute("aria-label",titleOf(w)+" bearbeiten");img.alt=titleOf(w);img.loading="lazy";img.decoding="async";
  if(w.width>0&&w.height>0){img.width=w.width;img.height=w.height;frame.style.setProperty("--art-ratio",String(Math.max(.22,Math.min(5,w.width/w.height))))}
  if(w.imageBlob||w.path&&w.width>0&&w.height>0){img.src=imageUrl(w);img.onerror=()=>{frame.replaceChildren(el("span","missing","Bild nicht verfügbar"))};frame.append(img)}
  else frame.append(el("span","missing","Noch kein Bild"));
  b.append(frame,el("strong","",titleOf(w)));
  if(w.year)b.append(el("span","tile-meta",String(w.year)));
  if(label)b.append(el("span","exception"+(r.hidden?" hidden-work":""),label));
  b.addEventListener("click",()=>openEditor(r.id,{art:captureArt(img)}));next.push(b);if(img.parentNode===frame)newArt.push({img,key:assetKey,delay:Math.min(72,(next.length-1)%5*18)})
 }
 for(const node of existing.values()){cancelEffect(node);unwatchArt(node.querySelector("img"));node.remove()}
 // Move only out-of-order nodes. Unchanged images and focus stay mounted.
 next.forEach((node,index)=>{if(grid.children[index]!==node)grid.insertBefore(node,grid.children[index]||null)});
 by("empty").hidden=total>0;by("more").hidden=shown>=total;layoutWorks();moveGrid(grid,positions);
 for(const item of newArt)watchArt(item.img,item.key,item.delay);
}
function queueLayout(){if(layoutRAF||screen!=="works")return;layoutRAF=requestAnimationFrame(()=>{layoutRAF=0;layoutWorks()})}
function layoutWorks(){
 const grid=by("grid"),width=grid.clientWidth;if(!width||screen!=="works")return;
 const tiles=[...grid.children],columns=innerWidth<=600?2:innerWidth<=880?3:innerWidth<1250?4:5,gap=innerWidth<=600?9:14,vertical=innerWidth<=600?15:20;
 if(!tiles.length){grid.style.height="0px";return}
 const col=(width-(columns-1)*gap)/columns;
 grid.classList.add("masonry-ready");
 for(const tile of tiles)tile.style.width=col+"px";
 const heights=tiles.map(t=>t.offsetHeight),bottoms=Array(columns).fill(0);
 tiles.forEach((tile,i)=>{let c=0;for(let j=1;j<columns;j++)if(bottoms[j]<bottoms[c])c=j;tile.style.left=(c*(col+gap))+"px";tile.style.top=bottoms[c]+"px";bottoms[c]+=heights[i]+vertical});
 grid.style.height=Math.max(0,...bottoms.map(v=>v? v-vertical:0))+"px";lastGridWidth=width;
}
if("ResizeObserver" in window)new ResizeObserver(()=>{if(screen==="works"&&by("grid").clientWidth!==lastGridWidth)queueLayout()}).observe(by("grid"));
window.addEventListener("resize",queueLayout,{passive:true});document.fonts?.ready.then(queueLayout);

function slotFor(id){
 const p=placementIds(state,base.rooms).flat();const i=p.indexOf(id);return i<0?null:i
}
function setSlots(value){
 const select=by("slot"),ids=placementIds(state,base.rooms).flat();select.replaceChildren(new Option("Nur im Werkarchiv",""));
 for(let i=0;i<30;i++){
  const id=ids[i],r=id?entry(state,base.works,id):null;
  const name=r?titleOf(r.published||r.draft):"Freier Platz";
  option(select,String(i),"Raum "+(Math.floor(i/10)+1)+" · "+(i%10+1)+" – "+name)
 }
 select.value=value==null?"":String(value);updateSlotNote()
}
function updateSlotNote(){
 const v=by("slot").value;if(v===""){text("slot-note","Das Werk erscheint im Werkarchiv, nicht an einer Wand.");return}
 const i=Number(v),other=placementIds(state,base.rooms).flat()[i];
 if(other&&other!==activeId){const r=entry(state,base.works,other);text("slot-note","Ersetzt an diesem Platz: "+titleOf(r?.published||r?.draft)+". Dieses Werk bleibt im Archiv.")}
 else text("slot-note","Das Werk erscheint an diesem Platz im Rundgang.")
}
function refreshQuick(){
 const ready=hasPicture(),root=by("editor");root.dataset.quick=String(quickMode);root.dataset.picture=String(ready);
 by("quick-intake").hidden=!quickMode||ready;by("work-form").hidden=quickMode&&!ready;
 by("quick-more").hidden=!quickMode;by("quick-actions").hidden=!quickMode;by("standard-actions").hidden=quickMode;
 by("replace-image").hidden=!ready;
 by("choose-photo").hidden=ready;by("choose-camera").hidden=ready;
 for(const id of ["replace-image","choose-photo","choose-camera"])by(id).disabled=changingPhoto||busy||preparing;
 text("quick-category",by("edit-category").value?categoryName(by("edit-category").value):"Auswählen");
 const {web,ig}=quickTargets;
 text("quick-disclosure",ig?"Nur auf diesem Gerät. Instagram wird simuliert.":"Nur auf diesem Gerät.");
 text("quick-publish-label",busy||preparing?"Wird gespeichert …":quickPublicationLabel(web,ig));
 by("quick-publish").disabled=busy||preparing||changingPhoto||!ready||!web&&!ig;
 by("quick-review").disabled=busy||preparing||changingPhoto;
}
function setQuickLock(on){quickLocked=on;by("work-form").inert=on;document.querySelector(".image-area").inert=on;by("back-editor").disabled=on;refreshQuick()}
function displayImage(){
 const image=by("work-image"),present=Boolean(editing.imageBlob||editing.path&&editing.width>0);
 image.hidden=!present;by("image-prompt").hidden=present;by("photo-label").classList.toggle("has-image",present);text("photo-action",present?"Bild ersetzen":"Bild auswählen");
 if(present){if(editing.width>0&&editing.height>0){image.width=editing.width;image.height=editing.height}image.src=imageUrl(editing);image.alt=titleOf(editing);image.onerror=()=>text("image-error","Dieses Bild kann nicht angezeigt werden.")}
 else image.removeAttribute("src");
 refreshQuick();
}
// Only real persistence can produce the save check. No idle draft badge.
function syncStatus(msg){
 clearTimeout(statusTimer);
 const root=by("save-state"),label=by("save-text");
 const saved=msg==="Entwurf gespeichert";
 const waiting=msg==="Wird gespeichert …"||msg==="Bild wird gelesen …";
 const changed=msg==="Änderungen offen";
 const error=msg==="Noch nicht gespeichert"||msg==="Änderung in anderem Fenster erkannt";
 const mode=saved?"saved":waiting?"pending":changed?"dirty":error?"error":"idle";
 const show=()=>{root.dataset.state=mode;label.textContent=saved?"Gespeichert":msg==="Neuer Entwurf"?"":msg;root.title=saved?"Auf diesem Gerät gespeichert":label.textContent};
 if(waiting){root.dataset.state="dirty";label.textContent="";root.title="";statusTimer=setTimeout(show,180)}
 else show();
}
function fitTitle(){
 const field=by("title");if(field.hidden||by("work-form").hidden)return;
 if(field.offsetWidth===0)return;
 field.style.height="auto";field.style.height=Math.max(52,field.scrollHeight)+"px";
}
function setOptionalFields(open,{motion=true}={}){
 by("quick-more").setAttribute("aria-expanded",String(open));panelOpen(by("optional-fields"),open,{motion});
}
function revealCapturedImage(first){
 revealElement(by("work-image"),{duration:300,from:.45,y:5});
 if(first)revealElement(by("work-form"),{duration:260,from:.6,y:4});
}

function renderEditor(){
 syncCategories();
 const r=current();text("editor-title",r?.published?"Werk bearbeiten":"Neues Werk");
 text("editor-status",r?.hidden?"Ausgeblendet":r?.published&&r.draft?"Änderungen noch nicht veröffentlicht":"");by("editor-status").hidden=!by("editor-status").textContent;
 text("title-label",quickMode?"Titel":"Titel");by("title").placeholder=quickMode?"Ohne Titel":"Titel eingeben";
 by("title").value=editing.title_de||"";by("edit-category").value=resolveCategory(state,editing.category)||(quickMode?"sonstige":"");
 setOptionalFields(!quickMode,{motion:false});by("year").value=editing.year??"";by("description").value=editing.description_de||"";by("description-details").open=Boolean(editing.description_de?.trim());text("description-summary",editing.description_de?.trim()?"Beschreibung":"Beschreibung hinzufügen");by("technique").value=editing.technique_de||"";by("dimensions").value=editing.dimensions||"";
 setSlots(r?.draft&&editing._desiredSlot!==undefined?editing._desiredSlot:slotFor(activeId));
 const b=by("visibility");b.hidden=!r?.published;b.textContent=r?.hidden?"Werk wieder anzeigen":"Von der Website ausblenden";
 displayImage();fitTitle();text("editor-error","");text("image-error","");syncStatus(r?.draft?"Entwurf gespeichert":"");by("room-details").open=false;
}
async function openEditor(id=null,{push=true,art=null}={}){
 if(!booted||busy||preparing||navigating||changingPhoto)return false;
 navigating=true;
 try{
 if(screen==="editor"&&!await flush())return false;
 settlePanels();
 if(screen==="works")listScroll=window.scrollY;
 const existing=id?entry(state,base.works,id):null;activeId=id||"new-"+uuid();quickMode=!existing?.published;quickTargets=quickChannelDefaults(existing);
 const w=existing?.draft||existing?.published;
 editing=w?{...w,_studioId:activeId}:{_studioId:activeId,path:"studio/"+activeId+".jpg",file:activeId+".jpg",title_de:"",category:"",year:null,description_de:"",technique_de:"",dimensions:"",width:0,height:0};
 expectedUpdated=existing?.updated||0;dirty=false;setScreen("editor");renderEditor();
 const token=screenGeneration;if(art)requestAnimationFrame(()=>{if(screenGeneration===token)flyArt(art,by("work-image"))});
 if(push)history.pushState({studio:"editor",id:activeId},"","#werk="+encodeURIComponent(activeId));
 if(quickMode&&!hasPicture())by(matchMedia("(pointer:coarse)").matches?"choose-camera":"choose-photo").focus({preventScroll:true});else by("back-editor").focus({preventScroll:true});
 return true;
 }finally{navigating=false}
}
function readForm(){
 if(!editing)return null;
 const cat=by("edit-category").value,year=by("year").value;
 return {...editing,title_de:by("title").value,category:cat,category_de:categories()[cat]||"",category_en:editing.category===cat?editing.category_en||"":"",year:year===""?null:Number(year),description_de:by("description").value,technique_de:by("technique").value,dimensions:by("dimensions").value,_desiredSlot:by("slot").value===""?null:Number(by("slot").value)}
}
function markDirty(){
 if(!editing)return;editing=readForm();dirty=true;syncStatus("Änderungen offen");clearTimeout(timer);timer=setTimeout(()=>flush(),650)
}
function flush(){
 clearTimeout(timer);if(saving)return saving.then(ok=>ok&&dirty?flush():ok);
 if(!editing||!activeId||!dirty)return Promise.resolve(true);
 const id=activeId,snapshot={...editing};dirty=false;syncStatus("Wird gespeichert …");
 saving=(async()=>{
  try{
   const saved=await mutate(s=>{
    const existing=entry(s,base.works,id);
    if((existing?.updated||0)!==expectedUpdated)throw Error("Das Werk wurde in einem anderen Fenster geändert. Deine Eingaben bleiben geöffnet.");
    return change(s,base.works,base.rooms,{type:"draft",id,data:snapshot,now:Math.max(Date.now(),expectedUpdated+1)});
   });
   state=saved;expectedUpdated=state.items[id].updated;
   if(activeId===id&&!dirty){syncStatus("Entwurf gespeichert");text("editor-error","")}
   return true;
  }catch(e){if(activeId===id){dirty=true;syncStatus("Noch nicht gespeichert");fail(e)}return false}
  finally{saving=null}
 })();
 return saving.then(ok=>ok&&dirty?flush():ok);
}
function validate(){
 if(quickMode){const w=quickWorkDefaults(readForm(),state);by("title").value=w.title_de;by("edit-category").value=w.category;fitTitle()}
 const w=readForm();if(!w?.imageBlob&&!(w?.width>0&&w?.height>0)){fail(Error("Bitte zuerst ein Bild auswählen."));by("choose-photo").focus();return false}
 if(!w.title_de.trim()){fail(Error("Bitte einen Titel eingeben oder «Ohne Titel» wählen."));by("title").focus();return false}
 if(!resolveCategory(state,w.category)){fail(Error("Bitte eine Kategorie wählen. Falls unklar: Sonstige."));by("category-open").focus();return false}
 if(w.year!==null&&(!Number.isInteger(w.year)||w.year<1900||w.year>2099)){setOptionalFields(true);fail(Error("Bitte ein gültiges Entstehungsjahr eingeben oder das Feld frei lassen."));by("year").focus();return false}
 editing={...w,title_de:w.title_de.trim()};dirty=true;return true;
}
async function photo(file){
 if(!file||!editing||changingPhoto||preparing||busy)return;
 const first=!hasPicture();changingPhoto=true;refreshQuick();text("image-error","");syncStatus("Bild wird gelesen …");const id=activeId;
 try{
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("Bitte ein JPG-, PNG- oder WebP-Bild auswählen. HEIC wird in dieser Testansicht noch nicht unterstützt.");
  if(file.size>25*1024*1024)throw Error("Dieses Bild ist grösser als 25 MB. Bitte eine kleinere Testaufnahme wählen.");
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71,webp=String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP";
  if(!jpg&&!png&&!webp)throw Error("Diese Datei ist kein gültiges unterstütztes Bild.");
  const u=URL.createObjectURL(file),img=new Image();let width,height;
  try{img.src=u;await img.decode();width=img.naturalWidth;height=img.naturalHeight}finally{URL.revokeObjectURL(u)}
  if(!width||!height||width*height>60e6)throw Error("Dieses Bild hat eine nicht unterstützte Auflösung.");
  if(activeId!==id)return;
  editing={...readForm(),imageBlob:file,imageKey:uuid(),width,height};displayImage();fitTitle();revealCapturedImage(first);markDirty();await flush()
 }catch(e){fail(e,"image-error");syncStatus(dirty?"Noch nicht gespeichert":current()?.draft?"Entwurf gespeichert":"")}finally{changingPhoto=false;by("photo").value="";by("camera").value="";refreshQuick()}
}
function confirm(title,message,yes){
 if(confirmResolve)return Promise.resolve(false);
 text("confirm-title",title);text("confirm-message",message);text("confirm-yes",yes);openDialog("confirm-dialog");
 by("confirm-cancel").focus();return new Promise(resolve=>confirmResolve=resolve);
}
function settleConfirm(value){if(!confirmResolve)return;const r=confirmResolve;confirmResolve=null;closeDialog("confirm-dialog");r(value)}
function choosePreview(tab){
 const previous=reviewTab,stage=by("review-stage"),snapshot=previous!==tab&&matchMedia("(max-width:600px)").matches&&stage.dataset.only==="both"?snapshotSheet(stage):null;
 reviewTab=tab;stage.dataset.preview=tab;
 by("preview-web-tab").setAttribute("aria-pressed",String(tab==="web"));
 by("preview-ig-tab").setAttribute("aria-pressed",String(tab==="ig"));
 if(snapshot)changeSheet(stage,snapshot,tab==="ig"?1:-1);
}
function updateReview(){
 const web=by("channel-web").checked,ig=by("channel-ig").checked,old=current(),length=by("caption").value.length;
 by("preview-web").hidden=!web;by("preview-ig").hidden=!ig;by("review-stage").hidden=!web&&!ig;by("review-none").hidden=web||ig;
 by("review-stage").dataset.only=web&&ig?"both":web?"web":"ig";by("preview-switch").hidden=!(web&&ig);
 if(reviewTab==="web"&&!web&&ig)choosePreview("ig");else if(reviewTab==="ig"&&!ig&&web)choosePreview("web");else choosePreview(reviewTab);
 by("repost-line").hidden=!ig||old?.ig?.state!=="simulated";
 by("publish").disabled=busy||(!web&&!ig)||(ig&&(length>2200||old?.ig?.state==="simulated"&&!by("repost").checked));
 text("caption-count",length+" / 2200");by("caption-count").classList.toggle("error",length>2200);
 text("publish",busy?"Wird gespeichert …":quickPublicationLabel(web,ig));if(quickMode){quickTargets={web,ig};refreshQuick()}
 const slot=editing?._desiredSlot,other=slot!=null?placementIds(state,base.rooms).flat()[slot]:null;
 by("replace-note").hidden=!web||!other||other===activeId;
 if(!by("replace-note").hidden){const r=entry(state,base.works,other);text("replace-note","Im Rundgang ersetzt das Werk "+titleOf(r?.published||r?.draft)+". Das bisherige Werk bleibt im Archiv.")}
}
async function preparePublication({preview=true}={}){
 if(busy||preparing||changingPhoto||!validate())return false;
 preparing=true;if(quickMode)setQuickLock(true);
 try{
  if(!await flush())return false;
  const w=editing,r=current(),src=imageUrl(w);
  for(const id of ["review-image","review-ig-image"]){by(id).src=src;by(id).alt=titleOf(w)}
  text("review-title",titleOf(w));text("review-meta",[w.year,categories()[w.category],w.technique_de,w.dimensions].filter(Boolean).join(" · "));text("review-description",w.description_de||"");
  const channels=quickMode?quickTargets:quickChannelDefaults(r);
  by("channel-web").checked=channels.web;by("channel-ig").checked=channels.ig;by("repost").checked=false;
  by("caption").value=w._igCaption??captionFor(w);text("review-error","");choosePreview("web");updateReview();
  // Unusual cases retain the full review: long caption, repeated Instagram post,
  // or replacement of an occupied 3D slot. No hidden approval or forced retry.
  const slot=w._desiredSlot,other=slot!=null?placementIds(state,base.rooms).flat()[slot]:null;
  if(!preview&&(channels.ig&&(by("caption").value.length>2200||r?.ig?.state==="simulated")||channels.web&&other&&other!==activeId)){
   preview=true;text("review-error","Bitte die Angaben vor der Veröffentlichung prüfen.")
  }
  if(preview){openDialog("review-dialog");return false}
  return true;
 }finally{preparing=false;if(quickMode)setQuickLock(false);updateReview()}
}
async function review(e){e?.preventDefault();await preparePublication({preview:true})}
async function quickPublish(){
 if(!quickMode||by("quick-publish").disabled)return;
 if(await preparePublication({preview:false}))await publish({direct:true})
}
function renderReceipt(web,ig){
 const root=by("result-channels");root.replaceChildren();
 for(const [channel,selected,status] of [["Website",web,"Lokal freigegeben"],["Instagram",ig,"Simuliert"]]){
  if(!selected)continue;const row=el("div");row.append(el("span","",channel),el("span","",status));root.append(row)
 }
}
async function publish({direct=false}={}){
 if(busy||by("publish").disabled)return;
 busy=true;if(direct)setQuickLock(true);by("publish").setAttribute("aria-busy","true");
 for(const id of ["channel-web","channel-ig","repost","reset-caption"])by(id).disabled=true;
 by("caption").readOnly=true;updateReview();
 try{
  if(!await flush())throw Error("Der Entwurf ist noch nicht gespeichert. Bitte erneut versuchen.");
  const id=activeId,web=by("channel-web").checked,ig=by("channel-ig").checked,slot=editing._desiredSlot;
  const expected=expectedUpdated,caption=by("caption").value,repost=by("repost").checked,approvedSlotOccupant=slot==null?null:placementIds(state,base.rooms).flat()[slot];
  state=await mutate(s=>{
   if((entry(s,base.works,id)?.updated||0)!==expected)throw Error("Der Entwurf wurde geändert. Bitte Vorschau erneut öffnen.");
   if(web&&slot!=null&&placementIds(s,base.rooms).flat()[slot]!==approvedSlotOccupant)throw Error("Der Ausstellungsplatz wurde geändert. Bitte Vorschau erneut öffnen.");
   return change(s,base.works,base.rooms,{type:"publish",id,website:web,instagram:ig,slot,caption,repost,now:Math.max(Date.now(),expected+1)});
  });
  expectedUpdated=state.items[id].updated;dirty=false;renderReceipt(web,ig);
  closeDialog("review-dialog");text("result-heading","Gespeichert");text("result-text","Nur auf diesem Gerät veröffentlicht.");
  by("result-view").hidden=!web;openDialog("result-dialog");
 }catch(e){fail(e,direct?"editor-error":"review-error")}finally{busy=false;by("publish").removeAttribute("aria-busy");for(const id of ["channel-web","channel-ig","repost","reset-caption"])by(id).disabled=false;by("caption").readOnly=false;if(direct)setQuickLock(false);updateReview()}
}
async function visibility(){
 if(busy||!activeId)return;
 const r=current();if(!r?.published)return;
 const hide=!r.hidden;
 const yes=await confirm(hide?"Werk ausblenden?":"Werk wieder anzeigen?",hide?"Das Werk verschwindet aus beiden Website-Testansichten, bleibt aber in deinem Archiv. Instagram bleibt unverändert.":"Die zuletzt freigegebene Fassung wird wieder sichtbar. Offene Änderungen bleiben Entwurf.",hide?"Ausblenden":"Wieder anzeigen");
 if(!yes)return;
 if(!await flush())return;
 busy=true;
 try{
  const id=activeId,expected=expectedUpdated;state=await mutate(s=>{if((entry(s,base.works,id)?.updated||0)!==expected)throw Error("Das Werk wurde in einem anderen Fenster geändert.");return change(s,base.works,base.rooms,{type:hide?"hide":"restore",id,now:Math.max(Date.now(),expected+1)})});
  expectedUpdated=state.items[id].updated;renderEditor();notify(hide?"Werk in der Testansicht ausgeblendet.":"Werk in der Testansicht wieder sichtbar.");
 }catch(e){fail(e)}finally{busy=false}
}

function renderCategoryList({reveal=false}={}){
 const root=by("category-list"),form=by("category-form"),manage=by("category-manage");
 const selected=resolveCategory(state,by("edit-category").value),registry=categories();
 if(categorySelection&&!Object.hasOwn(registry,categorySelection))categorySelection=null;
 const view=categoryAction?"form":categorySelection?"options":"list";
 for(const panel of [by("category-home"),by("category-options"),form])cancelDialogRows(panel);
 root.replaceChildren();
 by("category-home").hidden=view!=="list";by("category-options").hidden=view!=="options";form.hidden=view!=="form";
 by("category-step-back").hidden=view==="list"&&!categoryFromSettings&&!categoryManager;
 text("category-heading",categoryAction?categoryAction.type==="categoryAdd"?"Neue Kategorie":categoryAction.type==="categoryRename"?"Umbenennen":"Zusammenführen":categorySelection?registry[categorySelection]:categoryManager?"Kategorien":"Kategorie auswählen");
 manage.querySelector(".action-copy strong").textContent=categoryManager?"Kategorie auswählen":"Kategorien bearbeiten";
 manage.hidden=categoryManager&&(categoryFromSettings||screen!=="editor");
 by("category-merge").hidden=categorySelection==="sonstige";
 if(view==="list"){
  const counts=new Map();for(const r of catalog(state,base.works)){const w=r.draft||r.published;counts.set(w.category,(counts.get(w.category)||0)+1)}
  for(const [id,name] of Object.entries(registry).sort((x,y)=>x[1].localeCompare(y[1],"de"))){
   const count=counts.get(id)||0,b=actionRow(name,categoryManager?count+(count===1?" Werk":" Werke"):"",{icon:"tag",selected:!categoryManager&&id===selected,chevron:categoryManager});
   b.onclick=()=>{if(categoryManager){categorySelection=id;renderCategoryList({reveal:true});by("category-rename").focus({preventScroll:true})}else selectCategory(id)};
   root.append(b)
  }
 }
 if(reveal&&by("category-dialog").open)revealDialogRows(view==="form"?form:view==="options"?by("category-options"):by("category-home"))
}
function openCategories(manage=false,{fromSettings=false}={}){
 categoryManager=manage;categoryAction=null;categorySelection=null;categoryFromSettings=fromSettings;
 text("category-error","");renderCategoryList();
 if(fromSettings)switchDialog("profile-dialog","category-dialog");else openDialog("category-dialog")
}
function selectCategory(id){
 if(screen!=="editor"||!editing||!resolveCategory(state,id))return;
 by("edit-category").value=id;markDirty();refreshQuick();closeDialog("category-dialog");by("category-open").focus({preventScroll:true})
}
function startCategoryAction(type,id=null){
 categoryAction={type,id:id||"cat-"+uuid().toLowerCase()};categoryRevision=state.categoryRevision||0;text("category-error","");
 by("category-name-label").hidden=type==="categoryMerge";by("category-name").required=type!=="categoryMerge";by("category-name").value=type==="categoryRename"?categories()[id]:"";
 const target=by("category-target");by("category-target-label").hidden=type!=="categoryMerge";target.required=type==="categoryMerge";target.replaceChildren(new Option("Zielkategorie wählen",""));
 if(type==="categoryMerge")for(const [key,name] of Object.entries(categories()))if(key!==id)option(target,key,name);
 by("category-action-note").hidden=type!=="categoryMerge";
 text("category-action-note",type==="categoryMerge"?"Alle Werke bleiben erhalten und wechseln in die gewählte Kategorie.":"");
 text("category-submit",type==="categoryMerge"?"Zusammenführen":"Speichern");
 renderCategoryList({reveal:true});
 by(type==="categoryMerge"?"category-target":"category-name").focus({preventScroll:true})
}
function backCategory(){
 if(busy)return;text("category-error","");
 if(categoryAction){categoryAction=null;renderCategoryList({reveal:true});return}
 if(categorySelection){categorySelection=null;renderCategoryList({reveal:true});return}
 if(categoryFromSettings){switchDialog("category-dialog","profile-dialog");return}
 if(categoryManager){categoryManager=false;renderCategoryList({reveal:true});return}
 closeDialog("category-dialog")
}
async function saveCategory(e){
 e.preventDefault();if(busy||!categoryAction)return;const action={...categoryAction,name:by("category-name").value,target:by("category-target").value,expectedCategoryRevision:categoryRevision};busy=true;by("category-submit").disabled=true;
 try{
  if(screen==="editor"&&!await flush())throw Error("Bitte zuerst den Entwurf speichern.");
  state=await mutate(s=>change(s,base.works,base.rooms,action));syncCategories();
  if(screen==="editor"&&editing){const id=action.type==="categoryAdd"&&!categoryManager?action.id:resolveCategory(state,editing.category)||"sonstige";by("edit-category").value=id;markDirty();refreshQuick()}
  if(screen==="works")renderWorks();categoryAction=null;categorySelection=null;renderCategoryList({reveal:true});text("category-error","");
 }catch(e){fail(e,"category-error")}finally{busy=false;by("category-submit").disabled=false}
}

function renderHistory(){
 const list=by("history-list");list.replaceChildren();
 if(!state.history.length){list.append(el("p","note","Hier erscheinen deine Testveröffentlichungen und Änderungen."));return}
 for(const h of state.history){const row=el("div","line-row"),content=el("div");content.append(el("h2","",h.label),el("p","muted",h.detail+" · "+new Date(h.at).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"})));row.append(content);list.append(row)}
}

function eventState(){return accessPilot?{...state,events:centralEvents||{}}:state}
async function loadCentralEvents(){
 if(!accessPilot)return true;
 if(centralLoading)return centralLoading;
 centralLoading=(async()=>{try{centralEvents=eventMap((await eventRequest()).events);centralError="";return true}catch(e){centralError=e.message;return false}finally{centralLoading=null;if(screen==="exhibitions"&&booted)renderEvents()}})();
 return centralLoading
}
async function storeEvent(action){
 if(!accessPilot){state=await mutate(s=>change(s,base.works,base.rooms,action));return}
 if(!centralEvents)throw Error("Kalender noch nicht verfügbar.");
 const expected=action.expectedEvent?.revision??0;
 try{
  const result=await eventRequest({...action,expectedRevision:expected,expectedEvent:undefined,preserveStatus:undefined});
  centralEvents={...centralEvents,[result.event.id]:result.event}
 }catch(e){await loadCentralEvents();throw e}
}
function renderEvents(){
 const list=by("event-list"),events=accessPilot&&!centralEvents?[]:eventsFor(eventState()),today=localToday();list.replaceChildren();
 const upcoming=events.filter(e=>!e.cancelled&&e.endDate>=today).sort((a,b)=>a.startDate.localeCompare(b.startDate));
 if(accessPilot&&!centralEvents){list.append(el("p","agenda-empty",centralError||"Termine werden geladen …"))}
 else if(upcoming.length){
  list.append(el("h2","agenda-heading","Nächste Ausstellungen"));
  for(const e of upcoming.slice(0,4)){
   const row=el("button","agenda-row");row.type="button";row.append(el("span","agenda-date",dateRange(e)),el("span","agenda-name",e.title==="Ausstellung"?e.venue:e.title+" · "+e.venue),el("span","agenda-arrow","›"));row.onclick=()=>openEvent(e);list.append(row)
  }
 }else list.append(el("p","agenda-empty","Keine bevorstehende Ausstellung."));
 by("cancel-event-open").disabled=!events.some(e=>!e.cancelled);
 by("new-event").disabled=accessPilot&&!centralEvents;
 text("event-connect-status",centralError);by("event-connect-status").hidden=!accessPilot||!centralError;
 renderCalendar(by("calendar"),accessPilot&&!centralEvents?[]:calendarEvents(eventState()),{onEvent:id=>{const e=eventsFor(eventState()).find(e=>e.id===id);if(e)openEvent(e)},onDate:date=>{if(!accessPilot||centralEvents)openEvent(null,null,date)},month:by("calendar-month"),year:by("calendar-year"),error:by("calendar-error"),active:()=>screen==="exhibitions"});
 renderSources();
 if(!sourceAttempted&&(!state.sourceScan?.fetchedAt||Date.now()-Date.parse(state.sourceScan.fetchedAt)>21600000)){sourceAttempted=true;scanSource()}
}
function renderCancelEvents(){
 const list=by("cancel-event-list"),q=normalize(by("cancel-event-search").value.trim()),today=localToday();list.replaceChildren();
 const rows=eventsFor(eventState()).filter(e=>!e.cancelled&&(!q||normalize(e.title+" "+e.venue+" "+dateRange(e)).includes(q))).sort((a,b)=>Number(b.endDate>=today)-Number(a.endDate>=today)||(a.endDate>=today&&b.endDate>=today?a.startDate.localeCompare(b.startDate):b.startDate.localeCompare(a.startDate)));
 for(const e of rows){const button=el("button","choice-event");button.type="button";const content=el("span","category-choice-copy");content.append(el("strong","",e.title==="Ausstellung"?e.venue:e.title+" · "+e.venue),el("small","",dateRange(e)));button.append(content,el("span","agenda-arrow","›"));button.onclick=()=>cancelEvent(e);list.append(button)}
 if(!rows.length)list.append(el("p","note","Keine passende Ausstellung."));
}
async function cancelEvent(e){
 if(busy)return;
 if(!await confirm("Ausstellung absagen?",e.venue+" · "+dateRange(e)+". Der Termin bleibt gespeichert und wird als abgesagt gekennzeichnet.","Absagen"))return;
 busy=true;try{await storeEvent({type:"cancelEvent",id:e.id,expectedEvent:e});closeDialog("cancel-event-dialog");renderEvents();notify("Ausstellung abgesagt.")}catch(err){fail(err,"cancel-event-error")}finally{busy=false}
}
async function restoreEvent(){
 if(busy||!eventOriginal?.cancelled)return;
 const id=eventOriginal.id;busy=true;try{await storeEvent({type:"restoreEvent",id,expectedEvent:eventOriginal});closeDialog("event-dialog");renderEvents();notify("Absage zurückgenommen.")}catch(e){fail(e,"event-error")}finally{busy=false}
}
function renderSources(){
 const list=by("source-candidates"),{history,review,relevant}=sourceReviewGroups(eventState()),onlyUpcoming=sourceMode==="upcoming";
 list.replaceChildren();
 // The calendar shows only current/future, reliably dated proposals.
 // Old archives, uncertain dates and technical health stay in settings.
 by("open-import").hidden=!relevant.length;
 text("upcoming-review-label",relevant.length===1?"Neue Ausstellung prüfen":relevant.length+" neue Ausstellungen prüfen");
 const pending=[history.length?history.length+" im Archiv":"",review.length?review.length+" Angaben prüfen":""].filter(Boolean);
 const summary=sourceBusy?"Abgleich läuft …":sourceError?"Quelle prüfen":pending.length?"Einträge prüfen":"";
 text("source-summary",summary);by("source-summary").hidden=!summary;
 text("source-title",onlyUpcoming?"Neue Terminvorschläge":"Archiv und Quellen");
 by("source-meta").hidden=onlyUpcoming;
 by("source-explanation").hidden=onlyUpcoming;
 text("source-status",sourceError||(state.sourceScan?"Zuletzt geprüft: "+new Date(state.sourceScan.fetchedAt).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"}):"Noch kein erfolgreicher Abgleich."));
 by("scan-source").disabled=sourceBusy;
 by("source-archive").hidden=!history.length;
 by("import-history").hidden=!history.length;by("import-history").disabled=sourceBusy||busy;
 text("import-history",history.length+" Termine übernehmen");
 const rows=onlyUpcoming?relevant:review;
 by("source-review-heading").hidden=onlyUpcoming||!rows.length;
 for(const r of rows){
  const row=actionRow(r.venue,r.rawDate+(r.review?" · "+r.reason:""),{icon:"calendar"});
  row.onclick=()=>{closeDialog("source-dialog");openEvent({...r,visible:true,cancelled:false},r)};list.append(row)
 }
 if(!rows.length&&(onlyUpcoming||!history.length))list.append(el("p","note","Keine offenen Terminvorschläge."));
}
function openSourceDialog(mode="all",{fromSettings=false}={}){
 sourceMode=mode;sourceFromSettings=fromSettings;by("source-back").hidden=!fromSettings;renderSources();
 if(fromSettings)switchDialog("profile-dialog","source-dialog");else openDialog("source-dialog")
}
async function scanSource(){
 if(sourceBusy||!booted)return;sourceBusy=true;sourceError="";renderSources();
 try{
  const response=await fetch("/api/exhibitions-source",{signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error("Terminseite derzeit nicht erreichbar. Bestehende Einträge bleiben erhalten.");
  const data=await response.json();
  if(data.source!=="https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch"||!Number.isFinite(Date.parse(data.fetchedAt))||!Array.isArray(data.rows)||data.rows.length<3||data.rows.length>250||!data.rows.every(r=>/^[a-f0-9]{32}$/.test(r.sourceKey)&&typeof r.venue==="string"&&typeof r.rawDate==="string"))throw Error("Terminformat nicht erkannt. Es wurde nichts übernommen.");
  state=await mutate(s=>({...s,sourceScan:data}));
 }catch(e){sourceError=e.message||"Terminprüfung fehlgeschlagen."}
 finally{sourceBusy=false;renderSources()}
}
async function importHistory(){
 if(busy||sourceBusy)return;
 const rows=importableHistory(eventState()),keys=rows.map(r=>r.sourceKey);if(!keys.length)return;
 if(!await confirm("Archiv übernehmen?",keys.length+(accessPilot?" Termine werden auf der öffentlichen V1 veröffentlicht.":" Termine werden den lokalen Website-Vorschauen hinzugefügt."),"Übernehmen"))return;
 busy=true;
 try{if(accessPilot){for(const r of rows)await storeEvent({type:"saveEvent",id:"source-"+r.sourceKey,expectedEvent:{revision:0},event:{title:r.title,venue:r.venue,startDate:r.startDate,endDate:r.endDate,sourceKey:r.sourceKey,sourceDescription:r.description}})}else state=await mutate(s=>acceptSourceRows(s,base.works,base.rooms,keys,{historicalOnly:true}));if(screen==="exhibitions")renderEvents();else renderSources();notify("Termine übernommen.")}
 catch(e){sourceError=e.message;renderSources()}finally{busy=false;renderSources()}
}

function openEvent(e=null,source=null,date=null){
 if(accessPilot&&!centralEvents){notify("Kalender noch nicht verfügbar.");return}
 by("event-publish-note").hidden=!accessPilot;text("event-submit",accessPilot?"Speichern und veröffentlichen":"Ausstellung speichern");
 eventOriginal=source?null:e;
 editingSource=source||e?.sourceKey&&e||null;
 editingEvent=e?.id||(source?"source-"+source.sourceKey:"event-"+uuid());text("event-heading",source?"Ausstellung prüfen":e?"Ausstellung bearbeiten":"Neue Ausstellung");by("event-title").value=e?.title||"Ausstellung";by("event-venue").value=e?.venue||"";by("event-start").value=e?.startDate||date||"";by("event-end").value=e?.endDate||date||"";by("event-restore").hidden=!eventOriginal?.cancelled;by("event-status-note").hidden=!eventOriginal?.cancelled&&eventOriginal?.visible!==false;text("event-status-note",eventOriginal?.cancelled?"Abgesagt":"Nicht veröffentlicht");text("event-error","");openDialog("event-dialog");
}
async function saveEvent(e){
 e.preventDefault();if(busy)return;busy=true;
 const event={...(editingSource?{source:editingSource.source,sourceKey:editingSource.sourceKey,sourceDescription:editingSource.description||editingSource.sourceDescription}:eventOriginal?.source?{source:eventOriginal.source}:{}),title:by("event-title").value.trim(),venue:by("event-venue").value.trim(),startDate:by("event-start").value,endDate:by("event-end").value,visible:eventOriginal?.visible??true,cancelled:eventOriginal?.cancelled??false};
 try{await storeEvent({type:"saveEvent",id:editingEvent,event,expectedEvent:eventOriginal||undefined,preserveStatus:Boolean(eventOriginal)});closeDialog("event-dialog");if(screen==="exhibitions")renderEvents();else renderSources();notify(accessPilot?"Ausstellung auf V1 veröffentlicht.":"Ausstellung gespeichert.")}catch(e){fail(e,"event-error")}finally{busy=false}
}
document.querySelectorAll("[data-screen]").forEach(b=>b.addEventListener("click",async()=>{closeDialog("menu-dialog");await route(b.dataset.screen)}));
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>closeDialog(b.dataset.close)));
by("manage-access").addEventListener("click",async e=>{e.preventDefault();if(!await flush())return;location.assign(previewPilot?"/preview/access/":"/zugang/")});
by("profile").onclick=()=>switchDialog("menu-dialog","profile-dialog");by("back-editor").onclick=()=>route("works");
by("nav").addEventListener("studio:pill-action",e=>{
 if(!booted||busy||preparing||changingPhoto||navigating||document.querySelector("dialog[open]")){e.preventDefault();return}
 const action=e.detail.action;
 if(action==="werke"&&screen==="works"){setDockSearch(!dockSearchOpen,{focus:true});return}
 if(action==="neu"){setDockSearch(false,{motion:false});
  if(screen==="exhibitions"){openEvent();return}
  if(screen==="editor"&&quickMode){by(hasPicture()?"title":matchMedia("(pointer:coarse)").matches?"choose-camera":"choose-photo").focus({preventScroll:true});return}
  openEditor();return
 }
 if(action==="optionen"){setDockSearch(false,{motion:false});openDialog("profile-dialog");return}
 const target={werke:"works",termine:"exhibitions"}[action];if(target)route(target)
});
by("nav").addEventListener("studio:pill-menu",e=>{if(e.detail.open)setDockSearch(false,{motion:false})});
document.addEventListener("pointerdown",e=>{if(dockSearchOpen&&!by("dock-search-panel").contains(e.target)&&!by("nav").contains(e.target))setDockSearch(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&dockSearchOpen&&!document.querySelector("dialog[open]")){e.preventDefault();setDockSearch(false,{focus:true})}});
by("clear-search").onclick=()=>{by("search").value="";shown=48;window.scrollTo(0,0);renderWorks();by("search").focus({preventScroll:true})};
by("reset-filters").onclick=()=>{by("category").value="";by("filter").value="all";shown=48;window.scrollTo(0,0);renderWorks()};
by("preview-web-tab").onclick=()=>choosePreview("web");by("preview-ig-tab").onclick=()=>choosePreview("ig");
by("caption").addEventListener("input",()=>{if(!editing)return;editing={...editing,_igCaption:by("caption").value};markDirty();updateReview()});
by("reset-caption").onclick=()=>{if(!editing)return;delete editing._igCaption;by("caption").value=captionFor(editing);markDirty();updateReview()};
for(const id of ["search","category","filter"])by(id).addEventListener(id==="search"?"input":"change",()=>{shown=48;window.scrollTo(0,0);renderWorks()});
by("clear-filters").onclick=()=>{by("search").value="";by("category").value="";by("filter").value="all";shown=48;window.scrollTo(0,0);renderWorks()};
by("more").onclick=()=>{shown+=48;renderWorks()};
for(const id of controls.filter(id=>id!=="title"))by(id).addEventListener(id==="slot"||id==="edit-category"?"change":"input",()=>{if(id==="slot")updateSlotNote();markDirty();refreshQuick()});
by("untitled").onclick=()=>{by("title").value="Ohne Titel";fitTitle();markDirty()};
by("choose-photo").onclick=()=>by("photo").click();by("choose-camera").onclick=()=>by("camera").click();
for(const id of ["photo","camera"])by(id).onchange=e=>photo(e.target.files?.[0]);
by("quick-more").onclick=()=>setOptionalFields(by("quick-more").getAttribute("aria-expanded")!=="true");
for(const d of document.querySelectorAll("details:has(> .disclosure-body)"))bindDisclosure(d);
by("title").addEventListener("input",()=>{const field=by("title");if(/[\r\n]/.test(field.value))field.value=field.value.replace(/[\r\n]+/g," ");fitTitle();markDirty()});
by("title").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();by("title").blur()}});
by("description-details").addEventListener("toggle",()=>text("description-summary",by("description-details").open||by("description").value.trim()?"Beschreibung":"Beschreibung hinzufügen"));
window.addEventListener("resize",()=>{if(screen==="editor")fitTitle()},{passive:true});
document.fonts?.ready.then(()=>{if(screen==="editor")fitTitle()});
by("quick-review").onclick=review;by("quick-publish").onclick=quickPublish;
by("replace-image").onclick=()=>openDialog("image-source-dialog");
by("source-camera").onclick=()=>{closeDialog("image-source-dialog");by("camera").click()};by("source-file").onclick=()=>{closeDialog("image-source-dialog");by("photo").click()};
by("work-form").onsubmit=e=>{e.preventDefault();if(!quickMode)review(e)};by("publish").onclick=()=>publish();for(const id of ["channel-web","channel-ig","repost"])by(id).onchange=updateReview;
by("visibility").onclick=visibility;by("confirm-cancel").onclick=()=>settleConfirm(false);by("confirm-yes").onclick=()=>settleConfirm(true);
by("confirm-dialog").addEventListener("cancel",e=>{e.preventDefault();settleConfirm(false)});
by("result-done").onclick=async()=>{closeDialog("result-dialog");await route("works")};by("result-view").onclick=async()=>{closeDialog("result-dialog");await route("previews")};by("result-dialog").addEventListener("cancel",()=>{setTimeout(()=>route("works"),0)});by("review-dialog").addEventListener("close",()=>resetSheet(by("review-stage")));
by("new-event").onclick=()=>openEvent();by("event-form").onsubmit=saveEvent;
by("cancel-event-open").onclick=()=>{by("cancel-event-search").value="";text("cancel-event-error","");renderCancelEvents();openDialog("cancel-event-dialog")};
by("cancel-event-search").oninput=renderCancelEvents;by("event-restore").onclick=restoreEvent;
by("calendar-prev").onclick=()=>calendarCommand("prev");by("calendar-next").onclick=()=>calendarCommand("next");by("calendar-today").onclick=()=>calendarCommand("today");by("calendar-year").onchange=()=>calendarCommand("year",by("calendar-year").value);
by("open-import").onclick=()=>openSourceDialog("upcoming");
by("category-open").onclick=()=>openCategories(false);by("manage-categories-settings").onclick=()=>openCategories(true,{fromSettings:true});
by("category-add").onclick=()=>startCategoryAction("categoryAdd");
by("category-manage").onclick=()=>{categoryManager=!categoryManager;categoryAction=null;categorySelection=null;renderCategoryList({reveal:true})};
by("category-step-back").onclick=backCategory;
by("category-rename").onclick=()=>{if(categorySelection)startCategoryAction("categoryRename",categorySelection)};
by("category-merge").onclick=()=>{if(categorySelection)startCategoryAction("categoryMerge",categorySelection)};
by("category-form").onsubmit=saveCategory;
by("scan-source").onclick=scanSource;by("import-history").onclick=importHistory;
by("instagram-connect").onclick=()=>switchDialog("profile-dialog","instagram-setup-dialog");
by("instagram-back").onclick=()=>switchDialog("instagram-setup-dialog","profile-dialog");
by("open-sources").onclick=()=>{openSourceDialog("all",{fromSettings:true});if(!state.sourceScan&&!sourceBusy)scanSource()};
by("source-back").onclick=()=>switchDialog("source-dialog","profile-dialog");
window.addEventListener("popstate",async e=>{
 for(const id of ["confirm-dialog","result-dialog","review-dialog","category-dialog","cancel-event-dialog","source-dialog","image-source-dialog","event-dialog","instagram-setup-dialog","profile-dialog","menu-dialog"])if(by(id).open){if(id==="confirm-dialog")settleConfirm(false);else closeDialog(id);history.pushState({studio:screen,id:activeId},"",screen==="editor"?"#werk="+encodeURIComponent(activeId):"#"+screen);return}
 if(!booted)return;const target=e.state?.studio||"works";
 if(target==="editor"&&e.state?.id){await openEditor(e.state.id,{push:false})}
 else if(!await route(screens.includes(target)?target:"works",{push:false}))history.replaceState({studio:"editor",id:activeId},"","#werk="+encodeURIComponent(activeId))
});
window.addEventListener("beforeunload",e=>{if(dirty||saving||changingPhoto||busy||preparing){e.preventDefault();e.returnValue=""}});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&dirty)flush()});
onChange(async()=>{if(!booted)return;if(screen==="editor"){syncStatus("Änderung in anderem Fenster erkannt");return}try{state=await readState();setScreen(screen,{scroll:false})}catch(e){notify(e.message)}});
async function boot(){
 try{
  if(accessPilot){const r=await fetch("/api/studio-access?op=session",{cache:"no-store",credentials:"same-origin"});if(!r.ok)throw Error("Zugang konnte gerade nicht geprüft werden. Bitte Seite erneut öffnen.");const access=await r.json();by("manage-access").hidden=access.role!=="owner";if(!access.authenticated){location.replace(access.ownerRemembered?"/zugang/":location.hostname==="eckhard-besuden-studio.vercel.app"?"/einladung/":"/#studio-verbinden");return}}
  if(previewPilot){if(sessionStorage.getItem('besuden-access-preview-session')!=='demo'){location.replace('/preview/access/');return}by('manage-access').hidden=false;by('manage-access').href='/preview/access/';by('back-public').hidden=false;by('back-public').href='/'}
  [base,state]=await Promise.all([baseData(),readState()]);
  syncCategories();
  booted=true;by("main").setAttribute("aria-busy","false");
  if(accessPilot){by("back-public").hidden=false;by("back-public").href=location.hostname==="eckhard-besuden-studio.vercel.app"?"/preview/v1/":"/";loadCentralEvents()}
  const hash=location.hash;
  if(hash.startsWith("#werk=")){const id=decodeURIComponent(hash.slice(6));if(entry(state,base.works,id)){history.replaceState({studio:"editor",id},"",hash);await openEditor(id,{push:false});return}}
  const target=hash.slice(1);const selected=["exhibitions","previews"].includes(target)?target:"works";history.replaceState({studio:selected},"",selected==="works"?studioHome:"#"+selected);setScreen(selected,{scroll:false})
 }catch(e){by("main").setAttribute("aria-busy","false");by("fatal").hidden=false;text("fatal","Studio konnte nicht geladen werden: "+e.message+". Bitte Seite neu laden.");by("nav").inert=true;by("nav").setAttribute("aria-disabled","true")}
}
boot();
