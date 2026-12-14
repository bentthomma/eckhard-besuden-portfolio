// Deterministic, local-only catalog projection. Do not expose as a production API.
import {inlineMetadata,previewWork,isLocalWorkId,MAX_UPLOAD_BYTES,validateImageBounds} from './inline-work-core.mjs';
export const categories={abstrakt:"Abstrakt",blumen:"Blumen",frauen:"Frauen",seebilder:"Seebilder",sonstige:"Sonstige",tiere:"Tiere",schluesselwerke:"Schlüsselwerke"};

// Stable category identities: display names and merge redirects are independent
// of artwork IDs, source paths, room slots and published/draft versions.
const own=(o,k)=>Object.hasOwn(o||{},k);
const normalizedName=x=>String(x??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('de');
const validCategoryId=id=>typeof id==='string'&&/^(?:[a-z][a-z0-9_-]{0,95})$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
export function categoryRegistry(state={}){
 const registry=Object.assign(Object.create(null),categories);
 for(const [id,label] of Object.entries(state.categoryNames||{}))if(validCategoryId(id)&&typeof label==='string'&&label.trim())registry[id]=label;
 for(const id of Object.keys(state.categoryRedirects||{}))delete registry[id];
 return registry;
}
export function resolveCategory(state,id){
 if(!validCategoryId(id))return '';
 const seen=new Set(),redirects=state.categoryRedirects||{};
 while(own(redirects,id)){if(seen.has(id))return '';seen.add(id);id=redirects[id];if(!validCategoryId(id))return ''}
 return own(categoryRegistry(state),id)?id:'';
}
function categoryWork(state,w){
 if(!w)return w;
 const id=resolveCategory(state,w.category);
 if(!id)return w;
 const label=categoryRegistry(state)[id],changed=id!==w.category||own(state.categoryNames,id);
 return {...w,category:id,category_de:label,...(changed?{category_en:''}:{})};
}
function categoryChange(state,action){
 if(action.expectedCategoryRevision!==undefined&&action.expectedCategoryRevision!==(state.categoryRevision||0))throw Error('Die Kategorien wurden in einem anderen Fenster geändert. Bitte erneut prüfen.');
 const registry=categoryRegistry(state),names={...state.categoryNames},redirects={...state.categoryRedirects};
 const id=action.id;
 if(action.type==='categoryAdd'||action.type==='categoryRename'){
  const name=String(action.name??'').normalize('NFKC').trim().replace(/\s+/g,' ');
  if(!name||name.length>64||/[\p{Cc}\p{Cf}]/u.test(name))throw Error('Bitte einen Namen mit 1–64 Zeichen eingeben.');
  if(Object.entries(registry).some(([key,v])=>key!==id&&normalizedName(v)===normalizedName(name)))throw Error('Diese Kategorie existiert bereits.');
  if(action.type==='categoryAdd'){
   if(!validCategoryId(id)||!id.startsWith('cat-')||own(registry,id)||own(redirects,id)||own(names,id))throw Error('Ungültige neue Kategorie.');
  }else if(!own(registry,id))throw Error('Kategorie nicht gefunden.');
  names[id]=name;
 }else if(action.type==='categoryMerge'){
  const target=action.target;
  if(id==='sonstige'||!own(registry,id)||!own(registry,target)||id===target)throw Error('Bitte eine andere Zielkategorie wählen. Die Standardkategorie bleibt erhalten.');
  redirects[id]=target;
 }else throw Error('Unbekannte Kategorieaktion.');
 return {...state,categoryNames:names,categoryRedirects:redirects,categoryRevision:(state.categoryRevision||0)+1,revision:(state.revision||0)+1};
}

export const idOf=w=>w._studioId||w.path;
export const emptyState=()=>({version:1,revision:0,items:{},placements:null,events:{},history:[]});
export function unionCatalog(works,rooms){
 const map=new Map(works.map(w=>[idOf(w),w]));
 for(const w of rooms.flat())if(w&&!map.has(idOf(w)))map.set(idOf(w),w);
 return [...map.values()];
}
export function entry(state,base,id){
 const r=state.items[id];if(r)return {...r,published:categoryWork(state,r.published),draft:categoryWork(state,r.draft)};
 const w=base.find(w=>idOf(w)===id);return w?{published:categoryWork(state,w),draft:null,hidden:false,ig:null,updated:0}:null;
}
export function catalog(state,base){
 const ids=new Set([...base.map(idOf),...Object.keys(state.items)]);
 return [...ids].map(id=>({id,...entry(state,base,id)})).filter(x=>x.published||x.draft).sort((a,b)=>b.updated-a.updated);
}
export function publicCatalog(state,base){
 return catalog(state,base).filter(r=>r.published&&!r.hidden).map(r=>{const {_igCaption,_desiredSlot,...publicWork}=r.published;return {...publicWork,_studioId:r.id}});
}
export function placementIds(state,rooms){return state.placements||rooms.map(room=>room.map(w=>w?idOf(w):null))}
export function roomProjection(state,base,rooms){
 const visible=new Map(publicCatalog(state,base).map(w=>[idOf(w),w]));
 const source=new Map(rooms.flat().filter(Boolean).map(w=>[idOf(w),w]));
 return placementIds(state,rooms).map(room=>room.map(id=>{
  const w=visible.get(id);if(!w)return null;
  const original=source.get(id);
  return {...w,variants:w.imageBlob?[]:original?.variants||[]};
 }));
}
export function setPlacement(state,rooms,id,slot){
 if(slot!==null&&(!Number.isInteger(slot)||slot<0||slot>=30))throw Error("Ungültiger Ausstellungsplatz.");
 const placements=placementIds(state,rooms).map(room=>room.map(x=>x===id?null:x));
 if(slot!==null){const i=Math.floor(slot/10),j=slot%10;placements[i][j]=id}
 return placements;
}
export function change(state,base,rooms,action){
 if(["categoryAdd","categoryRename","categoryMerge"].includes(action.type))return categoryChange(state,action);
 const next={...state,items:{...state.items},events:{...state.events},history:[...state.history],revision:state.revision+1};
 const now=action.now??Date.now(),id=action.id;
 function log(label,detail=""){next.history.unshift({id,label,detail,at:now});next.history=next.history.slice(0,200)}
 if(action.type==="cancelEvent"||action.type==="restoreEvent"){
  const e=eventsFor(state).find(e=>e.id===id);if(!e)throw Error("Ausstellung nicht gefunden.");
  const cancelled=action.type==="cancelEvent";if(Boolean(e.cancelled)===cancelled)return state;
  next.events[id]={...e,cancelled,_revision:(e._revision||0)+1};log(cancelled?"Ausstellung abgesagt":"Absage zurückgenommen",e.title);return next;
 }
 if(action.type==="saveEvent"){
  const e=action.event;
  if(!e||!e.title?.trim()||!e.venue?.trim()||!validDate(e.startDate)||!validDate(e.endDate)||e.endDate<e.startDate)throw Error("Bitte Titel, Ort und einen gültigen Zeitraum eingeben.");
  const existing=eventsFor(state).find(x=>x.id===id);
  if(action.expectedEvent){if(!existing)throw Error("Ausstellung nicht mehr vorhanden.");for(const key of ["title","venue","startDate","endDate","visible","cancelled","_revision"])if((existing[key]??(key==="_revision"?0:undefined))!==(action.expectedEvent[key]??(key==="_revision"?0:undefined)))throw Error("Der Termin wurde in einem anderen Fenster bearbeitet. Bitte erneut öffnen.");}
  next.events[id]={...existing,...e,id,_revision:(existing?._revision||0)+1,...(action.preserveStatus&&existing?{visible:existing.visible,cancelled:existing.cancelled}:{})};log("Ausstellung gespeichert",e.title);return next;
 }
 if(action.type==="setEventVisibility"){
  const existing=eventsFor(state).find(e=>e.id===id);if(!existing)throw Error("Ausstellung nicht gefunden.");
  const expected=action.expectedEvent;
  if(!expected||["title","venue","startDate","endDate","visible","cancelled"].some(key=>existing[key]!==expected[key])||(existing._revision||0)!==(expected._revision||0))throw Error("Der Termin wurde in einem anderen Fenster geändert. Bitte erneut prüfen.");
  if(typeof action.visible!=="boolean")throw Error("Ungültiger Sichtbarkeitsstatus.");
  if(existing.visible===action.visible)return state;
  next.events[id]={...existing,visible:action.visible,_revision:(existing._revision||0)+1};
  log(action.visible?"Ausstellung wieder angezeigt":"Ausstellung ausgeblendet",existing.title);return next;
 }
 if(action.type==="hideEvent"){
  if(!next.events[id])throw Error("Ausstellung nicht gefunden.");
  next.events[id]={...next.events[id],visible:false};log("Ausstellung ausgeblendet",next.events[id].title);return next;
 }
 const old=entry(state,base,id);
 if(action.type==="createPreviewWork"){
  if(old||!isLocalWorkId(id))throw Error("Diese Werk-ID ist bereits vergeben oder ungültig.");
  const d=action.data||{},category=resolveCategory(state,d.category);
  if(!category)throw Error("Bitte eine Kategorie auswählen.");
  const published=categoryWork(state,previewWork({id,imageBlob:d.imageBlob,width:d.width,height:d.height,category,fields:d}));
  next.items[id]={published,draft:null,hidden:false,ig:null,updated:now,created:now,inlineIntake:true};
  log("Werk zur lokalen Vorschau hinzugefügt",published.title_de);return next;
 }
 if(action.type==="editPublishedMetadata"){
  if(!old?.published)throw Error("Werk nicht gefunden.");
  if(action.expectedUpdated!==undefined&&action.expectedUpdated!==old.updated)throw Error("Dieses Werk wurde zwischenzeitlich geändert. Bitte erneut öffnen.");
  const patch=inlineMetadata(action.data||{});
  next.items[id]={...old,published:{...old.published,...patch},inlineMetadata:true,updated:now};
  log("Werkangaben lokal bearbeitet",patch.title_de);return next;
 }
 if(action.type==="replacePreviewImage"){
  if(!old?.published)throw Error("Werk nicht gefunden.");
  if(action.expectedUpdated!==undefined&&action.expectedUpdated!==old.updated)throw Error("Dieses Werk wurde zwischenzeitlich geändert. Bitte erneut öffnen.");
  const image=action.imageBlob,width=action.width,height=action.height;
  if(!(image instanceof Blob)||!["image/jpeg","image/png","image/webp"].includes(image.type)||!image.size||image.size>MAX_UPLOAD_BYTES)throw Error("Bitte ein JPG-, PNG- oder WebP-Bild bis 15 MB wählen.");
  validateImageBounds(width,height);
  const published={...old.published,imageBlob:image,imageKey:id,width,height,variants:[],_previewImageReplacement:true};
  delete published._studioUrl;
  next.items[id]={...old,published,previewImageReplacement:true,updated:now};
  log("Bild in lokaler Vorschau ersetzt",published.title_de);return next;
 }
 if(action.type==="draft"){
  const d=action.data;
  if(!d||idOf(d)!==id)throw Error("Ungültiges Werk.");
  next.items[id]={...old,published:old?.published||null,draft:categoryWork(state,{...d}),hidden:old?.hidden??false,ig:old?.ig||null,updated:now};return next;
 }
 if(!old)throw Error("Werk nicht gefunden.");
 if(action.type==="publish"){
  const d=old.draft||old.published;
  if(!d||!d.title_de?.trim()||!resolveCategory(state,d.category)||!(d.width>0&&d.height>0)||(!d.path&&!d.imageBlob))throw Error("Bitte Bild, Titel und Kategorie prüfen.");
  if(!action.website&&!action.instagram)throw Error("Bitte einen Veröffentlichungsort auswählen.");
  if(action.instagram&&old.ig?.state==="simulated"&&!action.repost)throw Error("Dieser Testbeitrag wurde bereits erstellt. Erneute Veröffentlichung separat bestätigen.");
  let current={...old,updated:now};
  if(action.website){current={...current,published:{...d},draft:null,hidden:false};next.placements=setPlacement(state,rooms,id,action.slot??null);log("Website-Test veröffentlicht",d.title_de)}
  if(action.instagram){current.ig={state:"simulated",caption:action.caption??"",at:now,title:d.title_de};log("Instagram-Test simuliert",d.title_de)}
  next.items[id]=current;return next;
 }
 if(action.type==="hide"){if(!old.published)throw Error("Dieses Werk ist noch nicht veröffentlicht.");next.items[id]={...old,hidden:true,updated:now};log("Werk ausgeblendet",old.published.title_de);return next}
 if(action.type==="restore"){if(!old.published)throw Error("Keine veröffentlichte Fassung vorhanden.");next.items[id]={...old,hidden:false,updated:now};log("Werk wieder angezeigt",old.published.title_de);return next}
 throw Error("Unbekannte Aktion.");
}
function validDate(x){if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const d=new Date(x+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x}
export function localToday(zone="Europe/Berlin"){const p=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=Object.fromEntries(p.map(x=>[x.type,x.value]));return v.year+"-"+v.month+"-"+v.day}
export function eventStatus(e,today=localToday()){return e.cancelled?"Abgesagt":today<e.startDate?"Demnächst":today>e.endDate?"Vergangen":"Aktuell"}
export const initialEvent={id:"konstanz-2026-11",title:"Einzelausstellung",venue:"Bürgersaal Konstanz",startDate:"2026-11-27",endDate:"2026-11-28",visible:true,cancelled:false,source:"https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch"};
export function eventsFor(state){return Object.values({[initialEvent.id]:initialEvent,...state.events}).sort((a,b)=>b.startDate.localeCompare(a.startDate))}
export function visibleEvents(state){return eventsFor(state).filter(e=>e.visible)}
export function captionFor(w){return [w.title_de,w.year,w.technique_de,w.dimensions,w.description_de].filter(Boolean).join("\n")}
export function dateRange(e){const f=x=>x.split("-").reverse().join(".");return f(e.startDate)+(e.startDate===e.endDate?"":" – "+f(e.endDate))}

// Quick capture only: deliberately neutral defaults, never generated facts.
export function quickWorkDefaults(w,state={}){return {...w,title_de:w.title_de?.trim()||"Ohne Titel",category:resolveCategory(state,w.category)||"sonstige",year:w.year??null}}
export function quickChannelDefaults(record){return {web:true,ig:!record?.published&&!record?.ig}}
export function quickPublicationLabel(web,ig){return web&&ig?"Website & Instagram testen":web?"Auf Website testen":ig?"Instagram-Test erstellen":"Kanäle auswählen"}

// Local preview imports are proposals until explicitly accepted.
const sourceName=s=>String(s||'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('de').replace(/[^a-z0-9]+/g,' ').trim();
export function pendingSourceRows(state){
 const existing=eventsFor(state),dismissed=new Set(state.dismissedSources||[]);
 return (state.sourceScan?.rows||[]).filter(r=>!dismissed.has(r.sourceKey)&&!existing.some(e=>e.sourceKey===r.sourceKey||(r.startDate===e.startDate&&r.endDate===e.endDate&&sourceName(r.venue)===sourceName(e.venue))));
}
function reliableSourceDates(r){return !r.review&&validDate(r.startDate)&&validDate(r.endDate)&&r.startDate<=r.endDate}
export function sourceReviewGroups(state,today=localToday()){
 const rows=pendingSourceRows(state);
 const history=rows.filter(r=>reliableSourceDates(r)&&r.endDate<today);
 const archived=new Set(history.map(r=>r.sourceKey));
 const review=rows.filter(r=>!archived.has(r.sourceKey));
 const relevant=review.filter(r=>reliableSourceDates(r)&&r.endDate>=today);
 return {history,review,relevant}
}
export function importableHistory(state,today=localToday()){return sourceReviewGroups(state,today).history}
export function acceptSourceRows(state,base,rooms,keys,{historicalOnly=false,today=localToday()}={}){
 const available=historicalOnly?importableHistory(state,today):pendingSourceRows(state).filter(r=>!r.review&&r.startDate&&r.endDate);
 const allowed=new Set(keys);let next=state;
 for(const r of available){
  if(!allowed.has(r.sourceKey))continue;
  next=change(next,base,rooms,{type:'saveEvent',id:'source-'+r.sourceKey,event:{title:r.title,venue:r.venue,startDate:r.startDate,endDate:r.endDate,visible:true,cancelled:false,source:r.source,sourceKey:r.sourceKey,sourceDescription:r.description}});
 }
 return next;
}

export function calendarEvents(state){
 return eventsFor(state).filter(e=>validDate(e.startDate)&&validDate(e.endDate)&&e.endDate>=e.startDate).map(e=>{
  const end=new Date(e.endDate+"T00:00:00Z");end.setUTCDate(end.getUTCDate()+1);
  return {id:e.id,title:e.title==="Ausstellung"?e.venue:e.title+" · "+e.venue,start:e.startDate,end:end.toISOString().slice(0,10),allDay:true,classNames:[e.cancelled?"event-cancelled":e.visible?"event-confirmed":"event-private"],extendedProps:{cancelled:Boolean(e.cancelled),visible:Boolean(e.visible)}};
 });
}
