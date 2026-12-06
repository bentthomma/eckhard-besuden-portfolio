import {categories,idOf,entry,catalog,placementIds,change,captionFor,dateRange,eventsFor,eventStatus,localToday} from './catalog-core.mjs';
import {baseData,readState,mutate,reset,imageUrl,onChange} from './data.mjs';
const $=s=>document.querySelector(s), by=id=>document.getElementById(id), text=(id,value)=>{by(id).textContent=value??""};
const controls=["title","edit-category","year","description","technique","dimensions","slot"];
const screens=["works","editor","history","exhibitions","previews"];
let base,state,screen="works",activeId=null,editing=null,expectedUpdated=0,dirty=false,pending=Promise.resolve(),timer=0,shown=48,filtered=[],listScroll=0,editingEvent=null,toastTimer=0,confirmResolve=null,busy=false,booted=false,changingPhoto=false;
const uuid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
const titleOf=w=>w?.title_de||w?.title_en||"Ohne Titel";
const current=()=>entry(state,base.works,activeId);
const values=w=>[w.title_de,w.title_en,w.category_de,w.year,w.description_de].filter(Boolean).join(" ").normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase("de");
const normalize=x=>String(x).normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase("de");
function el(tag,cls,content){const node=document.createElement(tag);if(cls)node.className=cls;if(content!=null)node.textContent=content;return node}
function option(select,value,label){select.add(new Option(label,value))}
function notify(message){clearTimeout(toastTimer);text("toast",message);by("toast").hidden=false;toastTimer=setTimeout(()=>{by("toast").hidden=true},3600)}
function fail(e,id="editor-error"){text(id,e?.message||"Das hat nicht funktioniert. Bitte erneut versuchen.")}
function closeDialog(id){const d=by(id);if(d.open)d.close()}
function openDialog(id){const d=by(id);if(!d.open)d.showModal()}
function setScreen(next,{scroll=true}={}){
 screen=next;screens.forEach(s=>{by(s).hidden=s!==next});by("nav").hidden=next==="editor";
 document.querySelectorAll("[data-screen]").forEach(b=>{if(b.dataset.screen===next)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
 if(next==="works"){renderWorks();if(scroll)requestAnimationFrame(()=>window.scrollTo(0,listScroll))}
 else if(next==="history")renderHistory();else if(next==="exhibitions")renderEvents();
 if(next!=="works"&&scroll)window.scrollTo(0,0);
}
async function route(next,{push=true}={}){
 if(!booted||busy)return false;
 if(screen==="editor"&&next!=="editor"){if(!await flush())return false;activeId=null;editing=null}
 if(screen==="works"&&next!=="works")listScroll=window.scrollY;
 setScreen(next);if(push)history.pushState({studio:next},"",next==="works"?"/":"#"+next);
 return true;
}
function renderWorks(){
 if(!state||!base)return;
 const q=normalize(by("search").value.trim()),cat=by("category").value,f=by("filter").value;
 filtered=catalog(state,base.works).filter(r=>{const w=r.draft||r.published;return(!q||values(w).includes(q))&&(!cat||w.category===cat)&&(f==="all"||(f==="draft"&&r.draft)||(f==="public"&&r.published&&!r.hidden)||(f==="hidden"&&r.hidden))});
 const total=filtered.length;
 text("count",total+" "+(total===1?"Werk":"Werke"));
 const frag=document.createDocumentFragment();
 for(const r of filtered.slice(0,shown)){
  const w=r.draft||r.published,b=el("button","tile"),frame=el("span","thumb"),img=new Image();
  b.type="button";b.setAttribute("aria-label",titleOf(w)+" bearbeiten");img.alt=titleOf(w);img.loading="lazy";img.decoding="async";
  if(w.width>0&&w.height>0){img.width=w.width;img.height=w.height}
  if(w.imageBlob||w.path&&w.width>0&&w.height>0){img.src=imageUrl(w);img.onerror=()=>{frame.replaceChildren(el("span","missing","Bild nicht verfügbar"))};frame.append(img)}
  else frame.append(el("span","missing","Noch kein Bild"));
  const meta=el("span","tile-meta"),label=r.hidden?"Ausgeblendet":r.published?r.draft?"Online · Änderungen offen":"Online":"Entwurf";
  meta.append(document.createTextNode([w.year,categories[w.category]||w.category_de].filter(Boolean).join(" · ")+" "),el("span","",label));
  b.append(frame,el("strong","",titleOf(w)),meta);b.addEventListener("click",()=>openEditor(r.id));frag.append(b)
 }
 by("grid").replaceChildren(frag);by("empty").hidden=total>0;by("more").hidden=shown>=total;
}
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
function displayImage(){
 const image=by("work-image"),present=Boolean(editing.imageBlob||editing.path&&editing.width>0);
 image.hidden=!present;by("image-prompt").hidden=present;
 if(present){image.src=imageUrl(editing);image.alt=titleOf(editing);image.onerror=()=>text("image-error","Dieses Bild kann nicht angezeigt werden.")}
 else image.removeAttribute("src");
}
function syncStatus(msg){text("save-state",msg)}
function renderEditor(){
 const r=current();text("editor-title",r?.published?"Werk bearbeiten":"Neues Werk");
 text("editor-status",r?.hidden?"Dieses Werk ist ausgeblendet.":r?.published?"Das öffentliche Werk ändert sich erst bei der Freigabe.":"Dein Entwurf wird auf diesem Gerät gesichert.");
 by("title").value=editing.title_de||"";by("edit-category").value=editing.category||"";by("year").value=editing.year??"";by("description").value=editing.description_de||"";by("technique").value=editing.technique_de||"";by("dimensions").value=editing.dimensions||"";
 setSlots(r?.draft&&editing._desiredSlot!==undefined?editing._desiredSlot:slotFor(activeId));
 const b=by("visibility");b.hidden=!r?.published;b.textContent=r?.hidden?"Werk wieder anzeigen":"Von der Website ausblenden";
 displayImage();text("editor-error","");text("image-error","");syncStatus(r?.draft?"Entwurf gespeichert":r?.published?"":"Neuer Entwurf");by("room-details").open=false;
}
async function openEditor(id=null,{push=true}={}){
 if(!booted||busy)return;
 if(screen==="editor"&&!await flush())return;
 if(screen==="works")listScroll=window.scrollY;
 const existing=id?entry(state,base.works,id):null;activeId=id||"new-"+uuid();
 const w=existing?.draft||existing?.published;
 editing=w?{...w,_studioId:activeId}:{_studioId:activeId,path:"studio/"+activeId+".jpg",file:activeId+".jpg",title_de:"",category:"",year:null,description_de:"",technique_de:"",dimensions:"",width:0,height:0};
 expectedUpdated=existing?.updated||0;dirty=false;setScreen("editor");renderEditor();
 if(push)history.pushState({studio:"editor",id:activeId},"","#werk="+encodeURIComponent(activeId));
 if(!w)by("title").focus({preventScroll:true});
}
function readForm(){
 if(!editing)return null;
 const cat=by("edit-category").value,year=by("year").value;
 return {...editing,title_de:by("title").value,category:cat,category_de:categories[cat]||"",category_en:editing.category===cat?editing.category_en||"":"",year:year===""?null:Number(year),description_de:by("description").value,technique_de:by("technique").value,dimensions:by("dimensions").value,_desiredSlot:by("slot").value===""?null:Number(by("slot").value)}
}
function markDirty(){
 if(!editing)return;editing=readForm();dirty=true;syncStatus("Wird gespeichert …");clearTimeout(timer);timer=setTimeout(()=>flush(),650)
}
function flush(){
 clearTimeout(timer);if(!editing||!activeId)return pending.then(()=>true,()=>false);
 if(!dirty)return pending.then(()=>true,()=>false);
 const id=activeId,snapshot={...editing};dirty=false;
 const save=async()=>{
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
 };
 pending=pending.then(save,save);return pending
}
function validate(){
 const w=readForm();if(!w?.imageBlob&&!(w?.width>0&&w?.height>0)){fail(Error("Bitte zuerst ein Bild auswählen."));by("choose-photo").focus();return false}
 if(!w.title_de.trim()){fail(Error("Bitte einen Titel eingeben oder «Ohne Titel» wählen."));by("title").focus();return false}
 if(!categories[w.category]){fail(Error("Bitte eine Kategorie wählen. Falls unklar: Sonstige."));by("edit-category").focus();return false}
 if(w.year!==null&&(!Number.isInteger(w.year)||w.year<1900||w.year>2099)){fail(Error("Bitte ein gültiges Entstehungsjahr eingeben oder das Feld frei lassen."));by("year").focus();return false}
 editing={...w,title_de:w.title_de.trim()};dirty=true;return true;
}
async function photo(file){
 if(!file||!editing||changingPhoto)return;
 changingPhoto=true;text("image-error","");const id=activeId;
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
  editing={...readForm(),imageBlob:file,imageKey:uuid(),width,height};displayImage();markDirty();await flush()
 }catch(e){fail(e,"image-error")}finally{changingPhoto=false;by("photo").value="";by("camera").value=""}
}
function confirm(title,message,yes){
 if(confirmResolve)return Promise.resolve(false);
 text("confirm-title",title);text("confirm-message",message);text("confirm-yes",yes);openDialog("confirm-dialog");
 by("confirm-cancel").focus();return new Promise(resolve=>confirmResolve=resolve);
}
function settleConfirm(value){if(!confirmResolve)return;const r=confirmResolve;confirmResolve=null;closeDialog("confirm-dialog");r(value)}
function updateReview(){
 const web=by("channel-web").checked,ig=by("channel-ig").checked,old=current();
 by("caption-label").hidden=!ig;by("repost-line").hidden=!ig||old?.ig?.state!=="simulated";
 by("publish").disabled=busy||(!web&&!ig)||(ig&&old?.ig?.state==="simulated"&&!by("repost").checked);
 text("publish",web&&ig?"Website & Instagram testen":web?"Auf Website testen":ig?"Instagram-Test erstellen":"Veröffentlichungsort wählen");
 const slot=editing?._desiredSlot,other=slot!=null?placementIds(state,base.rooms).flat()[slot]:null;
 by("replace-note").hidden=!web||!other||other===activeId;
 if(!by("replace-note").hidden){const r=entry(state,base.works,other);text("replace-note","Im Rundgang ersetzt das Werk "+titleOf(r?.published||r?.draft)+". Das bisherige Werk bleibt im Archiv.")}
}
async function review(e){
 e.preventDefault();if(busy||changingPhoto||!validate())return;
 if(!await flush())return;
 const w=editing,r=current();
 by("review-image").src=imageUrl(w);by("review-image").alt=titleOf(w);text("review-title",titleOf(w));
 by("channel-web").checked=true;by("channel-ig").checked=!r?.published&&!r?.ig;by("repost").checked=false;
 by("caption").value=captionFor(w);text("review-error","");updateReview();openDialog("review-dialog");
}
async function publish(){
 if(busy||by("publish").disabled)return;
 busy=true;by("publish").disabled=true;by("publish").setAttribute("aria-busy","true");
 const id=activeId,web=by("channel-web").checked,ig=by("channel-ig").checked,slot=editing._desiredSlot;
 const expected=expectedUpdated,approvedSlotOccupant=slot==null?null:placementIds(state,base.rooms).flat()[slot];
 try{
  state=await mutate(s=>{
   if((entry(s,base.works,id)?.updated||0)!==expected)throw Error("Der Entwurf wurde geändert. Bitte Vorschau erneut öffnen.");
   if(web&&slot!=null&&placementIds(s,base.rooms).flat()[slot]!==approvedSlotOccupant)throw Error("Der Ausstellungsplatz wurde geändert. Bitte Vorschau erneut öffnen.");
   return change(s,base.works,base.rooms,{type:"publish",id,website:web,instagram:ig,slot,caption:by("caption").value,repost:by("repost").checked,now:Math.max(Date.now(),expected+1)});
  });
  expectedUpdated=state.items[id].updated;dirty=false;
  closeDialog("review-dialog");text("result-heading",web?"Website-Test gespeichert":"Instagram-Test erstellt");
  text("result-text",web?(ig?"Beide Website-Vorschauen wurden aktualisiert. Der Instagram-Beitrag wurde nur simuliert.":"Das Werk ist in den beiden Website-Testansichten freigegeben."):"Der Beitrag wurde nur simuliert. Es wurde nichts an Instagram gesendet.");
  by("result-view").hidden=!web;openDialog("result-dialog");
 }catch(e){fail(e,"review-error")}finally{busy=false;by("publish").removeAttribute("aria-busy");updateReview()}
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
function renderHistory(){
 const list=by("history-list");list.replaceChildren();
 if(!state.history.length){list.append(el("p","note","Hier erscheinen deine Testveröffentlichungen und Änderungen."));return}
 for(const h of state.history){const row=el("div","line-row"),content=el("div");content.append(el("h2","",h.label),el("p","muted",h.detail+" · "+new Date(h.at).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"})));row.append(content);list.append(row)}
}
function renderEvents(){
 const list=by("event-list");list.replaceChildren();
 const events=eventsFor(state),today=localToday(),groups=["Aktuell","Demnächst","Vergangen","Abgesagt"];
 for(const group of groups){
  const rows=events.filter(e=>eventStatus(e,today)===group);if(!rows.length)continue;
  list.append(el("p","eyebrow",group));
  for(const e of rows){const row=el("div","line-row"),content=el("div");content.append(el("h2","",e.title),el("p","muted",e.venue+" · "+dateRange(e)+(e.visible?"":" · Ausgeblendet")));const b=el("button","secondary","Bearbeiten");b.onclick=()=>openEvent(e);row.append(content,b);list.append(row)}
 }
 if(!events.length)list.append(el("p","note","Noch keine Ausstellungen."));
}
function openEvent(e=null){
 editingEvent=e?.id||"event-"+uuid();text("event-heading",e?"Ausstellung bearbeiten":"Neue Ausstellung");by("event-title").value=e?.title||"";by("event-venue").value=e?.venue||"";by("event-start").value=e?.startDate||"";by("event-end").value=e?.endDate||"";by("event-visible").checked=e?.visible??true;by("event-cancelled").checked=e?.cancelled??false;text("event-error","");openDialog("event-dialog");
}
async function saveEvent(e){
 e.preventDefault();if(busy)return;busy=true;
 const event={title:by("event-title").value.trim(),venue:by("event-venue").value.trim(),startDate:by("event-start").value,endDate:by("event-end").value,visible:by("event-visible").checked,cancelled:by("event-cancelled").checked};
 try{state=await mutate(s=>change(s,base.works,base.rooms,{type:"saveEvent",id:editingEvent,event}));closeDialog("event-dialog");renderEvents();notify("Ausstellung in der Testansicht gespeichert.")}catch(e){fail(e,"event-error")}finally{busy=false}
}
document.querySelectorAll("[data-screen]").forEach(b=>b.addEventListener("click",async()=>{closeDialog("menu-dialog");await route(b.dataset.screen)}));
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>closeDialog(b.dataset.close)));
by("menu").onclick=()=>openDialog("menu-dialog");by("profile").onclick=()=>openDialog("profile-dialog");by("show-previews").onclick=()=>route("previews");by("add").onclick=()=>openEditor();by("back-editor").onclick=()=>route("works");
for(const id of ["search","category","filter"])by(id).addEventListener(id==="search"?"input":"change",()=>{shown=48;renderWorks()});
by("clear-filters").onclick=()=>{by("search").value="";by("category").value="";by("filter").value="all";shown=48;renderWorks()};
by("more").onclick=()=>{shown+=48;renderWorks()};
for(const id of controls)by(id).addEventListener(id==="slot"||id==="edit-category"?"change":"input",()=>{if(id==="slot")updateSlotNote();markDirty()});
by("untitled").onclick=()=>{by("title").value="Ohne Titel";markDirty()};
by("choose-photo").onclick=()=>by("photo").click();by("choose-camera").onclick=()=>by("camera").click();
for(const id of ["photo","camera"])by(id).onchange=e=>photo(e.target.files?.[0]);
by("work-form").onsubmit=review;by("publish").onclick=publish;for(const id of ["channel-web","channel-ig","repost"])by(id).onchange=updateReview;
by("visibility").onclick=visibility;by("confirm-cancel").onclick=()=>settleConfirm(false);by("confirm-yes").onclick=()=>settleConfirm(true);
by("confirm-dialog").addEventListener("cancel",e=>{e.preventDefault();settleConfirm(false)});
by("result-done").onclick=async()=>{closeDialog("result-dialog");await route("works")};by("result-view").onclick=async()=>{closeDialog("result-dialog");await route("previews")};by("result-dialog").addEventListener("cancel",()=>{setTimeout(()=>route("works"),0)});
by("new-event").onclick=()=>openEvent();by("event-form").onsubmit=saveEvent;
by("reset").onclick=async()=>{closeDialog("profile-dialog");if(await confirm("Testdaten zurücksetzen?","Alle auf diesem Browser hinzugefügten Bilder und Teständerungen werden entfernt. Die echten Websites bleiben unverändert.","Testdaten entfernen")){try{state=await reset();activeId=null;editing=null;dirty=false;setScreen("works");history.replaceState({studio:"works"},"","/");notify("Testdaten zurückgesetzt.")}catch(e){notify(e.message)}}};
window.addEventListener("popstate",async e=>{
 for(const id of ["review-dialog","menu-dialog","profile-dialog","event-dialog","result-dialog","confirm-dialog"])if(by(id).open){if(id==="confirm-dialog")settleConfirm(false);else closeDialog(id);history.pushState({studio:screen,id:activeId},"",screen==="editor"?"#werk="+encodeURIComponent(activeId):"#"+screen);return}
 if(!booted)return;const target=e.state?.studio||"works";
 if(target==="editor"&&e.state?.id){await openEditor(e.state.id,{push:false})}
 else if(!await route(screens.includes(target)?target:"works",{push:false}))history.replaceState({studio:"editor",id:activeId},"","#werk="+encodeURIComponent(activeId))
});
window.addEventListener("beforeunload",e=>{if(dirty||changingPhoto||busy){e.preventDefault();e.returnValue=""}});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&dirty)flush()});
onChange(async()=>{if(!booted)return;if(screen==="editor"){syncStatus("Änderung in anderem Fenster erkannt");return}try{state=await readState();setScreen(screen,{scroll:false})}catch(e){notify(e.message)}});
async function boot(){
 try{
  [base,state]=await Promise.all([baseData(),readState()]);
  for(const [key,label] of Object.entries(categories)){option(by("category"),key,label);option(by("edit-category"),key,label)}
  by("edit-category").add(new Option("Kategorie auswählen",""),0);
  booted=true;by("main").setAttribute("aria-busy","false");
  const hash=location.hash;
  if(hash.startsWith("#werk=")){const id=decodeURIComponent(hash.slice(6));if(entry(state,base.works,id)){history.replaceState({studio:"editor",id},"",hash);await openEditor(id,{push:false});return}}
  const target=hash.slice(1);const selected=["history","exhibitions","previews"].includes(target)?target:"works";history.replaceState({studio:selected},"",selected==="works"?"/":"#"+selected);setScreen(selected,{scroll:false})
 }catch(e){by("main").setAttribute("aria-busy","false");by("fatal").hidden=false;text("fatal","Studio konnte nicht geladen werden: "+e.message+". Bitte Seite neu laden.");by("nav").hidden=true}
}
boot();
